const demonstrationIllustrations = new Set([
  "/products/memo-cx07-magnetic-cooler.svg",
  "/products/memo-cx08-pro-cooler-magnetico.svg",
  "/products/memo-cx12-cooler-gamer-rgb.svg",
  "/products/memo-cx26-ultra-30w.svg",
  "/products/memo-dl05-cooler-clip-pantalla.svg",
  "/products/memo-dl21-dual-fan.svg",
]);

export function isDemonstrationProductIllustration(imageUrl: string | null | undefined) {
  if (!imageUrl) return false;

  try {
    const path = new URL(imageUrl, "https://coolerzone.invalid").pathname;
    return demonstrationIllustrations.has(path);
  } catch {
    return false;
  }
}
