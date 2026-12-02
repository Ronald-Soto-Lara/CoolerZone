import { beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => {
  class ConfigurationError extends Error {}
  class AuthenticationError extends Error {}
  class ApiError extends Error {
    constructor(message: string, readonly status: number, readonly paypalName?: string, readonly debugId?: string) {
      super(message);
    }
  }
  class SupabaseConfigurationError extends Error {}
  return {
    assertSandboxMode: vi.fn(),
    createSupabaseAdmin: vi.fn(),
    getPayPalAccessToken: vi.fn(),
    paypalRequest: vi.fn(),
    PayPalConfigurationError: ConfigurationError,
    PayPalAuthenticationError: AuthenticationError,
    PayPalApiError: ApiError,
    SupabaseAdminConfigurationError: SupabaseConfigurationError,
  };
});

vi.mock("@/lib/supabase-admin", () => ({
  createSupabaseAdmin: mocks.createSupabaseAdmin,
  SupabaseAdminConfigurationError: mocks.SupabaseAdminConfigurationError,
}));

vi.mock("@/lib/paypal-server", () => ({
  assertSandboxMode: mocks.assertSandboxMode,
  getPayPalAccessToken: mocks.getPayPalAccessToken,
  paypalRequest: mocks.paypalRequest,
  PayPalConfigurationError: mocks.PayPalConfigurationError,
  PayPalAuthenticationError: mocks.PayPalAuthenticationError,
  PayPalApiError: mocks.PayPalApiError,
}));
vi.mock("next/cache", () => ({ revalidatePath: vi.fn() }));

import { POST as createOrder } from "./route";
import { GET as checkAvailability } from "./route";
import { POST as captureOrder } from "./[orderID]/capture/route";
import { SANDBOX_TEST_PRODUCT_ID } from "@/lib/paypal-sandbox";

const paypalOrderId = "SANDBOX-ORDER-001";
type Product = { id: string; name: string; slug: string; price: number; stock: number; published: boolean };
type Simulation = {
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
type State = { products: Product[]; orders: Simulation[]; rpcCalls: number; recordsTableAvailable: boolean };

function publicProducts() {
  return Array.from({ length: 9 }, (_, i) => ({
    id: `00000000-0000-4000-8000-${String(i + 1).padStart(12, "0")}`,
    name: `Cooler ${i + 1}`,
    slug: `cooler-${i + 1}`,
    price: 100 + i,
    stock: 5 + i,
    published: true,
  }));
}

function sandboxDemoProduct() {
  return {
    id: SANDBOX_TEST_PRODUCT_ID,
    name: "CoolerZone Sandbox Test Product",
    slug: "coolerzone-sandbox-test",
    price: 10,
    stock: 100,
    published: false,
  };
}

function makeDatabase(state: State) {
  return {
    from(table: "products" | "paypal_sandbox_orders") {
      const filters: Record<string, string> = {};
      const builder: {
        select: (columns: string) => typeof builder;
        eq: (column: string, value: string) => typeof builder;
        maybeSingle: <T>() => Promise<{ data: T | null; error: { message: string } | null }>;
        insert: (record: Record<string, unknown>) => Promise<{ error: { code?: string; message: string } | null }>;
        update: (record: Record<string, unknown>) => typeof builder;
      } = {} as typeof builder;
      builder.select = () => builder;
      builder.eq = (column, value) => { filters[column] = value; return builder; };
      builder.maybeSingle = async <T>() => {
        if (table === "paypal_sandbox_orders" && !state.recordsTableAvailable) {
          return { data: null, error: { message: "relation does not exist" } };
        }
        const rows = table === "products" ? state.products : state.orders;
        const row = rows.find((candidate) =>
          Object.entries(filters).every(([key, value]) =>
            String((candidate as unknown as Record<string, unknown>)[key]) === value,
          ),
        );
        return { data: (row as T | undefined) ?? null, error: null };
      };
      builder.insert = async (record) => {
        state.orders.push({
          id: "11111111-1111-4111-8111-111111111111",
          request_id: String(record.request_id),
          paypal_order_id: String(record.paypal_order_id),
          paypal_capture_request_id: "22222222-2222-4222-8222-222222222222",
          paypal_capture_id: null,
          product_id: String(record.product_id),
          product_name: String(record.product_name),
          quantity: Number(record.quantity),
          unit_price_bob: Number(record.unit_price_bob),
          exchange_rate: Number(record.exchange_rate),
          amount_usd: Number(record.amount_usd),
          currency_code: "USD",
          status: "pending",
          created_at: new Date().toISOString(),
        });
        return { error: null };
      };
      builder.update = (record) => {
        const updateRows = () => {
          const row = state.orders.find((candidate) =>
            Object.entries(filters).every(([key, value]) =>
              String((candidate as unknown as Record<string, unknown>)[key]) === value,
            ),
          );
          if (row) Object.assign(row, record);
        };
        (builder as { then?: unknown }).then = undefined;
        Object.defineProperty(builder, "eq", { value: (column: string, value: string) => {
          filters[column] = value;
          updateRows();
          return builder;
        }, configurable: true });
        return builder;
      };
      return builder;
    },
    async rpc() {
      state.rpcCalls += 1;
      return { data: null, error: null };
    },
  };
}

async function postCreate(body: unknown) {
  return createOrder(new Request("http://localhost/api/paypal/orders", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  }));
}
async function getAvailability(productId: string) {
  return checkAvailability(new Request(`http://localhost/api/paypal/orders?productId=${productId}`));
}
async function postCapture(orderID = paypalOrderId) {
  return captureOrder(new Request(`http://localhost/api/paypal/orders/${orderID}/capture`, { method: "POST" }), {
    params: Promise.resolve({ orderID }),
  });
}

