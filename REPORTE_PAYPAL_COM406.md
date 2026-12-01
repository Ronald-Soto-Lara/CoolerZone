# Reporte PayPal - CoolerZone COM406

Fecha de verificacion: 24 de noviembre de 2026.

## Evidencia más reciente: país del comprador y del vendedor

Este bloque refleja la comprobación más reciente; las secciones siguientes conservan el historial de etapas anteriores.

- Se confirmó acceso al dashboard PayPal Developer en modo Sandbox. La `Default Application` está asociada a la cuenta Business Sandbox de Bolivia (región `BO`).
- Para aislar la región del comprador se crearon cuentas Sandbox de prueba Personal y Business de EE. UU. No se usaron servicios Live, dinero real ni tarjetas.
- Se reutilizó la orden PayPal existente `20705743EE527221U`, confirmada por API como `CREATED`, sin crear otra orden. Se cerró la sesión del comprador boliviano y se inició sesión con el comprador Sandbox de EE. UU.
- El checkout volvió a mostrar `UNKNOWN` / “PayPal no está disponible en este momento”. El perfil de la sesión confirmó que el comprador conectado era el nuevo usuario Sandbox de EE. UU.
- Esto descarta que el error dependa únicamente del país del comprador. **No descarta** una limitación del vendedor/app Sandbox de Bolivia: la aplicación que creó la orden sigue asociada a ese vendedor.
- Supabase local conserva una sola fila para esa orden: pedido `0364fcec-5240-4ae0-9207-a51df851bfaa`, estado `pending`, cantidad 1 y monto USD 1.00. El producto de prueba sigue con stock 5. No hubo captura, pedido completado ni descuento.
- Para aislar al vendedor se abrió el formulario de PayPal Developer para crear una app Sandbox asociada a la cuenta Business de EE. UU. PayPal indica que al pulsar `Create App` se acepta el PayPal Developer Agreement para cuentas de EE. UU. No acepté términos legales en nombre del usuario ni creé la app.
- **ACCIÓN NECESARIA DEL USUARIO:** en la pestaña PayPal Developer abierta, crear la app Sandbox como `Merchant`, seleccionar la cuenta Business de EE. UU. y aceptar personalmente el acuerdo al pulsar `Create App`. No compartir Client ID ni Secret por chat. Después de crearla, se podrá configurar `.env.local` de forma local y volver a probar con Supabase aislado.
- En esta continuación no se modificó código ni se publicó a Vercel. Los cambios locales previos se conservaron; los nueve productos de producción no se tocaron.

## Continuación de compra Sandbox

- Se confirmó acceso al dashboard PayPal Developer, app `Default Application` en Sandbox y dos cuentas de prueba de Bolivia: una Business y una Personal.
- Se configuraron localmente `NEXT_PUBLIC_PAYPAL_CLIENT_ID`, `PAYPAL_CLIENT_ID` y `PAYPAL_CLIENT_SECRET` en `.env.local` usando copia directa al archivo local, sin mostrar valores. `.env.local` está ignorado por Git y `PAYPAL_MODE=sandbox`.
- Autenticación OAuth contra `api-m.sandbox.paypal.com` aprobada: HTTP 200. Client IDs coinciden y no se probó ni activó Live.
- Se seleccionó el producto local `Sandbox Test Cooler` (Bs 10, stock 5) y se pulsó el botón PayPal del checkout local. El popup fue bloqueado por el navegador; PayPal abrió su checkout integrado como alternativa.
- PayPal creó la orden Sandbox `20705743EE527221U`, por USD 1.00. Para no duplicar, se retomó esa misma orden desde su enlace `approve`.
- Evidencia verificada al 23 de noviembre por la noche (hora local): PayPal `CREATED`; Supabase local tiene la orden `0364fcec-5240-4ae0-9207-a51df851bfaa` en `pending`, cantidad 1, USD 1.00; stock sigue en 5. No hay captura ni pago completado.
- En el primer intento, el pegado de la contraseña no funcionó y PayPal mostró un error de autenticación; no se ingresó tarjeta. Luego se retomó el enlace de aprobación de la misma orden (sin crear otra), se introdujo el correo de la cuenta Personal Sandbox y PayPal mostró el campo de contraseña para esa cuenta.
- Después del envío de contraseña, el checkout de PayPal mostró `generic-error` / `UNKNOWN` (“PayPal no está disponible en este momento”). Reabrir el mismo enlace mostró el mismo error. La consulta API sigue reportando la orden PayPal `CREATED`; Supabase continúa `pending` y stock 5, sin captura ni descuento.
- Para descartar una limitación del navegador integrado, se abrió el enlace de aprobación de esa misma orden en el navegador predeterminado. Esto no crea otra orden; queda pendiente confirmar el checkout ahí.
- La verificación de seguridad por email de la sesión del propietario se completó; se confirmó de nuevo el acceso al dashboard Developer.
- Falta completar la aprobación Sandbox. El error aparece dentro de la página alojada de PayPal, no en la ruta local de creación de órdenes. No debe usarse tarjeta ni compartirse contraseñas/códigos por chat.
- No se modificó código de la aplicación ni configuración de Vercel. No se realizó despliegue. Conservación de los nueve productos sin cambios.

