import { beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => {
  class ConfigurationError extends Error {}
  class AuthenticationError extends Error {}
  class ApiError extends Error {
    constructor(
      message: string,
      readonly status: number,
      readonly paypalName?: string,
      readonly debugId?: string,
    ) {
      super(message);
    }
  }
  class SupabaseConfigurationError extends Error {}

  return {
    assertSandboxMode: vi.fn(() => {
      if (process.env.PAYPAL_MODE !== "sandbox") {
        throw new ConfigurationError("Sandbox only");
      }
    }),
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

vi.mock("next/cache", () => ({
  revalidatePath: vi.fn(),
}));

import { POST as createOrder } from "./route";
import { POST as captureOrder } from "./[orderID]/capture/route";
import {
  SANDBOX_TEST_PRODUCT_ID,
  SANDBOX_TEST_PRODUCT_SLUG,
} from "@/lib/paypal-sandbox";

const requestId = "9c2a8b7e-3c11-4b88-a001-8f60e2c19001";
const paypalOrderId = "SANDBOX-ORDER-001";
const orderRowId = "a1a1a1a1-a1a1-41a1-81a1-a1a1a1a1a1a1";

type TestProduct = {
  id: string;
  name: string;
  slug: string;
  price: number;
  stock: number;
  published: boolean;
};

type TestOrder = {
  id: string;
  request_id: string;
  paypal_order_id: string;
  paypal_capture_id: string | null;
  paypal_capture_request_id: string;
  paypal_refund_request_id: string;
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

type TestState = {
  products: TestProduct[];
  orders: TestOrder[];
  rpcCalls: number;
  createdPayPalOrder?: Record<string, unknown>;
};

type QueryBuilder = {
  select: (_columns: string) => QueryBuilder;
  eq: (column: string, value: string) => QueryBuilder;
  maybeSingle: <T>() => Promise<{ data: T | null; error: null }>;
  insert: (record: Record<string, unknown>) => Promise<{ error: null }>;
};

function makeDatabase(state: TestState) {
  return {
    from(table: "products" | "orders") {
      const filters: Record<string, string> = {};
      const builder: QueryBuilder = {
        select() {
          return builder;
        },
        eq(column, value) {
          filters[column] = value;
          return builder;
        },
        async maybeSingle<T>() {
          const rows: Array<Record<string, unknown>> = table === "products"
            ? state.products
            : state.orders;
          const row = rows.find((candidate) =>
            Object.entries(filters).every(([key, value]) => String(candidate[key]) === value),
          );
          return { data: (row as T | undefined) ?? null, error: null };
        },
        async insert(record) {
          const row = record as unknown as Omit<TestOrder, "id" | "paypal_capture_id" | "paypal_capture_request_id" | "paypal_refund_request_id" | "created_at">;
          state.orders.push({
            ...row,
            id: orderRowId,
            paypal_capture_id: null,
            paypal_capture_request_id: "b2b2b2b2-b2b2-42b2-82b2-b2b2b2b2b2b2",
            paypal_refund_request_id: "c3c3c3c3-c3c3-43c3-83c3-c3c3c3c3c3c3",
            created_at: new Date().toISOString(),
          });
          return { error: null };
        },
      };
      return builder;
    },
    async rpc(_functionName: string, args: Record<string, string>) {
      state.rpcCalls += 1;
      const order = state.orders.find((candidate) => candidate.paypal_order_id === args.p_paypal_order_id);
      if (!order) return { data: null, error: new Error("Missing order") };
      if (order.status === "completed" || order.status === "refund_pending" || order.status === "refunded") {
        return { data: [{ order_status: order.status, order_id: order.id }], error: null };
      }

      const product = state.products.find((candidate) => candidate.id === order.product_id);
      if (!product || product.stock < order.quantity) {
        order.status = "refund_pending";
      } else {
        product.stock -= order.quantity;
        order.status = "completed";
      }
      order.paypal_capture_id = args.p_capture_id;
      return { data: [{ order_status: order.status, order_id: order.id }], error: null };
    },
  };
}

function makeProduct(id: string, overrides: Partial<TestProduct> = {}): TestProduct {
  return {
    id,
    name: "CoolerZone Sandbox Test Product",
    slug: SANDBOX_TEST_PRODUCT_SLUG,
    price: 10,
    stock: 100,
    published: false,
    ...overrides,
  };
}

function makeOrder(productId = SANDBOX_TEST_PRODUCT_ID, overrides: Partial<TestOrder> = {}): TestOrder {
  return {
    id: orderRowId,
    request_id: requestId,
    paypal_order_id: paypalOrderId,
    paypal_capture_id: null,
    paypal_capture_request_id: "b2b2b2b2-b2b2-42b2-82b2-b2b2b2b2b2b2",
    paypal_refund_request_id: "c3c3c3c3-c3c3-43c3-83c3-c3c3c3c3c3c3",
    product_id: productId,
    product_name: "CoolerZone Sandbox Test Product",
    quantity: 1,
    unit_price_bob: 10,
    exchange_rate: 0.1,
    amount_usd: 1,
    currency_code: "USD",
    status: "pending",
    created_at: new Date().toISOString(),
    ...overrides,
  };
}

function makePayPalOrder(status: "APPROVED" | "COMPLETED") {
  return {
    id: paypalOrderId,
    status,
    purchase_units: [{
      custom_id: SANDBOX_TEST_PRODUCT_ID,
      reference_id: SANDBOX_TEST_PRODUCT_ID,
      amount: { currency_code: "USD", value: "1.00" },
      ...(status === "COMPLETED"
        ? { payments: { captures: [{ id: "CAPTURE-001", status: "COMPLETED", amount: { currency_code: "USD", value: "1.00" } }] } }
        : {}),
    }],
    payer: { email_address: "sandbox@example.invalid" },
  };
}

function makePublicProducts() {
  return Array.from({ length: 9 }, (_, index) => makeProduct(
    `00000000-0000-4000-8000-${String(index + 1).padStart(12, "0")}`,
    {
      id: `00000000-0000-4000-8000-${String(index + 1).padStart(12, "0")}`,
      name: `Published Cooler ${index + 1}`,
      slug: `published-cooler-${index + 1}`,
      price: 100 + index,
      stock: 5 + index,
      published: true,
    },
  ));
}

let state: TestState;

async function postCreate(body: unknown) {
  return createOrder(new Request("http://localhost/api/paypal/orders", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  }));
}

async function postCapture(orderID = paypalOrderId) {
  return captureOrder(new Request(`http://localhost/api/paypal/orders/${orderID}/capture`, {
    method: "POST",
  }), { params: Promise.resolve({ orderID }) });
}

describe("PayPal order routes with isolated in-memory Supabase and PayPal mocks", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.stubEnv("PAYPAL_MODE", "sandbox");
    vi.stubEnv("PAYPAL_SANDBOX_TEST_PRODUCT_ID", SANDBOX_TEST_PRODUCT_ID);
    vi.stubEnv("PAYPAL_BOB_TO_USD_RATE", "0.1");
    state = {
      products: [makeProduct(SANDBOX_TEST_PRODUCT_ID)],
      orders: [],
      rpcCalls: 0,
    };

    mocks.createSupabaseAdmin.mockReturnValue(makeDatabase(state));
    mocks.getPayPalAccessToken.mockResolvedValue("mock-sandbox-token");
    mocks.paypalRequest.mockImplementation(async (path: string, _token: string, init?: RequestInit) => {
      if (path === "/v2/checkout/orders") {
        state.createdPayPalOrder = JSON.parse(String(init?.body)) as Record<string, unknown>;
        return { id: paypalOrderId };
      }
      if (path.endsWith("/capture")) return makePayPalOrder("COMPLETED");
      return makePayPalOrder("APPROVED");
    });
  });

  it("rejects a published product before contacting PayPal", async () => {
    const publicProduct = makePublicProducts()[0];
    const response = await postCreate({ productId: publicProduct.id, requestId });

    expect(response.status).toBe(403);
    expect(mocks.paypalRequest).not.toHaveBeenCalled();
    expect(state.orders).toHaveLength(0);
  });

  it("rejects a manipulated product UUID", async () => {
    const response = await postCreate({
      productId: "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa",
      requestId,
    });

    expect(response.status).toBe(403);
    expect(mocks.createSupabaseAdmin).not.toHaveBeenCalled();
  });

  it("returns a controlled error when the configured test product is missing", async () => {
    state.products = [];
    const response = await postCreate({ productId: SANDBOX_TEST_PRODUCT_ID, requestId });

    expect(response.status).toBe(503);
    expect(await response.json()).toMatchObject({
      error: "El producto de demostración no está configurado en Supabase.",
    });
    expect(mocks.paypalRequest).not.toHaveBeenCalled();
  });

  it("creates an order only for the existing unpublished test product", async () => {
    const response = await postCreate({ productId: SANDBOX_TEST_PRODUCT_ID, requestId });

    expect(response.status).toBe(200);
    expect(await response.json()).toEqual({ orderId: paypalOrderId });
    expect(state.createdPayPalOrder).toMatchObject({
      intent: "CAPTURE",
      purchase_units: [{
        reference_id: SANDBOX_TEST_PRODUCT_ID,
        custom_id: SANDBOX_TEST_PRODUCT_ID,
        amount: { currency_code: "USD", value: "1.00" },
      }],
    });
    expect(state.orders[0].quantity).toBe(1);
    expect(state.products[0].stock).toBe(100);
  });

  it("rejects browser-supplied prices and amounts", async () => {
    for (const field of ["price", "amount"]) {
      const response = await postCreate({
        productId: SANDBOX_TEST_PRODUCT_ID,
        requestId,
        [field]: 9999,
      });
      expect(response.status).toBe(400);
    }

    expect(mocks.paypalRequest).not.toHaveBeenCalled();
    expect(state.orders).toHaveLength(0);
  });

  it("rejects browser-supplied quantities", async () => {
    const response = await postCreate({
      productId: SANDBOX_TEST_PRODUCT_ID,
      requestId,
      quantity: 2,
    });

    expect(response.status).toBe(400);
    expect(mocks.paypalRequest).not.toHaveBeenCalled();
  });

  it("rejects capture for an order belonging to a published product", async () => {
    const publicProduct = makePublicProducts()[0];
    state.products.push(publicProduct);
    state.orders.push(makeOrder(publicProduct.id));

    const response = await postCapture();

    expect(response.status).toBe(409);
    expect(mocks.getPayPalAccessToken).not.toHaveBeenCalled();
    expect(state.rpcCalls).toBe(0);
    expect(publicProduct.stock).toBe(5);
  });

  it("captures a valid test-product order through the Sandbox mock", async () => {
    state.orders.push(makeOrder());

    const response = await postCapture();

    expect(response.status).toBe(200);
    expect(await response.json()).toMatchObject({ status: "COMPLETED" });
    expect(state.orders[0].status).toBe("completed");
    expect(state.products[0].stock).toBe(99);
    expect(state.rpcCalls).toBe(1);
  });

  it("does not decrement stock again when capture is retried", async () => {
    state.orders.push(makeOrder());

    const firstResponse = await postCapture();
    const secondResponse = await postCapture();

    expect(firstResponse.status).toBe(200);
    expect(secondResponse.status).toBe(200);
    expect(state.products[0].stock).toBe(99);
    expect(state.rpcCalls).toBe(1);
  });

  it("rejects Live mode for both order creation and capture", async () => {
    vi.stubEnv("PAYPAL_MODE", "live");

    const createResponse = await postCreate({ productId: SANDBOX_TEST_PRODUCT_ID, requestId });
    const captureResponse = await postCapture();

    expect(createResponse.status).toBe(503);
    expect(captureResponse.status).toBe(503);
    expect(mocks.createSupabaseAdmin).not.toHaveBeenCalled();
    expect(mocks.getPayPalAccessToken).not.toHaveBeenCalled();
    expect(mocks.paypalRequest).not.toHaveBeenCalled();
  });

  it("fails safely when the test product ID configuration is missing", async () => {
    vi.stubEnv("PAYPAL_SANDBOX_TEST_PRODUCT_ID", "");

    const response = await postCreate({ productId: SANDBOX_TEST_PRODUCT_ID, requestId });

    expect(response.status).toBe(503);
    expect(mocks.createSupabaseAdmin).not.toHaveBeenCalled();
    expect(mocks.paypalRequest).not.toHaveBeenCalled();
  });

  it("rejects expired pending test orders before contacting PayPal", async () => {
    state.orders.push(makeOrder(SANDBOX_TEST_PRODUCT_ID, {
      created_at: new Date(Date.now() - 31 * 60_000).toISOString(),
    }));

    const response = await postCapture();

    expect(response.status).toBe(409);
    expect(mocks.getPayPalAccessToken).not.toHaveBeenCalled();
    expect(mocks.paypalRequest).not.toHaveBeenCalled();
    expect(state.products[0].stock).toBe(100);
  });

  it("leaves all nine published product stocks unchanged during rejected Sandbox attempts", async () => {
    const publicProducts = makePublicProducts();
    const originalStocks = publicProducts.map((product) => product.stock);
    state.products.push(...publicProducts);

    const responses = await Promise.all(publicProducts.map((product, index) =>
      postCreate({
        productId: product.id,
        requestId: `d${String(index + 1).padStart(7, "0")}-0000-4000-8000-000000000000`,
      }),
    ));

    expect(responses.every((response) => response.status === 403)).toBe(true);
    expect(publicProducts.map((product) => product.stock)).toEqual(originalStocks);
    expect(state.orders).toHaveLength(0);
    expect(mocks.paypalRequest).not.toHaveBeenCalled();
  });
});
