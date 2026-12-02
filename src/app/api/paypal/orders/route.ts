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
  isAllowedSandboxProduct,
  isFreshSandboxOrder,
  isSandboxPayPalConfigurationComplete,
  isUuid,
  parseSandboxOrderRequest,
} from "@/lib/paypal-sandbox";

export const runtime = "nodejs";

export async function GET(request: Request) {
  let authorizedHiddenProductId: string;
  try {
    assertSandboxMode();
    authorizedHiddenProductId = getSandboxTestProductId();
    if (!isSandboxPayPalConfigurationComplete()) {
      return NextResponse.json(
        { sdkAvailable: false, reason: "configuration" },
        { status: 503 },
      );
    }
  } catch (error) {
    const response = errorResponse(error);
    return NextResponse.json(
      { sdkAvailable: false, reason: "configuration" },
      { status: response.status },
    );
  }

  const productId = new URL(request.url).searchParams.get("productId");
  if (!isUuid(productId)) {
    return NextResponse.json(
      { sdkAvailable: false, reason: "invalid_product" },
      { status: 400 },
    );
  }

  try {
    const supabase = createSupabaseAdmin();
    const { data: product, error: productError } = await supabase
      .from("products")
      .select("id, name, slug, price, stock, published")
      .eq("id", productId)
      .maybeSingle();

    if (productError) {
      console.error("No se pudo verificar la disponibilidad del producto Sandbox:", productError.message);
      return NextResponse.json(
        { sdkAvailable: false, reason: "product_unavailable" },
        { status: 503 },
      );
    }
    if (
      !product ||
      !isAllowedSandboxProduct(product, authorizedHiddenProductId) ||
      product.stock <= 0
    ) {
      return NextResponse.json(
        { sdkAvailable: false, reason: "product_unavailable" },
        { status: 409 },
      );
    }

    const { error: tableError } = await supabase
      .from("paypal_sandbox_orders")
      .select("id")
      .eq("paypal_order_id", "__availability_check__")
      .maybeSingle();

    if (tableError) {
      console.error("La tabla de registros Sandbox no está disponible:", tableError.message);
      return NextResponse.json(
        { sdkAvailable: true, checkoutReady: false, reason: "records_table" },
        { status: 200 },
      );
    }

    return NextResponse.json({ sdkAvailable: true, checkoutReady: true });
  } catch (error) {
    const response = errorResponse(error);
    return NextResponse.json(
      { sdkAvailable: false, reason: "server_unavailable" },
      { status: response.status },
    );
  }
}

type SandboxOrderRecord = {
  request_id: string;
  paypal_order_id: string;
  product_id: string;
  status: string;
  created_at: string;
};

function errorResponse(error: unknown) {
  if (error instanceof SupabaseAdminConfigurationError) {
    console.error("PayPal Sandbox: configuración de Supabase incompleta.");
    return NextResponse.json({ error: "Los pagos simulados están temporalmente no disponibles." }, { status: 503 });
  }
  if (error instanceof PayPalConfigurationError) {
    console.error("PayPal Sandbox: configuración incompleta.", error.message);
    return NextResponse.json({ error: "Los pagos simulados están temporalmente no disponibles." }, { status: 503 });
  }
  if (error instanceof PayPalAuthenticationError) {
    return NextResponse.json({ error: "Las credenciales Sandbox no pudieron autenticarse." }, { status: 502 });
  }
  if (error instanceof PayPalApiError) {
    console.error("PayPal Sandbox API falló al crear la orden.", {
      status: error.status,
      name: error.paypalName,
      debugId: error.debugId,
    });
    return NextResponse.json({ error: "No se pudo crear la simulación de pago." }, { status: 502 });
  }
  console.error("PayPal Sandbox create order:", error);
  return NextResponse.json({ error: "No se pudo iniciar la simulación de pago." }, { status: 500 });
}