## Comprobación de acceso previa (antes de esta sesión)

- En la pestaña compartida de PayPal Developer todavía aparece “Log in to your PayPal account”, el campo “Email or mobile number” y el botón “Next”; no hay sesión de Developer iniciada.
- Se solicitó directamente al usuario que complete el inicio de sesión y cualquier verificación en esa pestaña. No se deben enviar credenciales ni códigos por chat.
- No se inspeccionaron las aplicaciones ni cuentas Sandbox, no se configuraron claves y no se inició una compra en esta continuación.
- No se cambiaron código, inventario local, Vercel ni producción.

## Continuación de prueba Sandbox

- Se reutilizó la pestaña compartida de PayPal Developer; PayPal muestra su formulario de inicio de sesión.
- Se solicitó que el propietario iniciara sesión directamente. No se recibió confirmación de acceso, así que no fue posible inspeccionar las cuentas Sandbox ni la aplicación.
- No se leyeron, copiaron ni mostraron credenciales, contraseñas, códigos de verificación o datos de pago.
- No se creó una orden en PayPal, no hubo autorización/captura y no se insertó un pedido de compra en Supabase.
- No hubo cambios de stock: continúa aplicando el resultado previo de prueba local sintética (stock restaurado a 5 y sin fila sintética).
- No se modificó ni desplegó código durante esta continuación; Vercel no se cambió.
- Para continuar: iniciar sesión en la pestaña de PayPal Developer compartida y avisar cuando se vea el dashboard. Después se revisarán la aplicación y las cuentas Sandbox, manteniendo el Secret fuera del chat.

## Continuación realizada el 24 de noviembre de 2026

- Se abrió el proyecto correcto y se conservó el arbol de trabajo existente.
- Se arrancó Docker Desktop y la instancia local Supabase volvió a quedar disponible.
- ESLint aprobó sin errores.
- `npm run build` aprobó y compiló las 14 páginas estáticas, incluida la ficha `paypal-sandbox-test-cooler`.
- El POST local válido respondió HTTP 503 porque `.env.local` no contiene las credenciales PayPal privadas.
- La respuesta local confirmó que el servidor llegó a la API y no creó una orden ni modificó inventario.
- La prueba sintética de la RPC local confirmó que la primera finalización dejó el stock 5→4 y la segunda repetición permaneció en 4.
- La repetición devolvió el mismo pedido `completed` y no creó un segundo descuento.
- Después de la prueba sintética se eliminaron el pedido y la captura sintéticos y el stock volvió a 5.
- La comprobación aislada confirmó 0 pedidos sintéticos pendientes y stock restaurado a 5.
- El POST público devolvió HTTP 503 y el despliegue actual sigue mostrando el mensaje anterior de variables Supabase faltantes.
- Se abrió PayPal Developer Sandbox; la sesión personal no estaba disponible y redirigió a inicio de sesión. No se introdujeron ni modificaron credenciales.

