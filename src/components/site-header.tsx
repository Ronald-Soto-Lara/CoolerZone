import Link from "next/link";
import { ExternalLink, ShoppingBag } from "lucide-react";
import { TrackedAnchor } from "@/components/analytics";
import { siteConfig } from "@/lib/site";

export function SiteHeader() {
  return (
    <header className="site-header">
      <div className="shell header-inner">
        <Link className="brand" href="/" aria-label="CoolerZone inicio">
          <span className="brand-mark">CZ</span>
          <span>CoolerZone</span>
        </Link>
        <nav className="main-nav" aria-label="Navegación principal">
          <TrackedAnchor href="/#catalogo" analyticsEvent="navigation_click" analyticsParameters={{ destination: "catalog" }}>Catálogo</TrackedAnchor>
          <TrackedAnchor href="/#ventajas" analyticsEvent="navigation_click" analyticsParameters={{ destination: "benefits" }}>Ventajas</TrackedAnchor>
          <TrackedAnchor href="/#contacto" analyticsEvent="navigation_click" analyticsParameters={{ destination: "contact" }}>Contacto</TrackedAnchor>
        </nav>
        <div className="social-links" aria-label="Redes sociales">
          {siteConfig.instagramUrl && (
            <TrackedAnchor href={siteConfig.instagramUrl} target="_blank" rel="noreferrer" aria-label="Instagram de CoolerZone" analyticsEvent="social_click" analyticsParameters={{ network: "instagram" }}>
              <ExternalLink size={18} />
              <span className="social-label">Instagram</span>
            </TrackedAnchor>
          )}
          {siteConfig.facebookUrl && (
            <TrackedAnchor href={siteConfig.facebookUrl} target="_blank" rel="noreferrer" aria-label="Facebook de CoolerZone" analyticsEvent="social_click" analyticsParameters={{ network: "facebook" }}>
              <ExternalLink size={18} />
              <span className="social-label">Facebook</span>
            </TrackedAnchor>
          )}
          <TrackedAnchor className="header-bag" href="/#catalogo" aria-label="Ver catálogo" analyticsEvent="navigation_click" analyticsParameters={{ destination: "catalog" }}>
            <ShoppingBag size={18} />
          </TrackedAnchor>
        </div>
      </div>
    </header>
  );
}