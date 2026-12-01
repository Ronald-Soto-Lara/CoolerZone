import { NextResponse } from "next/server";
import {
  createSupabaseAdmin,
  SupabaseAdminConfigurationError,
} from "@/lib/supabase-admin";
import {
  assertSandboxMode,
  getPayPalAccessToken,
  PayPalApiError,
  PayPalAuthenticationError,
  PayPalConfigurationError,
  paypalRequest,
  type PayPalOrder,
} from "@/lib/paypal-server";
import {
  getSandboxTestProductId,
  isFreshSandboxOrder,
  isSandboxTestProduct,
  parseSandboxOrderRequest,
} from "@/lib/paypal-sandbox";

export const runtime = "nodejs";

type OrderRecord = {
  request_id: string;
  paypal_order_id: string;
  product_id: string;
  status: string;
  created_at: string;
};

function orderErrorResponse(error: unknown) {
  if (error instanceof SupabaseAdminConfigurationError) {
    console.error("PayPal: configuración de Supabase incompleta.", error.message);
    return NextResponse.json(
      { error: "Los pagos están temporalmente no disponibles. Contacta a la tienda." },
      { status: 503 },
    );
  }
  if (error instanceof PayPalConfigurationError) {
    console.error("PayPal: configuración incompleta.", error.message);
    return NextResponse.json(
      { error: "Los pagos están temporalmente no disponibles por una configuración pendiente." },
      { status: 503 },
    );
  }
  if (error instanceof PayPalAuthenticationError) {
    return NextResponse.json({ error: error.message }, { status: 502 });
  }
  if (error instanceof PayPalApiError) {
    console.error("PayPal API no pudo crear la orden.", {
      status: error.status,
      name: error.paypalName,
      debugId: error.debugId,
    });
    return NextResponse.json(
      { error: "No se pudo crear la orden de PayPal. Inténtalo nuevamente." },
      { status: 502 },
    );
  }

  console.error("PayPal create order:", error);
  return NextResponse.json(
    { error: "No se pudo iniciar el pago. Comprueba la configuración e inténtalo nuevamente." },
    { status: 500 },
  );
}

export async function POST(request: Request) {
  try {
    assertSandboxMode();
  } catch (error) {
    return orderErrorResponse(error);
  }

  let sandboxProductId: string;
  try {
    sandboxProductId = getSandboxTestProductId();
  } catch (error) {
    return orderErrorResponse(error);
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "La solicitud no contiene JSON válido." }, { status: 400 });
  }

  const parsedRequest = parseSandboxOrderRequest(body, sandboxProductId);
  if (!parsedRequest.ok) {
    return NextResponse.json({ error: parsedRequest.message }, { status: parsedRequest.status });
  }
  const { productId, requestId } = parsedRequest;

  try {
    const supabase = createSupabaseAdmin();
    const { data: product, error: productError } = await supabase
      .from("products")
      .select("id, name, slug, price, stock, published")
      .eq("id", sandboxProductId)
      .maybeSingle();

    if (productError) {
      console.error("No se pudo validar el producto Sandbox:", productError.message);
      return NextResponse.json(
        { error: "No se pudo verificar el producto de demostración." },
        { status: 503 },
      );
    }
    if (!isSandboxTestProduct(product, sandboxProductId)) {
      return NextResponse.json(
        { error: "El producto de demostración no está configurado en Supabase." },
        { status: 503 },
      );
    }

    const { data: existingOrder, error: existingOrderError } = await supabase
      .from("orders")
      .select("request_id, paypal_order_id, product_id, status, created_at")
      .eq("request_id", requestId)
      .maybeSingle<OrderRecord>();

    if (existingOrderError) {
      console.error("No se pudo consultar la orden existente:", existingOrderError.message);
      return NextResponse.json(
        { error: "No se encontró la tabla privada de pedidos. Aplica la migración de Supabase antes de cobrar." },
        { status: 503 },
      );
    }
    if (existingOrder) {
      if (existingOrder.product_id !== productId || existingOrder.status !== "pending") {
        return NextResponse.json(
          { error: "Esta referencia ya fue utilizada. Actualiza la página para iniciar otra compra." },
          { status: 409 },
        );
      }
      if (!isFreshSandboxOrder(existingOrder.created_at)) {
        return NextResponse.json(
          { error: "La orden de demostración venció. Actualiza la página para iniciar otra compra." },
          { status: 409 },
        );
      }
      return NextResponse.json({ orderId: existingOrder.paypal_order_id });
    }

    if (product.stock <= 0) {
      return NextResponse.json({ error: "Producto sin stock." }, { status: 409 });
    }

    const exchangeRate = Number(process.env.PAYPAL_BOB_TO_USD_RATE);
    if (!Number.isFinite(exchangeRate) || exchangeRate <= 0) {
      throw new PayPalConfigurationError("Configura una tasa de cambio PAYPAL_BOB_TO_USD_RATE válida.");
    }

    const amountUsd = (Number(product.price) * exchangeRate).toFixed(2);
    if (!Number.isFinite(Number(amountUsd)) || Number(amountUsd) < 0.01) {
      return NextResponse.json({ error: "El monto de pago calculado no es válido." }, { status: 400 });
    }

    const accessToken = await getPayPalAccessToken();
    const paypalOrder = await paypalRequest<PayPalOrder>("/v2/checkout/orders", accessToken, {
      method: "POST",
      headers: { "PayPal-Request-Id": requestId },
      body: JSON.stringify({
        intent: "CAPTURE",
        purchase_units: [{
          reference_id: product.id,
          description: product.name,
          custom_id: product.id,
          amount: { currency_code: "USD", value: amountUsd },
        }],
      }),
    });

    if (!paypalOrder.id) {
      throw new Error("PayPal no devolvió un identificador de orden.");
    }

    const { error: insertError } = await supabase.from("orders").insert({
      request_id: requestId,
      paypal_order_id: paypalOrder.id,
      product_id: product.id,
      product_name: product.name,
      quantity: 1,
      unit_price_bob: product.price,
      exchange_rate: exchangeRate,
      amount_usd: amountUsd,
      currency_code: "USD",
      status: "pending",
    });

    if (insertError) {
      if (insertError.code === "23505") {
        const { data: concurrentOrder, error: lookupError } = await supabase
          .from("orders")
          .select("paypal_order_id, product_id, status")
          .eq("request_id", requestId)
          .maybeSingle();

        if (
          !lookupError &&
          concurrentOrder?.paypal_order_id === paypalOrder.id &&
          concurrentOrder.product_id === productId &&
          concurrentOrder.status === "pending"
        ) {
          return NextResponse.json({ orderId: concurrentOrder.paypal_order_id });
        }
      }

      console.error("No se pudo guardar la orden pendiente:", insertError.message);
      return NextResponse.json(
        { error: "PayPal creó la orden, pero no se pudo registrar en la tienda. No se ha cobrado; vuelve a intentarlo." },
        { status: 503 },
      );
    }

    return NextResponse.json({ orderId: paypalOrder.id });
  } catch (error) {
    return orderErrorResponse(error);
  }
}
