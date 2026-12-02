import { describe, expect, it } from "vitest";
import { catalogReferenceProducts, getCatalogReferenceProduct } from "./catalog-expansion";

describe("CoolerZone catalog references", () => {
  it("contains verified real models as pending references", () => {
    expect(catalogReferenceProducts.length).toBeGreaterThanOrEqual(10);
    for (const product of catalogReferenceProducts) {
      expect(product.name.length).toBeGreaterThan(3);
      expect(product.brand).toBeTruthy();
      expect(product.slug).toMatch(/^[a-z0-9]+(?:-[a-z0-9]+)*$/);
      expect(product.source_url).toMatch(/^https?:\/\//);
      expect(product.price).toBe(0);
      expect(product.stock).toBe(0);
      expect(product.published).toBe(false);
      expect(product.reference_status).toBe("Información pendiente");
      expect(product.image_url).toBeNull();
      expect(product.image_status).toBe("Sin imagen verificada");
    }
  });

  it("uses unique slugs and does not duplicate original MEMO models", () => {
    const slugs = catalogReferenceProducts.map((product) => product.slug);
    expect(new Set(slugs).size).toBe(slugs.length);
    expect(slugs.every((slug) => !slug.startsWith("memo-"))).toBe(true);
  });

  it("finds reference products by exact slug", () => {
    expect(getCatalogReferenceProduct("razer-phone-cooler-chroma")?.brand).toBe("Razer");
    expect(getCatalogReferenceProduct("unknown-product")).toBeNull();
  });

  it("covers multiple brands and mounting types", () => {
    expect(new Set(catalogReferenceProducts.map((product) => product.brand)).size).toBeGreaterThanOrEqual(6);
    expect(new Set(catalogReferenceProducts.map((product) => product.mount_type)).size).toBeGreaterThanOrEqual(2);
  });
});