## Resumen ejecutivo

El checkout PayPal no se puede completar en Production: `POST https://cooler-zone.vercel.app/api/paypal/orders` respondio HTTP 503 con:

```json
{"error":"Configura NEXT_PUBLIC_SUPABASE_URL y SUPABASE_SERVICE_ROLE_KEY en Vercel."}
```

La causa quedo confirmada en Vercel: `NEXT_PUBLIC_SUPABASE_URL` y `NEXT_PUBLIC_SUPABASE_ANON_KEY` aparecen para Production y Preview, pero la busqueda de `SUPABASE_SERVICE_ROLE_KEY` no devuelve resultados. Esa clave de servidor es necesaria para crear el cliente administrativo de Supabase. No se copio ni se imprimio ningun secreto.

Prepare una instancia local Supabase aislada con Docker y las migraciones del repositorio. La tabla de pedidos y las dos RPC existen en esa instancia; se creo un producto local de prueba de 10 BOB con stock 5. `.env.local` usa las claves locales nuevas compatibles con Supabase JS y esta excluido de Git. Sus campos PayPal siguen vacios, por lo que aun no fue posible crear ni aprobar una orden Sandbox.

Las correcciones locales mejoran la recuperacion de una captura autorizada y actualizan la cache del catalogo. No estan publicadas. No se modifico ningun dato de inventario de produccion.

## 1. Error exacto y causa demostrada

- Endpoint probado previamente en Production: `POST /api/paypal/orders`.
- Respuesta: HTTP 503, solicitando configurar `NEXT_PUBLIC_SUPABASE_URL` y `SUPABASE_SERVICE_ROLE_KEY`.
- En el panel de Vercel, `NEXT_PUBLIC_SUPABASE_URL` y `NEXT_PUBLIC_SUPABASE_ANON_KEY` estan configuradas para Production y Preview.
- La busqueda por `SUPABASE_SERVICE_ROLE_KEY` no encontro la variable. Por tanto, falta en la configuracion del proyecto Vercel revisada.
- La falta de la clave administrativa explica que el servidor no pueda inicializar el cliente de Supabase antes de consultar productos o registrar una orden.
- El mensaje publico del despliegue actual revela nombres de variables requeridas. El codigo local ahora devuelve un mensaje generico y conserva el detalle tecnico solo en logs; falta desplegarlo.

## 2. Estado de PayPal

- Una vista previa anterior del dashboard de PayPal mostro modo Sandbox y una aplicacion `Default Application`; en la comprobacion actual, PayPal Developer redirigio a inicio de sesion.
- Los nombres de variables privadas/publicas de PayPal aparecen en Vercel Production. Sus valores estan ocultos; intentar revelar `PAYPAL_MODE` devolvio HTTP 403, asi que el valor configurado en Vercel no quedo verificado.
- No se compararon ni autenticaron las credenciales; no se puede afirmar que el Client ID, Secret y `PAYPAL_MODE` sean de la misma aplicacion y entorno.
- No se activo Live ni se hizo ningun pago real.

## 3. Estado de Supabase

- El dashboard esta autenticado y muestra una organizacion con un proyecto.
- Durante la inspeccion, Supabase mostro el aviso “We are investigating a technical issue”; el editor de tablas y la pagina de migraciones no cargaron sus datos y se registraron respuestas 404.
- No se pudo confirmar en la base activa la existencia de `products`, `orders`, `finalize_paypal_order` o `finalize_paypal_refund`, ni comprobar las migraciones aplicadas.
- Las migraciones estan en el repositorio. La migracion PayPal crea una tabla privada y funciones RPC que bloquean la fila del pedido y descuentan stock solo si queda inventario suficiente; sus transiciones son idempotentes.
- No se ejecuto ninguna migracion ni se escribio en el proyecto Supabase remoto. Las pruebas siguientes fueron solo locales.
- Entorno de prueba local aislado: Supabase CLI 3.3.0 con Docker; se aplicaron alli las tres migraciones existentes.
- En la base local se confirmaron `products`, `orders`, `finalize_paypal_order` y `finalize_paypal_refund`.
- El producto local `paypal-sandbox-test-cooler` se preparo a 10.00 BOB, publicado solo en la base de prueba y con stock inicial 5. La base local tiene 7 productos (6 de la migracion de semilla y este producto); `orders` inicio vacia.
- El SDK Supabase acepto la clave local `PUBLISHABLE_KEY` para la lectura publica y `SECRET_KEY` para acceso de servidor. Se mapearon a los nombres de entorno que espera la aplicacion y no se mostraron sus valores.