export async function POST(request: Request) {
  let authorizedHiddenProductId: string;
  try {
    assertSandboxMode();
    authorizedHiddenProductId = getSandboxTestProductId();
  } catch (error) {
    return errorResponse(error);
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "La solicitud no contiene JSON válido." }, { status: 400 });
  }

  const parsed = parseSandboxOrderRequest(body, authorizedHiddenProductId);
  if (!parsed.ok) {
    return NextResponse.json({ error: parsed.message }, { status: parsed.status });
  }

  try {
    const supabase = createSupabaseAdmin();
    const { data: product, error: productError } = await supabase
      .from("products")
      .select("id, name, slug, price, stock, published")
      .eq("id", parsed.productId)
      .maybeSingle();

    if (productError) {
      console.error("No se pudo consultar el producto Sandbox:", productError.message);
      return NextResponse.json({ error: "No se pudo verificar el producto." }, { status: 503 });
    }
    if (!product || !isAllowedSandboxProduct(product, authorizedHiddenProductId)) {
      return NextResponse.json({ error: "El producto no está autorizado para PayPal Sandbox." }, { status: 403 });
    }
    if (!product.published && product.id !== authorizedHiddenProductId) {
      return NextResponse.json({ error: "El producto no está publicado." }, { status: 403 });
    }
    if (product.stock <= 0) {
      return NextResponse.json({ error: "El producto no está disponible." }, { status: 409 });
    }

    const { data: existing, error: existingError } = await supabase
      .from("paypal_sandbox_orders")
      .select("request_id, paypal_order_id, product_id, status, created_at")
      .eq("request_id", parsed.requestId)
      .maybeSingle<SandboxOrderRecord>();

    if (existingError) {
      console.error("No existe el registro Sandbox:", existingError.message);
      return NextResponse.json(
        { error: "El registro de demostración aún no está preparado. La compra se mantiene suspendida." },
        { status: 503 },
      );
    }
    if (existing) {
      if (existing.product_id !== parsed.productId || existing.status !== "pending") {
        return NextResponse.json({ error: "Esta referencia ya fue utilizada." }, { status: 409 });
      }
      if (!isFreshSandboxOrder(existing.created_at)) {
        return NextResponse.json({ error: "La simulación venció. Actualiza la página." }, { status: 409 });
      }
      return NextResponse.json({ orderId: existing.paypal_order_id });
    }

    const exchangeRate = Number(process.env.PAYPAL_BOB_TO_USD_RATE);
    if (!Number.isFinite(exchangeRate) || exchangeRate <= 0) {
      throw new PayPalConfigurationError("La tasa de cambio Sandbox no es válida.");
    }

    const amountUsd = (Number(product.price) * exchangeRate).toFixed(2);
    if (!Number.isFinite(Number(amountUsd)) || Number(amountUsd) < 0.01) {
      return NextResponse.json({ error: "El monto calculado no es válido." }, { status: 400 });
    }

    const accessToken = await getPayPalAccessToken();
    const paypalOrder = await paypalRequest<PayPalOrder>("/v2/checkout/orders", accessToken, {
      method: "POST",
      headers: { "PayPal-Request-Id": parsed.requestId },
      body: JSON.stringify({
        intent: "CAPTURE",
        purchase_units: [{
          reference_id: product.id,
          description: `Sandbox: ${product.name}`,
          custom_id: product.id,
          amount: { currency_code: "USD", value: amountUsd },
        }],
      }),
    });
    if (!paypalOrder.id) throw new Error("PayPal no devolvió un identificador.");

    const { error: insertError } = await supabase
      .from("paypal_sandbox_orders")
      .insert({
        request_id: parsed.requestId,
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
        const { data: concurrent, error: lookupError } = await supabase
          .from("paypal_sandbox_orders")
          .select("paypal_order_id, product_id, status")
          .eq("request_id", parsed.requestId)
          .maybeSingle();
        if (!lookupError && concurrent?.paypal_order_id === paypalOrder.id) {
          return NextResponse.json({ orderId: concurrent.paypal_order_id });
        }
      }
      console.error("No se pudo guardar la simulación:", insertError.message);
      return NextResponse.json(
        { error: "PayPal creó la simulación, pero no pudo registrarse en la tienda." },
        { status: 503 },
      );
    }
    return NextResponse.json({ orderId: paypalOrder.id });
  } catch (error) {
    return errorResponse(error);
  }
}
