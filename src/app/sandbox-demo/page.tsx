import type { Metadata } from "next";
import { ProductViewAnalytics } from "@/components/analytics";
import { PayPalButton } from "@/components/paypal-button";
import { SiteFooter } from "@/components/site-footer";
import { SiteHeader } from "@/components/site-header";
import {
  getSandboxTestProductId,
  isSandboxPayPalConfigurationComplete,
  isSandboxTestProduct,
} from "@/lib/paypal-sandbox";
import type { Product } from "@/lib/products";
import { PayPalConfigurationError } from "@/lib/paypal-server";
import {
  createSupabaseAdmin,
  SupabaseAdminConfigurationError,
} from "@/lib/supabase-admin";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Demostración PayPal Sandbox | CoolerZone",
  robots: { index: false, follow: false },
};

function DemoMessage({ message }: { message: string }) {
  return (
    <div className="sandbox-demo-message" role="status">
      <h1>Demostración Sandbox no disponible</h1>
      <p>{message}</p>
    </div>
  );
}

export default async function SandboxDemoPage() {
  if (!isSandboxPayPalConfigurationComplete()) {
    return (
      <div className="site-shell">
        <SiteHeader />
        <main className="sandbox-demo shell">
          <DemoMessage message="Esta demostración solo admite PayPal Sandbox. Revisa las variables de configuración y las credenciales Sandbox." />
        </main>
        <SiteFooter />
      </div>
    );
  }

  let productId: string;
  try {
    productId = getSandboxTestProductId();
  } catch (error) {
    if (!(error instanceof PayPalConfigurationError)) throw error;
    return (
      <div className="site-shell">
        <SiteHeader />
        <main className="sandbox-demo shell">
          <DemoMessage message="La demostración no está configurada. Define un ID válido para el producto Sandbox." />
        </main>
        <SiteFooter />
      </div>
    );
  }

  let supabase: ReturnType<typeof createSupabaseAdmin>;
  try {
    supabase = createSupabaseAdmin();
  } catch (error) {
    if (!(error instanceof SupabaseAdminConfigurationError)) throw error;
    return (
      <div className="site-shell">
        <SiteHeader />
        <main className="sandbox-demo shell">
          <DemoMessage message="La conexión de servidor a Supabase no está configurada." />
        </main>
        <SiteFooter />
      </div>
    );
  }

  const { data: product, error } = await supabase
    .from("products")
    .select("id, name, slug, brand, description, price, category, image_url, stock, published, created_at, updated_at")
    .eq("id", productId)
    .maybeSingle<Product>();

  if (error) {
    console.error("No se pudo consultar el producto de demostración:", error.message);
    return (
      <div className="site-shell">
        <SiteHeader />
        <main className="sandbox-demo shell">
          <DemoMessage message="No se pudo verificar el producto Sandbox. Comprueba la conexión y vuelve a intentarlo." />
        </main>
        <SiteFooter />
      </div>
    );
  }
  if (!isSandboxTestProduct(product, productId)) {
    return (
      <div className="site-shell">
        <SiteHeader />
        <main className="sandbox-demo shell">
          <DemoMessage message="El producto de prueba no existe o no cumple la configuración requerida. No se creó ningún producto automáticamente." />
        </main>
        <SiteFooter />
      </div>
    );
  }
  if (product.stock <= 0) {
    return (
      <div className="site-shell">
        <SiteHeader />
        <main className="sandbox-demo shell">
          <DemoMessage message="El producto de prueba no tiene stock. Repón únicamente el registro de demostración de forma manual." />
        </main>
        <SiteFooter />
      </div>
    );
  }

  return (
    <div className="site-shell">
      <SiteHeader />
      <main className="sandbox-demo shell">
        <ProductViewAnalytics product={product} />
        <p className="eyebrow">Prueba universitaria · Sin dinero real</p>
        <div className="sandbox-demo-card">
          <p className="product-category">Producto exclusivo de demostración</p>
          <h1>{product.name}</h1>
          {product.brand && <p className="detail-brand">{product.brand}</p>}
          <p className="detail-price">Bs {Number(product.price).toFixed(2)}</p>
          <p className="detail-description">
            Esta compra usa PayPal Sandbox y solo puede afectar el producto separado de demostración.
            No se aceptan productos del catálogo público.
          </p>
          <p className="stock-available">Disponible para la demostración</p>
          <PayPalButton product={product} />
        </div>
      </main>
      <SiteFooter />
    </div>
  );
}
