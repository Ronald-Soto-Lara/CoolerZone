import { assertSandboxMode, PayPalConfigurationError } from "./paypal-server";

export const SANDBOX_TEST_PRODUCT_SLUG = "coolerzone-sandbox-test";
export const SANDBOX_TEST_PRODUCT_ID = "7f3b4e80-8c22-4d6c-a9e1-4bfc0de60001";
export const MAX_PENDING_SANDBOX_ORDER_AGE_MS = 30 * 60 * 1000;

const uuidPattern = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

export type SandboxTestProduct = {
  id: string;
  name: string;
  slug: string;
  price: number;
  stock: number;
  published: boolean;
};

export type SandboxOrder = {
  product_id: string;
  product_name: string;
  quantity: number;
  unit_price_bob: number;
  exchange_rate: number;
  amount_usd: number;
  currency_code: string;
  created_at: string;
};

export type SandboxOrderRequestResult =
  | { ok: true; productId: string; requestId: string }
  | { ok: false; status: 400 | 403; message: string };

export function getSandboxTestProductId() {
  assertSandboxMode();
  const productId = process.env.PAYPAL_SANDBOX_TEST_PRODUCT_ID?.trim();
  if (!productId || !uuidPattern.test(productId)) {
    throw new PayPalConfigurationError(
      "PAYPAL_SANDBOX_TEST_PRODUCT_ID debe ser un UUID válido para la demostración.",
    );
  }
  return productId;
}

export function isSandboxPayPalConfigurationComplete() {
  const clientId = process.env.PAYPAL_CLIENT_ID;
  const publicClientId = process.env.NEXT_PUBLIC_PAYPAL_CLIENT_ID;
  const exchangeRate = Number(process.env.PAYPAL_BOB_TO_USD_RATE);
  const publicExchangeRate = Number(process.env.NEXT_PUBLIC_PAYPAL_BOB_TO_USD_RATE);

  return Boolean(
    process.env.PAYPAL_MODE === "sandbox" &&
    process.env.PAYPAL_CLIENT_SECRET &&
    clientId &&
    publicClientId &&
    clientId === publicClientId &&
    Number.isFinite(exchangeRate) &&
    exchangeRate > 0 &&
    Number.isFinite(publicExchangeRate) &&
    publicExchangeRate > 0 &&
    exchangeRate.toFixed(8) === publicExchangeRate.toFixed(8),
  );
}

export function isUuid(value: unknown): value is string {
  return typeof value === "string" && uuidPattern.test(value);
}

export function parseSandboxOrderRequest(
  body: unknown,
  authorizedProductId: string,
): SandboxOrderRequestResult {
  void authorizedProductId;
  if (!body || typeof body !== "object" || Array.isArray(body)) {
    return { ok: false, status: 400, message: "Solicitud inválida." };
  }

  const values = body as Record<string, unknown>;
  if (
    Object.keys(values).length !== 2 ||
    !Object.prototype.hasOwnProperty.call(values, "productId") ||
    !Object.prototype.hasOwnProperty.call(values, "requestId") ||
    !isUuid(values.productId) ||
    !isUuid(values.requestId)
  ) {
    return {
      ok: false,
      status: 400,
      message: "La solicitud debe contener solo un producto y una referencia válidos.",
    };
  }

  return { ok: true, productId: values.productId, requestId: values.requestId };
}

export function isSandboxTestProduct(
  product: SandboxTestProduct | null | undefined,
  authorizedProductId: string,
): product is SandboxTestProduct {
  return Boolean(
    product &&
    product.id === authorizedProductId &&
    product.slug === SANDBOX_TEST_PRODUCT_SLUG &&
    product.published === false,
  );
}

export function isAllowedSandboxProduct(
  product: SandboxTestProduct | null | undefined,
  authorizedProductId: string,
) {
  if (!product) return false;
  if (product.published) return true;
  return isSandboxTestProduct(product, authorizedProductId);
}

export function isAuthorizedSandboxOrder(
  order: SandboxOrder,
  product: SandboxTestProduct,
  authorizedProductId: string,
  exchangeRate: number,
) {
  const productPrice = Number(product.price);
  const orderPrice = Number(order.unit_price_bob);
  const orderRate = Number(order.exchange_rate);
  const orderAmount = Number(order.amount_usd);
  const expectedAmount = (productPrice * exchangeRate).toFixed(2);

  return (
    (product.published === true || isSandboxTestProduct(product, authorizedProductId)) &&
    Number.isFinite(exchangeRate) &&
    exchangeRate > 0 &&
    order.product_id === product.id &&
    order.product_name === product.name &&
    order.quantity === 1 &&
    order.currency_code === "USD" &&
    Number.isFinite(productPrice) &&
    Number.isFinite(orderPrice) &&
    orderPrice.toFixed(2) === productPrice.toFixed(2) &&
    Number.isFinite(orderRate) &&
    orderRate.toFixed(8) === exchangeRate.toFixed(8) &&
    Number.isFinite(orderAmount) &&
    orderAmount >= 0.01 &&
    orderAmount.toFixed(2) === expectedAmount
  );
}

export function isFreshSandboxOrder(createdAt: string, now = Date.now()) {
  const createdAtMs = Date.parse(createdAt);
  return (
    Number.isFinite(createdAtMs) &&
    createdAtMs <= now &&
    now - createdAtMs <= MAX_PENDING_SANDBOX_ORDER_AGE_MS
  );
}
