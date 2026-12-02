import Link from "next/link";
import { ExternalLink } from "lucide-react";
import { TrackedAnchor } from "@/components/analytics";
import { siteConfig } from "@/lib/site";

export function SiteFooter() {
  return (
    <footer className="site-footer" id="contacto">
      <div className="shell footer-grid">
        <div>
          <Link className="brand footer-brand" href="/">
            <span className="brand-mark">CZ</span>
            <span>CoolerZone</span>
          </Link>
          <p>Enfriamiento y accesorios para una experiencia mobile gaming más cómoda.</p>
        </div>
        <div>
          <p className="footer-label">Encuéntranos</p>
          <div className="footer-socials">
            {siteConfig.instagramUrl && <TrackedAnchor href={siteConfig.instagramUrl} target="_blank" rel="noreferrer" analyticsEvent="social_click" analyticsParameters={{ network: "instagram" }}><ExternalLink size={18} /> Instagram</TrackedAnchor>}
            {siteConfig.facebookUrl && <TrackedAnchor href={siteConfig.facebookUrl} target="_blank" rel="noreferrer" analyticsEvent="social_click" analyticsParameters={{ network: "facebook" }}><ExternalLink size={18} /> Facebook</TrackedAnchor>}
          </div>
        </div>
        <div>
          <p className="footer-label">Atención</p>
          <p>Pedidos y consultas por WhatsApp</p>
        </div>
      </div>
      <div className="shell footer-bottom">© {new Date().getFullYear()} CoolerZone Bolivia</div>
    </footer>
  );
}