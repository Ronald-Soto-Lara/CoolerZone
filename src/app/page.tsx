    import Image from "next/image";
    import { ArrowUpRight, MessageCircle, ShieldCheck, PackageCheck, Headphones } from "lucide-react";
    import { Catalog } from "@/components/catalog";
    import { TrackedAnchor } from "@/components/analytics";
    import { SiteFooter } from "@/components/site-footer";
    import { SiteHeader } from "@/components/site-header";
    import { getPublishedProducts } from "@/lib/products";
    import { getWhatsAppUrl, siteConfig } from "@/lib/site";
    import { isDemonstrationProductIllustration } from "@/lib/product-images";

    export default async function Home() {
      const products = await getPublishedProducts();
      const featuredProduct = products.find(
        (product) => product.image_url && !isDemonstrationProductIllustration(product.image_url),
      );
      const whatsappUrl = getWhatsAppUrl();
      const structuredData = [
        {
          "@context": "https://schema.org",
          "@type": "Organization",
          "@id": `${siteConfig.url}/#organization`,
          name: siteConfig.name,
          url: siteConfig.url,
          description: siteConfig.description,
          areaServed: { "@type": "Country", name: "Bolivia" },
        },
        {
          "@context": "https://schema.org",
          "@type": "WebSite",
          "@id": `${siteConfig.url}/#website`,
          name: siteConfig.name,
          url: siteConfig.url,
          inLanguage: "es-BO",
          publisher: { "@id": `${siteConfig.url}/#organization` },
        },
      ];

      return (
        <div className="site-shell">
          <SiteHeader />
          <main>
            <section className="hero shell">
              <div className="hero-copy">
                <p className="eyebrow"><span className="eyebrow-dot" /> CoolerZone Bolivia</p>
                <h1>Enfría tu móvil.<br /><span>Eleva tu juego.</span></h1>
                <p className="hero-description">Coolers y accesorios seleccionados para partidas más largas, transmisión estable y un setup gamer listo para competir.</p>
                <div className="hero-actions">
                  <TrackedAnchor className="button button-primary" href="#catalogo" analyticsEvent="navigation_click" analyticsParameters={{ destination: "catalog" }}>Ver productos <ArrowUpRight size={18} /></TrackedAnchor>
                  {whatsappUrl && <TrackedAnchor className="button button-ghost" href={whatsappUrl} target="_blank" rel="noreferrer" analyticsEvent="contact_click" analyticsParameters={{ contact_method: "whatsapp" }}><MessageCircle size={18} /> Consultar por WhatsApp</TrackedAnchor>}
                </div>
                <div className="hero-metric" aria-label="Catálogo disponible">
                  <strong>{String(products.length).padStart(2, "0")}</strong>
                  <span>productos publicados<br />en el catálogo</span>
                </div>
              </div>
              <div className="hero-showcase" aria-label="Selección destacada de CoolerZone">
                <div className="hero-grid-pattern" />
                <span className="hero-index">CZ / {String(products.length).padStart(2, "0")}</span>
                {featuredProduct?.image_url ? (
                  <Image className="hero-product-image" src={featuredProduct.image_url} alt={featuredProduct.name} fill sizes="(max-width: 800px) 100vw, 46vw" unoptimized priority />
                ) : (
                  <div className="hero-device"><span>COOL<br />ZONE</span></div>
                )}
                <div className="hero-product-caption">
                  <span>{featuredProduct ? "Producto destacado" : "CoolerZone"}</span>
                  <strong>{featuredProduct?.name ?? "Fotografía real pendiente"}</strong>
                </div>
              </div>
            </section>
            <section className="trust-strip shell" id="ventajas" aria-label="Beneficios CoolerZone">
              <div><ShieldCheck size={21} /><span><strong>Selección cuidada</strong><small>Modelos para cada setup</small></span></div>
              <div><PackageCheck size={21} /><span><strong>Catálogo actualizado</strong><small>Disponibilidad visible</small></span></div>
              <div><Headphones size={21} /><span><strong>Atención directa</strong><small>Consulta por WhatsApp</small></span></div>
            </section>
            <Catalog products={products} />
            <section className="contact-band shell">
              <div><p className="eyebrow">¿Tienes dudas?</p><h2>Arma tu setup con nosotros.</h2></div>
              <p>Confirma disponibilidad, precios y opciones de entrega directamente por WhatsApp.</p>
              {whatsappUrl ? <TrackedAnchor className="button button-light" href={whatsappUrl} target="_blank" rel="noreferrer" analyticsEvent="contact_click" analyticsParameters={{ contact_method: "whatsapp" }}>Hablar con CoolerZone <ArrowUpRight size={18} /></TrackedAnchor> : <p className="config-note">WhatsApp estará disponible cuando se configure el número comercial.</p>}
            </section>
          </main>
          <script
            type="application/ld+json"
            dangerouslySetInnerHTML={{
              __html: JSON.stringify(structuredData).replace(/</g, "\\u003c"),
            }}
          />
          <SiteFooter />
        </div>
      );
    }