let state: State;

describe("catalog Sandbox purchases", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.stubEnv("PAYPAL_MODE", "sandbox");
    vi.stubEnv("PAYPAL_SANDBOX_TEST_PRODUCT_ID", SANDBOX_TEST_PRODUCT_ID);
    vi.stubEnv("PAYPAL_BOB_TO_USD_RATE", "0.1");
    vi.stubEnv("PAYPAL_CLIENT_ID", "sandbox-client");
    vi.stubEnv("NEXT_PUBLIC_PAYPAL_CLIENT_ID", "sandbox-client");
    vi.stubEnv("PAYPAL_CLIENT_SECRET", "sandbox-secret");
    vi.stubEnv("NEXT_PUBLIC_PAYPAL_BOB_TO_USD_RATE", "0.1");
    state = {
      products: [...publicProducts(), sandboxDemoProduct()],
      orders: [],
      rpcCalls: 0,
      recordsTableAvailable: true,
    };
    mocks.assertSandboxMode.mockImplementation(() => {
      if (process.env.PAYPAL_MODE !== "sandbox") throw new mocks.PayPalConfigurationError("Live blocked");
    });
    mocks.createSupabaseAdmin.mockReturnValue(makeDatabase(state));
    mocks.getPayPalAccessToken.mockResolvedValue("mock-sandbox-token");
    mocks.paypalRequest.mockImplementation(async (path: string, _token: string, init?: RequestInit) => {
      if (path === "/v2/checkout/orders") {
        const body = JSON.parse(String(init?.body));
        return { id: paypalOrderId, body };
      }
      if (path.endsWith("/capture")) {
        const product = state.products[0];
        return {
          id: paypalOrderId,
          status: "COMPLETED",
          purchase_units: [{ custom_id: product.id, reference_id: product.id, amount: { currency_code: "USD", value: "10.00" }, payments: { captures: [{ id: "CAPTURE-001", status: "COMPLETED", amount: { currency_code: "USD", value: "10.00" } }] } }],
        };
      }
      return {
        id: paypalOrderId,
        status: "APPROVED",
        purchase_units: [{ custom_id: state.orders[0]?.product_id, reference_id: state.orders[0]?.product_id, amount: { currency_code: "USD", value: "10.00" } }],
      };
    });
  });

  it("creates a simulation for each of the nine published products", async () => {
    for (let i = 0; i < 9; i += 1) {
      const product = state.products[i];
      const response = await postCreate({
        productId: product.id,
        requestId: `9c2a8b7e-3c11-4b88-a00${i}-8f60e2c1900${i}`,
      });
      expect(response.status).toBe(200);
      state.orders = [];
      mocks.paypalRequest.mockClear();
    }
  });

  it("allows the Sandbox button to display while keeping order creation blocked without its records table", async () => {
    state.recordsTableAvailable = false;
    const response = await getAvailability(state.products[0].id);
    expect(response.status).toBe(200);
    expect(await response.json()).toEqual({
      sdkAvailable: true,
      checkoutReady: false,
      reason: "records_table",
    });
    expect(mocks.paypalRequest).not.toHaveBeenCalled();

    const createResponse = await postCreate({
      productId: state.products[0].id,
      requestId: "9c2a8b7e-3c11-4b88-a001-8f60e2c19001",
    });
    expect(createResponse.status).toBe(503);
    expect(mocks.getPayPalAccessToken).not.toHaveBeenCalled();
    expect(mocks.paypalRequest).not.toHaveBeenCalled();
    expect(state.orders).toHaveLength(0);
  });

  it("reports the checkout ready only for a published product with stock", async () => {
    const ready = await getAvailability(state.products[0].id);
    expect(ready.status).toBe(200);
    expect(await ready.json()).toEqual({ sdkAvailable: true, checkoutReady: true });

    state.products[0].stock = 0;
    const unavailable = await getAvailability(state.products[0].id);
    expect(unavailable.status).toBe(409);
    expect(await unavailable.json()).toEqual({ sdkAvailable: false, reason: "product_unavailable" });
  });

  it("allows the exact unpublished Sandbox demo product when it has stock", async () => {
    const response = await getAvailability(SANDBOX_TEST_PRODUCT_ID);
    expect(response.status).toBe(200);
    expect(await response.json()).toEqual({ sdkAvailable: true, checkoutReady: true });
  });

  it("never enables the PayPal SDK in Live mode", async () => {
    vi.stubEnv("PAYPAL_MODE", "live");
    const response = await getAvailability(state.products[0].id);
    expect(response.status).toBe(503);
    expect(await response.json()).toEqual({
      sdkAvailable: false,
      reason: "configuration",
    });
    expect(mocks.paypalRequest).not.toHaveBeenCalled();
  });

  it("rejects browser-supplied prices, amounts, and quantities", async () => {
    for (const extra of [{ price: 0.01 }, { amount: 1 }, { quantity: 2 }]) {
      const response = await postCreate({
        productId: state.products[0].id,
        requestId: "9c2a8b7e-3c11-4b88-a001-8f60e2c19001",
        ...extra,
      });
      expect(response.status).toBe(400);
    }
  });

  it("uses server price and never decrements catalog stock", async () => {
    const originalStock = state.products[0].stock;
    const response = await postCreate({
      productId: state.products[0].id,
      requestId: "9c2a8b7e-3c11-4b88-a001-8f60e2c19001",
    });
    expect(response.status).toBe(200);
    expect(state.orders).toHaveLength(1);
    expect(state.orders[0].unit_price_bob).toBe(state.products[0].price);
    expect(state.products[0].stock).toBe(originalStock);
    expect(state.rpcCalls).toBe(0);
  });

  it("blocks Live mode", async () => {
    vi.stubEnv("PAYPAL_MODE", "live");
    const response = await postCreate({ productId: state.products[0].id, requestId: "9c2a8b7e-3c11-4b88-a001-8f60e2c19001" });
    expect(response.status).toBe(503);
    expect(mocks.paypalRequest).not.toHaveBeenCalled();
  });

  it("does not create inventory-changing RPC calls during capture", async () => {
    const originalStocks = state.products.map((product) => product.stock);
    await postCreate({ productId: state.products[0].id, requestId: "9c2a8b7e-3c11-4b88-a001-8f60e2c19001" });
    const response = await postCapture();
    expect(response.status).toBe(200);
    expect(state.products.map((product) => product.stock)).toEqual(originalStocks);
    expect(state.rpcCalls).toBe(0);
  });

  it("does not duplicate a repeated completed capture", async () => {
    await postCreate({ productId: state.products[0].id, requestId: "9c2a8b7e-3c11-4b88-a001-8f60e2c19001" });
    await postCapture();
    const second = await postCapture();
    expect(second.status).toBe(200);
    expect(state.orders).toHaveLength(1);
  });
});
