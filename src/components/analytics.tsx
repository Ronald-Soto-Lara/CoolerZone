"use client";

import { useEffect, type AnchorHTMLAttributes } from "react";
import { usePathname } from "next/navigation";
import { sendGTMEvent } from "@next/third-parties/google";

export type AnalyticsProduct = {
  id: string;
  name: string;
  price: number;
  brand?: string | null;
  category?: string | null;
};

function toAnalyticsItem(product: AnalyticsProduct, price = product.price) {
  return {
    item_id: product.id,
    item_name: product.name,
    price,
    quantity: 1,
    ...(product.brand ? { item_brand: product.brand } : {}),
    ...(product.category ? { item_category: product.category } : {}),
  };
}

export function trackAnalyticsEvent(event: string, parameters: Record<string, unknown> = {}) {
  sendGTMEvent({ event, ...parameters });
}

type TrackedAnchorProps = Omit<AnchorHTMLAttributes<HTMLAnchorElement>, "onClick"> & {
  analyticsEvent: string;
  analyticsParameters?: Record<string, unknown>;
};

export function TrackedAnchor({
  analyticsEvent,
  analyticsParameters,
  ...anchorProps
}: TrackedAnchorProps) {
  return (
    <a
      {...anchorProps}
      onClick={() => trackAnalyticsEvent(analyticsEvent, analyticsParameters)}
    />
  );
}

export function trackEcommerceEvent(event: string, ecommerce: Record<string, unknown>) {
  sendGTMEvent({ ecommerce: null });
  sendGTMEvent({ event, ecommerce });
}

export function trackProductSelection(product: AnalyticsProduct, itemListName: string) {
  trackEcommerceEvent("select_item", {
    item_list_name: itemListName,
    currency: "BOB",
    value: product.price,
    items: [toAnalyticsItem(product)],
  });
}

export function ProductViewAnalytics({ product }: { product: AnalyticsProduct }) {
  const { id, name, price, brand, category } = product;

  useEffect(() => {
    trackEcommerceEvent("view_item", {
      currency: "BOB",
      value: price,
      items: [toAnalyticsItem({ id, name, price, brand, category })],
    });
  }, [id, name, price, brand, category]);

  return null;
}

export function RouteAnalyticsTracker() {
  const pathname = usePathname();

  useEffect(() => {
    trackAnalyticsEvent("page_view", {
      page_path: pathname,
      page_location: `${window.location.origin}${pathname}`,
      page_title: document.title,
    });
  }, [pathname]);

  return null;
}
