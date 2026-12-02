"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { trackAnalyticsEvent, trackEcommerceEvent } from "@/components/analytics";
import type { Product } from "@/lib/products";

declare global {
  interface Window {
    paypal?: {
      Buttons: (options: {
        style?: {
          layout?: string;
          color?: string;
          shape?: string;
          label?: string;
          height?: number;
        };
        createOrder: () => Promise<string>;
        onApprove: (data: { orderID: string }) => Promise<void>;
        onCancel?: (data: { orderID?: string }) => void;
        onError?: (error: unknown) => void;
      }) => { render: (container: HTMLElement) => Promise<void> };
      // The SDK is typed minimally because it is loaded dynamically.
    };
  }
}

export function PayPalButton({ product }: { product: Product }) {
  const containerRef = useRef<HTMLDivElement>(null);
  const requestIdRef = useRef<string | null>(null);
  const clientId = process.env.NEXT_PUBLIC_PAYPAL_CLIENT_ID;
  const exchangeRate = Number(process.env.NEXT_PUBLIC_PAYPAL_BOB_TO_USD_RATE ?? 0);
  const hasPayPalClientConfig = Boolean(
    clientId && Number.isFinite(exchangeRate) && exchangeRate > 0,
  );
  const [message, setMessage] = useState<{ text: string; type: "success" | "error" | "pending" } | null>(null);
  const [retryOrderId, setRetryOrderId] = useState<string | null>(null);
  const [availability, setAvailability] = useState<{
    productId: string;
    status: "checking" | "available" | "unavailable";
    reason?: string;
    checkoutReady?: boolean;
  }>({
    productId: product.id,
    status: hasPayPalClientConfig ? "checking" : "unavailable",
    reason: hasPayPalClientConfig ? undefined : "configuration",
  });
  const availabilityStatus = availability.productId === product.id ? availability.status : "checking";
  const availabilityReason = availability.productId === product.id ? availability.reason : undefined;
  const checkoutReady = availability.productId === product.id && availability.checkoutReady === true;
  const [isSdkLoading, setIsSdkLoading] = useState(false);
  const renderedRef = useRef(false);
  const pendingOrderStorageKey = `coolerzone:paypal:pending-capture:${product.id}`;

  const storePendingOrder = useCallback((orderID: string | null) => {
    try {
      if (orderID) {
        window.sessionStorage.setItem(pendingOrderStorageKey, orderID);
      } else {
        window.sessionStorage.removeItem(pendingOrderStorageKey);
      }
    } catch (error) {
      console.error("No se pudo guardar el estado de recuperación del pedido.", {
        error: error instanceof Error ? error.message : "Error desconocido",
      });
    }
  }, [pendingOrderStorageKey]);

  const captureOrder = useCallback(async (orderID: string) => {
    storePendingOrder(orderID);
    setRetryOrderId(orderID);
    setMessage({ text: "Confirmando el pago...", type: "pending" });

    try {
      let result: { status?: string; orderId?: string; message?: string; error?: string } = {};
      for (let attempt = 0; attempt < 3; attempt += 1) {
        let response: Response;
        try {
          response = await fetch(`/api/paypal/orders/${encodeURIComponent(orderID)}/capture`, {
            method: "POST",
          });
        } catch {
          if (attempt === 2) {
            throw new Error("No se pudo conectar para confirmar el pago. Reintenta la confirmación; no inicies otra compra.");
          }
          await new Promise((resolve) => window.setTimeout(resolve, 750 * (attempt + 1)));
          continue;
        }

        try {
          result = await response.json();
        } catch {
          if (attempt === 2) {
            throw new Error("El servidor no pudo confirmar el resultado del pago. Reintenta la confirmación.");
          }
          await new Promise((resolve) => window.setTimeout(resolve, 750 * (attempt + 1)));
          continue;
        }

        if (response.ok) break;
        if (response.status < 500 || attempt === 2) {
          throw new Error(result.error ?? "No se pudo confirmar el pago.");
        }
        await new Promise((resolve) => window.setTimeout(resolve, 750 * (attempt + 1)));
      }
      if (result.status !== "COMPLETED" && result.status !== "REFUNDED") {
        throw new Error(result.error ?? "No se pudo confirmar el pago.");
      }

      requestIdRef.current = null;
      setRetryOrderId(null);
      storePendingOrder(null);
      if (result.status === "COMPLETED") {
        const value = Number((product.price * exchangeRate).toFixed(2));
        trackEcommerceEvent("purchase", {
          transaction_id: orderID,
          currency: "USD",
          value,
          items: [{
            item_id: product.id,
            item_name: product.name,
            price: value,
            quantity: 1,
            ...(product.brand ? { item_brand: product.brand } : {}),
            ...(product.category ? { item_category: product.category } : {}),
          }],
        });
      }
      setMessage({
        text: result.status === "REFUNDED"
          ? `${result.message ?? "El pago fue reembolsado."} Referencia: ${result.orderId ?? orderID}.`
          : `Simulación Sandbox completada. No se realizó un cobro real ni se modificó el stock. Referencia: ${result.orderId ?? orderID}.`,
        type: result.status === "REFUNDED" ? "pending" : "success",
      });
    } catch (error) {
      console.error("La confirmación del pago no pudo completarse.", {
        orderID,
        error: error instanceof Error ? error.message : "Error desconocido",
      });
      setMessage({
        text: error instanceof Error
          ? error.message
          : "No se pudo confirmar el pago. Reintenta la confirmación; no inicies otra compra.",
        type: "error",
      });
    }
  }, [exchangeRate, product.brand, product.category, product.id, product.name, product.price, storePendingOrder]);

  useEffect(() => {
    let timeoutId: number | undefined;
    try {
      const savedOrderId = window.sessionStorage.getItem(pendingOrderStorageKey);
      if (savedOrderId) {
        timeoutId = window.setTimeout(() => {
          setRetryOrderId(savedOrderId);
          setMessage({
            text: "Hay un pago autorizado pendiente de confirmación. Reintenta para verificarlo antes de iniciar otra compra.",
            type: "error",
          });
        }, 0);
      }
    } catch (error) {
      console.error("No se pudo recuperar el estado pendiente del pedido.", {
        error: error instanceof Error ? error.message : "Error desconocido",
      });
    }
    return () => {
      if (timeoutId !== undefined) window.clearTimeout(timeoutId);
    };
  }, [pendingOrderStorageKey]);

  useEffect(() => {
    let active = true;

    if (!hasPayPalClientConfig) {
      return () => {
        active = false;
      };
    }

    fetch(`/api/paypal/orders?productId=${encodeURIComponent(product.id)}`, { cache: "no-store" })
      .then(async (response) => {
        let result: { sdkAvailable?: boolean; checkoutReady?: boolean; reason?: string } = {};
        try {
          result = await response.json();
        } catch {
          result = {};
        }

        if (!active) return;
        if (response.ok && result.sdkAvailable === true) {
          setAvailability({
            productId: product.id,
            status: "available",
            reason: result.reason,
            checkoutReady: result.checkoutReady === true,
          });
          setIsSdkLoading(true);
          return;
        }

        setAvailability({
          productId: product.id,
          status: "unavailable",
          reason: result.reason ?? "server_unavailable",
        });
      })
      .catch(() => {
        if (!active) return;
        setAvailability({
          productId: product.id,
          status: "unavailable",
          reason: "server_unavailable",
        });
      });

    return () => {
      active = false;
    };
  }, [hasPayPalClientConfig, product.id]);

  useEffect(() => {
    const container = containerRef.current;
    if (availabilityStatus !== "available" || !hasPayPalClientConfig || !clientId || !container) return;
    let active = true;

    function renderButtons() {
      if (!active || renderedRef.current || !window.paypal || !container) return;
      renderedRef.current = true;
      setMessage(null);

      window.paypal.Buttons({
        style: { layout: "vertical", color: "gold", shape: "rect", label: "paypal", height: 46 },
        createOrder: async () => {
          setMessage(null);
          requestIdRef.current ??= crypto.randomUUID();
          try {
            const pendingOrderId = window.sessionStorage.getItem(pendingOrderStorageKey);
            if (pendingOrderId) {
              setRetryOrderId(pendingOrderId);
              throw new Error("Hay un pago anterior pendiente de confirmación. Reintenta su confirmación antes de iniciar otra compra.");
            }
            const response = await fetch("/api/paypal/orders", {
              method: "POST",
              headers: { "Content-Type": "application/json" },
              body: JSON.stringify({ productId: product.id, requestId: requestIdRef.current }),
            });
            let result: { orderId?: string; error?: string };
            try {
              result = await response.json();
            } catch {
              throw new Error("El servidor de pagos respondió sin datos válidos.");
            }
            if (!response.ok) {
              throw new Error(result.error ?? "No se pudo iniciar el pago.");
            }
            if (!result.orderId) {
              throw new Error("PayPal no devolvió una orden válida.");
            }
            const value = Number((product.price * exchangeRate).toFixed(2));
            trackEcommerceEvent("begin_checkout", {
              currency: "USD",
              value,
              items: [{
                item_id: product.id,
                item_name: product.name,
                price: value,
                quantity: 1,
                ...(product.brand ? { item_brand: product.brand } : {}),
                ...(product.category ? { item_category: product.category } : {}),
              }],
            });
            return result.orderId;
          } catch (error) {
            const text = error instanceof Error
              ? error.message
              : "No se pudo iniciar el pago. Inténtalo nuevamente.";
            setMessage({ text, type: "error" });
            throw error;
          }
        },
        onApprove: async ({ orderID }) => {
          await captureOrder(orderID);
        },
        onCancel: () => {
          requestIdRef.current = null;
          trackAnalyticsEvent("checkout_cancel", { item_id: product.id });
          setMessage({
            text: "Pago cancelado. No se realizó ningún cobro ni se modificó el stock.",
            type: "pending",
          });
        },
        onError: (error) => {
          console.error("PayPal mostró un error en el SDK.", {
            error: error instanceof Error ? error.message : "Error desconocido",
          });
          setMessage({
            text: error instanceof Error
              ? error.message
              : "El pago no pudo completarse. Inténtalo nuevamente.",
            type: "error",
          });
        },
      }).render(container).catch((error) => {
        setIsSdkLoading(false);
        console.error("No se pudo renderizar el botón de PayPal.", {
          error: error instanceof Error ? error.message : "Error desconocido",
        });
        setMessage({
          text: "El botón de PayPal no pudo cargarse. Recarga la página e inténtalo nuevamente.",
          type: "error",
        });
      }).then(() => {
        if (active) setIsSdkLoading(false);
      });
    }

    const existingScript = document.querySelector<HTMLScriptElement>('script[data-coolerzone-paypal]');
    if (existingScript) {
      if (window.paypal) {
        renderButtons();
      } else {
        existingScript.addEventListener("load", renderButtons, { once: true });
        existingScript.addEventListener("error", () => {
          setIsSdkLoading(false);
          setMessage({
            text: "No se pudo cargar PayPal. Comprueba tu conexión e inténtalo nuevamente.",
            type: "error",
          });
        }, { once: true });
      }
    } else {
      const script = document.createElement("script");
      script.src = `https://www.paypal.com/sdk/js?client-id=${encodeURIComponent(clientId)}&currency=USD&intent=capture&components=buttons&disable-funding=card,credit,paylater`;
      script.async = true;
      script.setAttribute("data-coolerzone-paypal", "true");
      script.onload = renderButtons;
      script.onerror = () => {
        if (!active) return;
        setIsSdkLoading(false);
        setMessage({
          text: "No se pudo cargar PayPal. Comprueba tu conexión e inténtalo nuevamente.",
          type: "error",
        });
      };
      document.head.appendChild(script);
    }

    return () => {
      active = false;
      renderedRef.current = false;
      container.replaceChildren();
    };
  }, [
    captureOrder,
    clientId,
    exchangeRate,
    hasPayPalClientConfig,
    availabilityStatus,
    pendingOrderStorageKey,
    product.brand,
    product.category,
    product.id,
    product.name,
    product.price,
  ]);

  return (
    <div className="paypal-checkout">
      {!hasPayPalClientConfig && (
        <p className="config-note">PayPal Sandbox no está configurado. No se habilitó el checkout.</p>
      )}
      {hasPayPalClientConfig && availabilityStatus === "checking" && (
        <p className="payment-status payment-status-pending" role="status">
          Verificando que el checkout Sandbox esté listo...
        </p>
      )}
      {hasPayPalClientConfig && availabilityStatus === "unavailable" && (
        <p className="payment-status payment-status-error" role="alert">
          {availabilityReason === "records_table"
            ? "El checkout Sandbox está suspendido porque falta crear el registro separado en Supabase. No se realizó ningún pago. Aplica la migración 20261202000000_create_paypal_sandbox_orders.sql y vuelve a desplegar."
            : availabilityReason === "product_unavailable"
              ? "Este producto ya no está publicado o no tiene stock; no se habilitó el checkout."
              : availabilityReason === "configuration"
                ? "La configuración Sandbox del servidor no está completa. No se habilitó el checkout."
                : "No se pudo verificar el checkout Sandbox. Por seguridad, los botones están deshabilitados y no se realizó ningún pago."}
        </p>
      )}
      {availabilityStatus === "available" && !checkoutReady && (
        <p className="payment-status payment-status-pending" role="status">
          PayPal Sandbox se muestra, pero no se pueden crear órdenes hasta que el registro separado esté disponible.
          Aplica la migración 20261202000000_create_paypal_sandbox_orders.sql. No se realizará ningún pago mientras falte.
        </p>
      )}
      {availabilityStatus === "available" && (
        <>
          {isSdkLoading && <p className="payment-status payment-status-pending" role="status">Cargando PayPal Sandbox...</p>}
          <div ref={containerRef} />
        </>
      )}
      {message && (
        <p
          className={`payment-status ${message.type === "error" ? "payment-status-error" : ""}`}
          role={message.type === "error" ? "alert" : "status"}
        >
          {message.text}
        </p>
      )}
      {retryOrderId && (
        <button
          className="button button-primary"
          type="button"
          disabled={message?.type === "pending"}
          onClick={() => void captureOrder(retryOrderId)}
        >
          Reintentar confirmación del pedido
        </button>
      )}
    </div>
  );
}
