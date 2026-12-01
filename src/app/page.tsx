    import { ArrowUpRight, MessageCircle, ShieldCheck, Truck } from "lucide-react";
    import { Catalog } from "@/components/catalog";
    import { TrackedAnchor } from "@/components/analytics";
    import { SiteFooter } from "@/components/site-footer";
    import { SiteHeader } from "@/components/site-header";
    import { getPublishedProducts } from "@/lib/products";
    import { getWhatsAppUrl, siteConfig } from "@/lib/site";

    export default async function Home() {
      const products = await getPublishedProducts();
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
                <p className="eyebrow">CoolerZone Bolivia / Gaming gear</p>
                <h1>Juega más. <span>Calienta menos.</span></h1>
                <p className="hero-description">Coolers para celular y accesorios que acompañan tus partidas largas, tus streams y cada victoria.</p>
                <div className="hero-actions">
                  <TrackedAnchor className="button button-primary" href="#catalogo" analyticsEvent="navigation_click" analyticsParameters={{ destination: "catalog" }}>Explorar catálogo <ArrowUpRight size={18} /></TrackedAnchor>
                  {whatsappUrl && <TrackedAnchor className="button button-ghost" href={whatsappUrl} target="_blank" rel="noreferrer" analyticsEvent="contact_click" analyticsParameters={{ contact_method: "whatsapp" }}><MessageCircle size={18} /> Consultar por WhatsApp</TrackedAnchor>}
                </div>
              </div>
              <div className="hero-art" aria-label="CoolerZone para setups gaming" role="img">
                <div className="hero-art-label">COOL<br />YOUR<br />GAME</div>
                <div className="hero-ring" />
                <div className="hero-device"><span>ICE<br />MODE</span></div>
                <div className="hero-sticker">CZ<br /><small>01</small></div>
              </div>
            </section>
            <section className="trust-strip shell" aria-label="Beneficios CoolerZone">
              <div><ShieldCheck size={20} /><span>Productos seleccionados</span></div>
              <div><Truck size={20} /><span>Envíos en Bolivia</span></div>
              <div><MessageCircle size={20} /><span>Atención directa</span></div>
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
