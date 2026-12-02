# CoolerZone Bolivia

Catálogo de coolers para celular construido con Next.js y Supabase. Los productos publicados se leen desde la tabla `products`; las compras usan PayPal.

## Configuración local

1. Copia `.env.example` a `.env.local`.
2. Completa las variables con los valores reales de tus proyectos de Supabase y PayPal.
3. Ejecuta las migraciones de Supabase y luego inicia el sitio:

```bash
npm install
npm run dev
```

`NEXT_PUBLIC_SUPABASE_URL` y `NEXT_PUBLIC_SUPABASE_ANON_KEY` son necesarias para leer el catálogo. Si aún no están configuradas, el sitio puede compilar, pero el catálogo quedará vacío y la aplicación registrará el error.

La demostración PayPal requiere `SUPABASE_SERVICE_ROLE_KEY`, las credenciales de PayPal (`PAYPAL_CLIENT_ID`, `PAYPAL_CLIENT_SECRET` y `NEXT_PUBLIC_PAYPAL_CLIENT_ID`), una tasa válida en `PAYPAL_BOB_TO_USD_RATE` y el UUID del producto en `PAYPAL_SANDBOX_TEST_PRODUCT_ID`. No expongas `SUPABASE_SERVICE_ROLE_KEY` ni `PAYPAL_CLIENT_SECRET` con el prefijo `NEXT_PUBLIC_`.

Este proyecto solo admite PayPal Sandbox. `PAYPAL_MODE` debe ser exactamente `sandbox`; si falta o tiene otro valor, las rutas de pago fallan de forma segura. No se admiten pagos Live. Los Client ID público y privado deben ser iguales y pertenecer junto con `PAYPAL_CLIENT_SECRET` a la misma aplicación Sandbox. Configura una tasa BOB→USD válida e igual en `PAYPAL_BOB_TO_USD_RATE` y `NEXT_PUBLIC_PAYPAL_BOB_TO_USD_RATE`.

Las fichas públicas muestran una simulación PayPal Sandbox junto al precio y la disponibilidad. También existe `/sandbox-demo` para el producto oculto. Tanto los nueve productos publicados como el producto oculto autorizado usan el precio calculado por el servidor y una cantidad fija de una unidad. Las compras simuladas se guardan en `paypal_sandbox_orders` y nunca llaman a `finalize_paypal_order`; por tanto no modifican el stock real. Las capturas repetidas retornan el mismo resultado sin crear un registro duplicado. Las órdenes pendientes vencen después de 30 minutos.

### Producto Sandbox de demostración

1. Confirma que las migraciones base están aplicadas y aplica manualmente la nueva migración `20261202000000_create_paypal_sandbox_orders.sql` solo cuando se autorice una operación remota. Esta migración crea el registro aislado `paypal_sandbox_orders` y no modifica ningún producto ni inventario.
2. Prepara manualmente el registro ficticio con [supabase/sandbox/sandbox_test_product.sql](./supabase/sandbox/sandbox_test_product.sql). Este archivo no está en `supabase/migrations`, no se ejecuta automáticamente, usa un UUID fijo y solo inserta el producto oculto; los conflictos no sobrescriben filas.
3. Configura `PAYPAL_SANDBOX_TEST_PRODUCT_ID` con el UUID del SQL. Si el producto no existe o no coincide exactamente, la página muestra un mensaje de configuración y no crea órdenes.
4. En `/sandbox-demo`, inicia sesión únicamente con una cuenta compradora Sandbox. No uses cuentas Live, tarjetas ni dinero real.

El seed de catálogo `20261123000000_seed_memo_coolers.sql` no es necesario para la demostración PayPal; puede añadir productos si sus slugs aún no existen.

WhatsApp, redes sociales y Tawk.to son opcionales. Consulta `.env.example` para la lista completa.

### Analítica y SEO

