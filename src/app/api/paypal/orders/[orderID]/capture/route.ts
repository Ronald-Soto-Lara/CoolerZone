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
  type PayPalCapture,
  type PayPalOrder,
} from "@/lib/paypal-server";
import {
  getSandboxTestProductId,
  isAllowedSandboxProduct,
  isFreshSandboxOrder,
  isAuthorizedSandboxOrder,
} from "@/lib/paypal-sandbox";

export const runtime = "nodejs";

type SandboxOrderRecord = {
  id: string;
  request_id: string;
  paypal_order_id: string;
  paypal_capture_request_id: string;
  paypal_capture_id: string | null;
  product_id: string;
  product_name: string;
  quantity: number;
  unit_price_bob: number;
  exchange_rate: number;
  amount_usd: number;
  currency_code: string;
  status: string;
  created_at: string;
};

function captureError(error: unknown) {
  if (error instanceof SupabaseAdminConfigurationError) {
    return NextResponse.json({ error: "No se pudo confirmar la simulación por una configuración temporal." }, { status: 503 });
  }
  if (error instanceof PayPalConfigurationError) {
    return NextResponse.json({ error: "La configuración Sandbox no está disponible." }, { status: 503 });
  }
  if (error instanceof PayPalAuthenticationError) {
    return NextResponse.json({ error: "Las credenciales Sandbox no pudieron autenticarse." }, { status: 502 });
  }
  if (error instanceof PayPalApiError) {
    console.error("PayPal Sandbox API falló al capturar.", {
      status: error.status,
      name: error.paypalName,
      debugId: error.debugId,
    });
    return NextResponse.json({ error: "No se pudo confirmar la simulación. Reintenta." }, { status: 502 });
  }
  console.error("PayPal Sandbox capture:", error);
  return NextResponse.json(
    { error: error instanceof Error ? error.message : "No se pudo confirmar la simulación." },
    { status: 500 },
  );
}

function extractCapture(order: PayPalOrder): PayPalCapture | null {
  return order.purchase_units?.[0]?.payments?.captures?.[0] ?? null;
}

function amountMatches(
  amount: { currency_code?: string; value?: string } | undefined,
  order: SandboxOrderRecord,
) {
  return (
    amount?.currency_code === "USD" &&
    typeof amount.value === "string" &&
    Number.isFinite(Number(amount.value)) &&
    Number(amount.value).toFixed(2) === Number(order.amount_usd).toFixed(2)
  );
}

function validatePayPalOrder(paypalOrder: PayPalOrder, order: SandboxOrderRecord) {
  if (paypalOrder.purchase_units?.length !== 1) return false;
  const unit = paypalOrder.purchase_units[0];
  return Boolean(
    unit.custom_id === order.product_id &&
    unit.reference_id === order.product_id &&
    amountMatches(unit.amount, order),
  );
}

