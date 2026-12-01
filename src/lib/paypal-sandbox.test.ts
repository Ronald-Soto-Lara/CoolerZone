import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import {
  assertSandboxMode,
  getPayPalAccessToken,
  getPayPalBaseUrl,
  PayPalConfigurationError,
} from "./paypal-server";
import {
  getSandboxTestProductId,
  isAuthorizedSandboxOrder,
  isFreshSandboxOrder,
  isSandboxTestProduct,
  parseSandboxOrderRequest,
  SANDBOX_TEST_PRODUCT_ID,
  SANDBOX_TEST_PRODUCT_SLUG,
} from "./paypal-sandbox";

const requestId = "9c2a8b7e-3c11-4b88-a001-8f60e2c19001";
const product = {
  id: SANDBOX_TEST_PRODUCT_ID,
  name: "CoolerZone Sandbox Test Product",
  slug: SANDBOX_TEST_PRODUCT_SLUG,
  price: 10,
  stock: 100,
  published: false,
};
const order = {
  product_id: SANDBOX_TEST_PRODUCT_ID,
  product_name: product.name,
  quantity: 1,
  unit_price_bob: 10,
  exchange_rate: 0.1,
  amount_usd: 1,
  currency_code: "USD",
  created_at: new Date().toISOString(),
};

describe("PayPal Sandbox guards", () => {
  beforeEach(() => {
    vi.stubEnv("PAYPAL_MODE", "sandbox");
    vi.stubEnv("PAYPAL_SANDBOX_TEST_PRODUCT_ID", SANDBOX_TEST_PRODUCT_ID);
    vi.stubEnv("PAYPAL_BOB_TO_USD_RATE", "0.1");
    vi.stubEnv("PAYPAL_CLIENT_ID", "sandbox-client");
    vi.stubEnv("PAYPAL_CLIENT_SECRET", "sandbox-secret");
    vi.stubEnv("NEXT_PUBLIC_PAYPAL_CLIENT_ID", "sandbox-client");
  });

  afterEach(() => {
    vi.unstubAllEnvs();
    vi.unstubAllGlobals();
  });

  it("rejects live, missing, and empty PayPal modes", () => {
    for (const mode of ["live", "", "SANDBOX", undefined]) {
      vi.stubEnv("PAYPAL_MODE", mode);
      expect(() => assertSandboxMode()).toThrow(PayPalConfigurationError);
      expect(() => getPayPalBaseUrl()).toThrow(PayPalConfigurationError);
    }
  });

  it("uses only the Sandbox API base URL", () => {
    expect(getPayPalBaseUrl()).toBe("https://api-m.sandbox.paypal.com");
  });

  it("requests OAuth only from PayPal Sandbox", async () => {
    const fetchMock = vi.fn().mockResolvedValue(new Response(
      JSON.stringify({ access_token: "mock-sandbox-token" }),
      { status: 200, headers: { "Content-Type": "application/json" } },
    ));
    vi.stubGlobal("fetch", fetchMock);

    await expect(getPayPalAccessToken()).resolves.toBe("mock-sandbox-token");
    expect(fetchMock.mock.calls[0][0]).toBe(
      "https://api-m.sandbox.paypal.com/v1/oauth2/token",
    );
  });

  it("fails closed when PayPal credentials are incomplete", async () => {
    vi.stubEnv("PAYPAL_CLIENT_SECRET", "");
    const fetchMock = vi.fn();
    vi.stubGlobal("fetch", fetchMock);

    await expect(getPayPalAccessToken()).rejects.toThrow(PayPalConfigurationError);
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("requires a configured, valid test product UUID", () => {
    vi.stubEnv("PAYPAL_SANDBOX_TEST_PRODUCT_ID", "");
    expect(() => getSandboxTestProductId()).toThrow(PayPalConfigurationError);
    vi.stubEnv("PAYPAL_SANDBOX_TEST_PRODUCT_ID", "not-a-uuid");
    expect(() => getSandboxTestProductId()).toThrow(PayPalConfigurationError);
    vi.stubEnv("PAYPAL_SANDBOX_TEST_PRODUCT_ID", SANDBOX_TEST_PRODUCT_ID);
    expect(getSandboxTestProductId()).toBe(SANDBOX_TEST_PRODUCT_ID);
  });

  it("accepts only the exact hidden test product", () => {
    expect(isSandboxTestProduct(product, SANDBOX_TEST_PRODUCT_ID)).toBe(true);
    expect(isSandboxTestProduct({ ...product, id: requestId }, SANDBOX_TEST_PRODUCT_ID)).toBe(false);
    expect(isSandboxTestProduct({ ...product, slug: "public-product" }, SANDBOX_TEST_PRODUCT_ID)).toBe(false);
    expect(isSandboxTestProduct({ ...product, published: true }, SANDBOX_TEST_PRODUCT_ID)).toBe(false);
    expect(isSandboxTestProduct(null, SANDBOX_TEST_PRODUCT_ID)).toBe(false);
  });

  it("rejects public, manipulated, and non-UUID product IDs", () => {
    expect(parseSandboxOrderRequest(
      { productId: requestId, requestId },
      SANDBOX_TEST_PRODUCT_ID,
    )).toMatchObject({ ok: false, status: 403 });
    expect(parseSandboxOrderRequest(
      { productId: "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa", requestId },
      SANDBOX_TEST_PRODUCT_ID,
    )).toMatchObject({ ok: false, status: 403 });
    expect(parseSandboxOrderRequest(
      { productId: "not-a-uuid", requestId },
      SANDBOX_TEST_PRODUCT_ID,
    )).toMatchObject({ ok: false, status: 400 });
  });

  it("rejects browser-supplied price, amount, and quantity fields", () => {
    for (const field of ["price", "amount", "quantity"]) {
      expect(parseSandboxOrderRequest(
        { productId: SANDBOX_TEST_PRODUCT_ID, requestId, [field]: 999 },
        SANDBOX_TEST_PRODUCT_ID,
      )).toMatchObject({ ok: false, status: 400 });
    }
  });

  it("validates the server-side order snapshot and unit price", () => {
    expect(isAuthorizedSandboxOrder(order, product, SANDBOX_TEST_PRODUCT_ID, 0.1)).toBe(true);
    expect(isAuthorizedSandboxOrder(
      { ...order, amount_usd: 999 },
      product,
      SANDBOX_TEST_PRODUCT_ID,
      0.1,
    )).toBe(false);
    expect(isAuthorizedSandboxOrder(
      { ...order, quantity: 2 },
      product,
      SANDBOX_TEST_PRODUCT_ID,
      0.1,
    )).toBe(false);
    expect(isAuthorizedSandboxOrder(
      order,
      product,
      SANDBOX_TEST_PRODUCT_ID,
      0.2,
    )).toBe(false);
  });

  it("accepts only pending orders no older than thirty minutes", () => {
    const now = Date.now();
    expect(isFreshSandboxOrder(new Date(now - 5 * 60_000).toISOString(), now)).toBe(true);
    expect(isFreshSandboxOrder(new Date(now - 31 * 60_000).toISOString(), now)).toBe(false);
    expect(isFreshSandboxOrder(new Date(now + 60_000).toISOString(), now)).toBe(false);
    expect(isFreshSandboxOrder("invalid-date", now)).toBe(false);
  });
});