Google Tag Manager se carga con `NEXT_PUBLIC_GTM_ID` (el contenedor de CoolerZone es `GTM-W2NZL9K7`). La aplicación envía `page_view`, `view_item_list`, `view_item`, `select_item`, `search` (sin enviar el texto escrito), `filter_products`, `navigation_click`, `contact_click`, `social_click`, `share`, `begin_checkout`, `checkout_cancel` y `purchase` al `dataLayer`. La compra se registra solo después de que el servidor confirma el pago.

Para que los eventos lleguen a Google Analytics 4, configura en el contenedor GTM una etiqueta **Google tag** con el ID de medición `G-...` de tu propiedad y etiquetas de evento GA4 con activadores de evento personalizado que correspondan a los nombres indicados. Para evitar vistas duplicadas, desactiva la vista automática de página en la Google tag y usa el evento personalizado `page_view` que emite la aplicación. Verifica los datos en **Vista previa** de GTM y **DebugView** de GA4. No envíes correos, nombres ni otros datos personales a Analytics.

Para mejorar la indexación, configura `NEXT_PUBLIC_SITE_URL` con el dominio canónico real de producción (sin rutas; no uses una URL temporal de preview de Vercel). Después de conectar y verificar el dominio:

1. Añade el dominio como propiedad en Google Search Console y completa la verificación.
2. Envía `https://tu-dominio/sitemap.xml` desde Search Console e inspecciona la página de inicio y las fichas de productos.
3. Escribe descripciones originales y útiles para cada modelo: compatibilidad, sistema de sujeción, potencia, medidas, garantía, precio y entrega. Mantén precios y disponibilidad exactos; no inventes reseñas, especificaciones ni dirección comercial.
4. Publica guías que respondan preguntas reales de compradores y enlázalas con las fichas relevantes. Optimiza imágenes, velocidad móvil y Core Web Vitals.
5. Si existe un negocio local real y elegible, crea y verifica su Perfil de Empresa de Google con datos consistentes.

El proyecto ya genera metadatos, URL canónicas, sitemap de productos publicados, `robots.txt` y datos estructurados. Ninguna técnica garantiza el primer puesto: el ranking depende también de la competencia, la autoridad del sitio, la calidad del contenido y el tiempo de indexación.

## Base de datos y catálogo MEMO

Aplica los archivos SQL de `supabase/migrations` en orden cronológico desde Supabase CLI o el SQL Editor del proyecto. La migración `20261123000000_seed_memo_coolers.sql` agrega los seis modelos MEMO de este catálogo; usa `ON CONFLICT DO NOTHING` para no sobrescribir datos de productos ya existentes.

`products-memo-coolers.csv` contiene los mismos registros para importarlos desde el panel de Supabase. Las imágenes en `public/products` son ilustraciones conceptuales originales para demostración, no fotografías oficiales de los modelos. El stock incluido es ficticio y solo sirve para la demo; reemplázalo antes de cualquier uso comercial.

### Categorías y precios de referencia

Las categorías del filtro distinguen el sistema de sujeción: **Coolers magnéticos**, **Coolers híbridos** (imán y clip) y **Coolers con clip**. La refrigeración semiconductora/Peltier, potencia, pantalla, RGB y ventiladores se describen en cada ficha.

Los precios cargados son importes referenciales en bolivianos, no cotizaciones de distribuidores locales confirmadas. Deben verificarse antes de recibir pagos. Los listados de AliExpress se consultaron el 23 de noviembre de 2026; sus precios pueden cambiar y no incluyen necesariamente importación o entrega local:

- [MEMO CX12](https://www.aliexpress.com/w/wholesale-memo-cx12-cooler.html)
- [MEMO CX08 Pro](https://www.aliexpress.com/w/wholesale-memo-cx08-pro-cooler.html)
- [MEMO CX26 Ultra 30W](https://www.aliexpress.com/w/wholesale-memo-cx26-ultra-30w.html)
- [MEMO DL05](https://www.aliexpress.com/w/wholesale-memo-dl05-cooler.html)
- [MEMO CX07](https://www.aliexpress.com/w/wholesale-memo-cx07-cooler.html)
- [MEMO DL21](https://www.aliexpress.com/w/wholesale-memo-dl21-dual-fan.html)
