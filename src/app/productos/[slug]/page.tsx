import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { ArrowLeft, MessageCircle } from "lucide-react";
import { notFound } from "next/navigation";
import { SiteFooter } from "@/components/site-footer";
import { SiteHeader } from "@/components/site-header";
import { ShareButton } from "@/components/share-button";
import { ProductViewAnalytics, TrackedAnchor } from "@/components/analytics";
import { getPublishedProduct } from "@/lib/products";
import { getWhatsAppUrl, siteConfig } from "@/lib/site";
import { PayPalButton } from "@/components/paypal-button";
import { catalogReferenceProducts } from "@/lib/catalog-expansion";
import { isDemonstrationProductIllustration } from "@/lib/product-images";

type ProductPageProps = { params: Promise<{ slug: string }> };

export async function generateStaticParams() {
  const { getPublishedProducts } = await import("@/lib/products");
  const products = await getPublishedProducts();
  return [
    ...products.map((product) => ({ slug: product.slug })),
    ...catalogReferenceProducts.map((product) => ({ slug: product.slug })),
  ];
}

export async function generateMetadata({ params }: ProductPageProps): Promise<Metadata> {
  const { slug } = await params;
  const product = await getPublishedProduct(slug);
  if (!product) return { title: "Producto no encontrado | CoolerZone" };

  const description = (
    product.description ?? `${product.name} disponible en CoolerZone Bolivia.`
  ).replace(/\s+/g, " ").trim().slice(0, 160);
  const imageUrl = product.image_url && !isDemonstrationProductIllustration(product.image_url)
    ? new URL(product.image_url, siteConfig.url).toString()
    : undefined;
  return {
    title: `${product.name} | CoolerZone Bolivia`,
    description,
    keywords: [product.name, product.brand ?? "coolers para celular", product.category ?? "accesorios gaming"],
    alternates: { canonical: `/productos/${product.slug}` },
    openGraph: {
      title: `${product.name} | CoolerZone Bolivia`,
      description,
      url: `/productos/${product.slug}`,
      siteName: siteConfig.name,
      locale: "es_LA",
      type: "website",
      ...(imageUrl ? { images: [{ url: imageUrl, alt: product.name }] } : {}),
    },
    twitter: {
      card: imageUrl ? "summary_large_image" : "summary",
      title: `${product.name} | CoolerZone Bolivia`,
      description,
      ...(imageUrl ? { images: [imageUrl] } : {}),
    },
  };
}

export default async function ProductPage({ params }: ProductPageProps) {
  const { slug } = await params;
  const product = await getPublishedProduct(slug);
  if (!product) notFound();

  const description = product.description ?? "Consulta detalles y disponibilidad de este producto CoolerZone.";
  const whatsappUrl = getWhatsAppUrl(product.name);
  const productUrl = `${siteConfig.url}/productos/${product.slug}`;
  const structuredData = {
    "@context": "https://schema.org",
    "@type": "Product",
    name: product.name,
    description,
    ...(product.image_url && !isDemonstrationProductIllustration(product.image_url)
      ? { image: [new URL(product.image_url, siteConfig.url).toString()] }
      : {}),
    brand: product.brand ? { "@type": "Brand", name: product.brand } : undefined,
    offers: {
      "@type": "Offer",
      url: productUrl,
      priceCurrency: "BOB",
      price: product.price,
      availability: product.stock > 0 ? "https://schema.org/InStock" : "https://schema.org/OutOfStock",
    },
  };
  const breadcrumbStructuredData = {
    "@context": "https://schema.org",
    "@type": "BreadcrumbList",
    itemListElement: [
      { "@type": "ListItem", position: 1, name: "Inicio", item: siteConfig.url },
      {
        "@type": "ListItem",
        position: 2,
        name: "Catálogo",
        item: `${siteConfig.url}/#catalogo`,
      },
      {
        "@type": "ListItem",
        position: 3,
        name: product.name,
        item: productUrl,
      },
    ],
  };

  return (
    <div className="site-shell">
      <SiteHeader />
      <main className="product-page shell">
        <ProductViewAnalytics product={product} />
        <nav className="breadcrumb" aria-label="Ruta de navegación">
          <Link href="/">Inicio</Link>
          <span>/</span>
          <Link href="/#catalogo">Catálogo</Link>
          <span>/</span>
          <span aria-current="page">{product.name}</span>
        </nav>
        <Link className="back-link" href="/#catalogo"><ArrowLeft size={17} /> Volver al catálogo</Link>
        <div className="product-detail">
          <div className="detail-image">
            {product.image_url && !isDemonstrationProductIllustration(product.image_url)
              ? <Image src={product.image_url} alt={product.name} fill sizes="(max-width: 800px) 100vw, 55vw" unoptimized priority />
              : (
                <div className="reference-detail-placeholder" role="img" aria-label={`Fotografía real pendiente: ${product.name}`}>
                    <span>{product.brand?.slice(0, 2).toUpperCase() ?? "CZ"}</span>
                    <small>{product.reference_status === "Información pendiente"
                      ? "Imagen correspondiente pendiente de verificación"
                      : "Fotografía real del modelo pendiente"}</small>
                  </div>
              )}
          </div>
          <article className="detail-copy">
            <p className="product-category">{product.category ?? "Accesorios gaming"}</p>
            <h1>{product.name}</h1>
            {product.brand && <p className="detail-brand">{product.brand}</p>}
            <p className="detail-price">
              {product.reference_status === "Información pendiente"
                ? "Precio pendiente"
                : `Bs ${product.price.toFixed(2)}`}
            </p>
            <p className="detail-description">{description}</p>
            {product.reference_status === "Información pendiente" ? (
              <div className="reference-product-details">
                <p className="reference-status">Información pendiente de configuración</p>
                {product.brand && <p><strong>Marca:</strong> {product.brand}</p>}
                {product.cooling_type && <p><strong>Refrigeración:</strong> {product.cooling_type}</p>}
                {product.mount_type && <p><strong>Montaje:</strong> {product.mount_type}</p>}
                {product.source_url && (
                  <a className="text-link" href={product.source_url} target="_blank" rel="noreferrer">
                    Consultar fuente oficial
                  </a>
                )}
              </div>
            ) : (
              <>
                <p className={product.stock > 0 ? "stock-available" : "stock-unavailable"}>{product.stock > 0 ? "Disponible para consulta" : "Sin stock por el momento"}</p>
                <section className="sandbox-checkout" aria-label="Demostración de compra PayPal Sandbox">
                  <p className="sandbox-checkout-note">
                    Demostración universitaria: el pago es simulado con PayPal Sandbox y no usa dinero real.
                    Esta compra no modifica el stock ni los datos del producto.
                  </p>
                  {product.stock > 0
                    ? <PayPalButton product={product} />
                    : <p className="config-note">El producto no está disponible para una compra Sandbox.</p>}
                </section>
              </>
            )}
            <div className="detail-actions">
              {whatsappUrl && <TrackedAnchor className="button button-primary" href={whatsappUrl} target="_blank" rel="noreferrer" analyticsEvent="contact_click" analyticsParameters={{ contact_method: "whatsapp", item_id: product.id }}><MessageCircle size={18} /> Consultar por WhatsApp</TrackedAnchor>}
              <ShareButton title={product.name} />
            </div>
          </article>
        </div>
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{
            __html: JSON.stringify([structuredData, breadcrumbStructuredData]).replace(
              /</g,
              "\\u003c",
            ),
          }}
        />
      </main>
      <SiteFooter />
    </div>
  );
}