export async function POST(
  _request: Request,
  { params }: { params: Promise<{ orderID: string }> },
) {
  let hiddenProductId: string;
  try {
    assertSandboxMode();
    hiddenProductId = getSandboxTestProductId();
  } catch (error) {
    return captureError(error);
  }

  const { orderID } = await params;
  if (!orderID || orderID.length > 64) {
    return NextResponse.json({ error: "Orden inválida." }, { status: 400 });
  }

  try {
    const supabase = createSupabaseAdmin();
    const { data: order, error: orderError } = await supabase
      .from("paypal_sandbox_orders")
      .select("id, request_id, paypal_order_id, paypal_capture_request_id, paypal_capture_id, product_id, product_name, quantity, unit_price_bob, exchange_rate, amount_usd, currency_code, status, created_at")
      .eq("paypal_order_id", orderID)
      .maybeSingle<SandboxOrderRecord>();

    if (orderError) {
      console.error("No se pudo consultar la simulación:", orderError.message);
      throw new Error("El registro de demostración aún no está preparado.");
    }
    if (!order) return NextResponse.json({ error: "Simulación no encontrada." }, { status: 404 });

    if (order.status === "completed" && order.paypal_capture_id) {
      return NextResponse.json({ status: "COMPLETED", orderId: order.id, captureId: order.paypal_capture_id });
    }
    if (order.status !== "pending") {
      return NextResponse.json({ error: "La simulación ya no está pendiente." }, { status: 409 });
    }
    if (order.quantity !== 1 || order.currency_code !== "USD") {
      return NextResponse.json({ error: "Los datos de cantidad o moneda no son válidos." }, { status: 409 });
    }
    if (!isFreshSandboxOrder(order.created_at)) {
      return NextResponse.json({ error: "La simulación venció. Inicia otra compra." }, { status: 409 });
    }

    const { data: product, error: productError } = await supabase
      .from("products")
      .select("id, name, slug, price, stock, published")
      .eq("id", order.product_id)
      .maybeSingle();

    if (productError) {
      console.error("No se pudo revalidar el producto:", productError.message);
      return NextResponse.json({ error: "No se pudo verificar el producto." }, { status: 503 });
    }
    if (!product || !isAllowedSandboxProduct(product, hiddenProductId)) {
      return NextResponse.json({ error: "El producto ya no está autorizado." }, { status: 409 });
    }
    if (product.stock <= 0) {
      return NextResponse.json({ error: "El producto no está disponible." }, { status: 409 });
    }

    const exchangeRate = Number(process.env.PAYPAL_BOB_TO_USD_RATE);
    if (
      !isAuthorizedSandboxOrder(order, product, hiddenProductId, exchangeRate) &&
      !(product.published && isAuthorizedSandboxOrder(order, product, hiddenProductId, exchangeRate))
    ) {
      return NextResponse.json(
        { error: "El monto o los datos guardados no coinciden con el producto." },
        { status: 409 },
      );
    }

    const accessToken = await getPayPalAccessToken();
    let paypalOrder = await paypalRequest<PayPalOrder>(
      `/v2/checkout/orders/${encodeURIComponent(orderID)}`,
      accessToken,
    );
    if (!validatePayPalOrder(paypalOrder, order)) {
      return NextResponse.json({ error: "PayPal no confirmó el producto ni el monto esperado." }, { status: 409 });
    }

    if (paypalOrder.status !== "COMPLETED") {
      if (paypalOrder.status !== "APPROVED") {
        return NextResponse.json({ error: "PayPal todavía no aprobó la simulación." }, { status: 409 });
      }
      try {
        paypalOrder = await paypalRequest<PayPalOrder>(
          `/v2/checkout/orders/${encodeURIComponent(orderID)}/capture`,
          accessToken,
          {
            method: "POST",
            headers: { "PayPal-Request-Id": order.paypal_capture_request_id },
            body: JSON.stringify({}),
          },
        );
      } catch (error) {
        if (!(error instanceof PayPalApiError)) throw error;
        paypalOrder = await paypalRequest<PayPalOrder>(
          `/v2/checkout/orders/${encodeURIComponent(orderID)}`,
          accessToken,
        );
      }
    }

    if (paypalOrder.status !== "COMPLETED" || !validatePayPalOrder(paypalOrder, order)) {
      return NextResponse.json({ error: "PayPal aún no confirmó el pago completo." }, { status: 409 });
    }
    const capture = extractCapture(paypalOrder);
    if (!capture?.id || capture.status !== "COMPLETED" || !amountMatches(capture.amount, order)) {
      return NextResponse.json({ error: "La captura Sandbox no pudo verificarse." }, { status: 409 });
    }

    const payerName = [paypalOrder.payer?.name?.given_name, paypalOrder.payer?.name?.surname]
      .filter(Boolean)
      .join(" ") || null;
    const { error: updateError } = await supabase
      .from("paypal_sandbox_orders")
      .update({
        status: "completed",
        paypal_capture_id: capture.id,
        payer_name: payerName,
        payer_email: paypalOrder.payer?.email_address ?? null,
        completed_at: new Date().toISOString(),
        updated_at: new Date().toISOString(),
      })
      .eq("id", order.id)
      .eq("status", "pending");

    if (updateError) {
      console.error("No se pudo registrar la captura Sandbox:", updateError.message);
      throw new Error("PayPal confirmó la simulación, pero el registro no pudo guardarse.");
    }

    return NextResponse.json({
      status: "COMPLETED",
      orderId: order.id,
      captureId: capture.id,
    });
  } catch (error) {
    return captureError(error);
  }
}