## 4. Cambios locales implementados

- El componente conserva en `sessionStorage` la orden cuya autorizacion necesita confirmacion y permite reintentar sin iniciar otra compra.
- Si hay una captura pendiente guardada, el boton bloquea la creacion de otra orden hasta que se reintente la confirmacion.
- La confirmacion muestra el identificador de pedido y distingue pago completo de reembolso.
- La captura revalida la pagina de catalogo y las fichas dinamicas despues de completar, incluso al reintentar una orden ya completada.
- Las rutas de creacion y captura devuelven errores de configuracion comprensibles sin exponer nombres internos de variables.
- Se elimino la ruta local `/api/paypal/status`; no debe quedar un endpoint publico que revele la presencia o el modo de configuracion.
- `.env.local` se creo con URL/keys locales de Supabase y `PAYPAL_MODE=sandbox`, con tasa local 0.1 BOB→USD. Los campos `NEXT_PUBLIC_PAYPAL_CLIENT_ID`, `PAYPAL_CLIENT_ID` y `PAYPAL_CLIENT_SECRET` estan vacios hasta la intervencion del usuario.
- `.gitignore` ya ignora `.env.local`; se verifico con `git check-ignore`.
- No se modificaron productos, nombres, precios, imagenes ni existencias de produccion; el unico producto adicional existe en la base local aislada.

## 5. Archivos locales afectados

- `.env.example`
- `README.md`
- `src/app/api/paypal/orders/route.ts`
- `src/app/api/paypal/orders/[orderID]/capture/route.ts`
- `src/app/globals.css`
- `src/components/paypal-button.tsx`
- `REPORTE_PAYPAL_COM406.md`
- Se retiro `src/app/api/paypal/status/route.ts`.

Los cambios permanecen en el arbol de trabajo y no se han enviado a GitHub.

## 6. Validaciones locales

- ESLint: aprobado.
- TypeScript: aprobado durante `next build`; `tsc --noEmit` tambien se ejecuto.
- Build de produccion: aprobado usando la instancia Supabase local aislada de `.env.local`; genero las fichas del producto de prueba y de los productos semilla sin errores de conexion.
- En la aplicacion local con `.env.local`, la clave publica leyo el producto de prueba y la clave secreta consulto `orders` correctamente.
- La ficha local `http://localhost:3111/productos/paypal-sandbox-test-cooler` se genero con nombre, precio y contenido de prueba; PayPal se muestra pendiente de configuracion hasta agregar las credenciales Sandbox.
- Sin credenciales PayPal, el POST local para el producto valido respondio HTTP 503: `Los pagos están temporalmente no disponibles por una configuración pendiente.` No se creo ninguna orden y el stock permanecio en 5.
- Con el stock de prueba temporalmente en 0, el POST respondio HTTP 409: `Producto sin stock.` El stock se restauro a 5 y no se creo ninguna orden.
- Prueba local de la RPC de finalizacion: la primera y segunda llamada con la misma captura devolvieron `completed`; el stock paso de 5 a 4, sin segundo descuento. La fila sintetica se elimino y el stock local se restauro a 5. Esto solo comprueba la RPC; no es una captura PayPal.
- Verificacion local del endpoint diagnostico: `/api/paypal/status` responde 404.
- Estas pruebas no equivalen a una compra ni a una prueba contra PayPal Sandbox.

