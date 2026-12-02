import { describe, expect, it } from "vitest";
import { isDemonstrationProductIllustration } from "./product-images";

describe("product image classification", () => {
  it("identifies local demonstration illustrations so they are not shown as product photos", () => {
    expect(isDemonstrationProductIllustration("/products/memo-cx12-cooler-gamer-rgb.svg")).toBe(true);
    expect(isDemonstrationProductIllustration("https://store.example/products/memo-dl21-dual-fan.svg")).toBe(true);
  });

  it("does not suppress photographs or missing images", () => {
    expect(isDemonstrationProductIllustration("/images/cooler-photo.webp")).toBe(false);
    expect(isDemonstrationProductIllustration(null)).toBe(false);
  });
});