## 7. Prueba funcional Sandbox y pedido

No realizada. La pagina de credenciales de PayPal Developer redirigio a inicio de sesion y no permitio leer la aplicacion ni obtener las credenciales Sandbox. En `.env.local` siguen vacios `NEXT_PUBLIC_PAYPAL_CLIENT_ID`, `PAYPAL_CLIENT_ID` y `PAYPAL_CLIENT_SECRET`. No existe evidencia de:

- orden creada en PayPal;
- autorizacion y captura Sandbox;
- registro de compra en Supabase con estado `completed`;
- identificador de orden real;
- stock anterior y posterior;
- proteccion observada ante una solicitud duplicada;
- cancelacion, producto agotado o reembolso.

No existe un identificador de orden real de PayPal. La prueba sintetica de RPC fue local, temporal y eliminada. No se hizo una compra real ni se escribio en produccion.

## 8. Catalogo y despliegue

- La comprobacion publica anterior encontro nueve productos visibles. Esta tarea no modifico sus datos.
- El dashboard de Vercel identifica `Ronald-Soto-Lara/CoolerZone` como el repositorio enlazado.
- La ultima Production revisada corresponde al commit `34cd138e4190bf9ad8b80262433a4fa08a3ef323`; el codigo local actual no se ha subido ni desplegado.
- No se verifico la configuracion real del catalogo contra Supabase durante esta continuacion.
- No se realizo despliegue ni se alteraron datos de produccion.

## 9. Estado por nivel de verificacion

| Area | Estado |
| --- | --- |
| Correcciones de codigo | Implementadas localmente |
| ESLint / TypeScript / build | Aprobados localmente; build sin conexion real a Supabase |
| Instancia Supabase local aislada | Preparada; migraciones y RPC verificadas |
| Claves nuevas locales con Supabase JS | Probadas; publishable/secret funcionan |
| API local de pedido | Probada; stock agotado da 409 y credenciales PayPal ausentes dan 503 sin insertar pedidos |
| RPC idempotente | Probada localmente; la repeticion no descuenta de nuevo |
| Credenciales Sandbox PayPal | No verificadas |
| Migraciones y RPC en Supabase remoto | No verificadas por fallo del dashboard |
| Compra Sandbox extremo a extremo | No probada |
| Pedido y descuento de stock | Sin evidencia |
| Production en Vercel | Sin cambios locales publicados |
| Nueve productos | Observados en el catalogo publico; no modificados |

## 10. Pendientes y bloqueos

1. Abrir [PayPal Developer Sandbox Apps](https://developer.paypal.com/dashboard/applications/sandbox), iniciar sesion y abrir `Default Application`. Copiar el Client ID a `NEXT_PUBLIC_PAYPAL_CLIENT_ID` y `PAYPAL_CLIENT_ID`, y el Secret a `PAYPAL_CLIENT_SECRET` en `.env.local`; no enviar esos valores por chat.
2. Obtener o crear una cuenta personal Sandbox de prueba en `Testing Tools > Sandbox Accounts`; autorizar la compra solo en el checkout local.
3. La instancia local y el producto ya estan preparados; conservar `PAYPAL_MODE=sandbox` y las dos tasas en 0.1 para el producto local de 10 BOB.
4. Completar la compra Sandbox, confirmar el pedido `completed` en la base local y comparar stock 5→4.
5. Repetir captura, cancelar otra orden y probar stock agotado; registrar resultados observados.
6. La variable `SUPABASE_SERVICE_ROLE_KEY` sigue ausente de Vercel Production. No desplegar ni cambiar Production hasta completar las pruebas aisladas y recibir autorizacion.
7. Solicitar autorizacion antes de subir cambios a GitHub o desplegar a Production.

La compra Sandbox sigue pendiente de las credenciales del usuario y de la cuenta compradora. No se declara terminado PayPal hasta verificar pago, pedido y descuento de stock.
