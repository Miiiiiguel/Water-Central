# USACARGOS SHOP

Tienda en línea con despacho desde bodega propia, panel de administración tipo Shopify y programa de vendedores (referidos).

## Qué incluye
- **Marca**: logo oficial y colores exactos (naranja #FD6301, azul #0049A2, negro #000000); ícono de la app con la "U" del logo; imagen para compartir en redes (`public/og/marca.jpg`).
- **Experiencia de compra**: portada con pared de fotos 3D, vista rápida desde cualquier tarjeta, "Llévalos juntos" en la ficha, reseñas verificadas con estrellas y cupones de descuento (también por enlace `/?cupon=CODIGO`).
- **Tienda** (`/`): catálogo, búsqueda inteligente, carrito, checkout exprés, pago **contra entrega** y/o **Mercado Pago**, seguimiento del pedido con transportadora y guía (`/pedido/:id`), "Mis pedidos", app instalable (PWA).
- **Administración** (`/admin`, con contraseña):
  - Inicio: ventas de hoy/7/30 días, ticket promedio, pedidos por despachar, contra entrega por cobrar, comisiones por pagar, gráfica de 30 días, más vendidos e inventario bajo.
  - Pedidos: toda venta en línea queda reportada. Flujo **Por despachar → Empacado → Enviado (transportadora + guía) → Entregado**, con impresión de la orden de despacho (indica "COBRAR AL ENTREGAR" en contra entrega), aviso al cliente por WhatsApp, cancelación con devolución de inventario, nota interna e historial.
  - Productos: precio, inventario, visibilidad, nombre y descripción editables; el inventario se descuenta solo con cada venta.
  - Mensajes: bandeja de PQRS con estado (nuevo, en proceso, resuelto), nota interna y respuesta por correo o WhatsApp.
  - Cupones: porcentaje o valor fijo, compra mínima, usos máximos, vencimiento y enlace para compartir. El descuento aplica a los productos (no al envío) y la comisión del vendedor se calcula sobre el valor con descuento; si el pedido se cancela, el uso del cupón se libera.
  - Reseñas: solo los clientes con pedido entregado pueden opinar (desde la página de su pedido); se publican al aprobarlas y la tienda puede responder. La calificación se envía a Google como datos estructurados.
  - Aviso de pedidos nuevos con sonido y notificación del navegador (botón "Avisarme de pedidos nuevos" en Inicio).
  - Estadísticas anónimas (sin cookies ni IP): visitas, embudo de compra, productos más vistos, búsquedas, búsquedas sin resultado, fuentes de tráfico y dispositivos.
- **Facturación electrónica (Siigo Nube)** — Administración → Facturación:
  - Con `SIIGO_USERNAME` y `SIIGO_ACCESS_KEY` (Siigo Nube → Alianzas → Mi Credencial API) el panel carga desde Siigo los tipos de factura, formas de pago, impuestos, vendedores y grupos de inventario para elegirlos.
  - Facturación manual (botón "Facturar en Siigo" en cada pedido y facturación por lotes de pedidos elegidos) o automática al confirmarse el pago o al despachar. Solo se facturan automáticamente los pedidos desde que se activa.
  - Crea el cliente si no existe (cédula, NIT sin dígito de verificación, cédula de extranjería o pasaporte; sin documento: consumidor final 222222222222) con la ciudad en código DANE (`data/divipola.json`), y crea en Siigo los productos y el servicio de envío que falten.
  - Los precios de la tienda incluyen IVA: la factura separa base e IVA, reparte el cupón en los precios y cuadra el pago con el total que calcula Siigo. Envío a la DIAN y por correo opcionales, llave de idempotencia por pedido, reintentos automáticos ante fallas temporales y aviso de nota crédito si se cancela un pedido facturado.
  - El cliente descarga su factura en PDF desde la página de su pedido; el checkout pide tipo de documento y razón social (si es NIT).
- **Clientes**: rastreo de pedido desde cualquier dispositivo (`/rastrear`, número de pedido + celular), filtro por tipo dentro de cada categoría, "Más vendido" y compras recientes calculadas con pedidos reales, y complementos económicos en el checkout.
  - Vendedores: ventas, conversión, comisiones por pagar/pagadas, registrar pagos y ver el **panel de cada vendedor** tal como lo ve él.
- **Vendedores** (`/afiliados.html`): registro, link personal, panel con nivel (Bronce/Plata/Oro/Diamante), ganancias por mes, estado de cada venta y productos listos para compartir.
- **Información legal y PQRS**: Quiénes somos, Envíos, Cambios y garantías (retracto de 5 días hábiles, garantía legal y reversión del pago, Ley 1480 de 2011), Términos y condiciones, Privacidad (Ley 1581 de 2012) y formulario de Contacto/PQRS con número de radicado. Los mensajes llegan a **Administración → Mensajes**.

## Fotos
Las fotos salen del PDF del proveedor: se extrae la imagen original de cada producto (87 en alta resolución) y las 83 que solo existían en 122×94 px se amplían ×4 con Real-ESRGAN. Todas quedan cuadradas, con encuadre uniforme, en `public/fotos/` (900 px) y `public/fotos/s/` (400 px), más `public/og/` para compartir en redes.

## Reglas del negocio
- Contra entrega: el inventario se reserva al crear el pedido; el pago (y la comisión del vendedor) se confirma al marcarlo **Entregado y cobrado**.
- Mercado Pago: el inventario se descuenta y la comisión se genera cuando el pago queda aprobado (webhook o regreso del cliente).
- Comisión: `COMMISSION_PCT` % sobre el valor de los productos (sin envío). Si el pedido se cancela, la comisión se anula.

## Datos
Supabase, en un esquema aislado `shop` que **no** está expuesto por la API. El servidor accede solo mediante la función `public.shop_api(secret, action, args)`, que valida `SHOP_API_SECRET` (guardado en `shop_private.config`). Esquema: `supabase/schema.sql`. Sin variables de Supabase, la app usa `data/db.json` (modo local).

## Local
    npm install
    npm start            # http://localhost:3000 · admin: /admin (contraseña "admin" en local)
    npm test             # pruebas de punta a punta de la API (no tocan la base de datos real)

## Calidad
- Lighthouse (móvil): 99–100 en rendimiento, accesibilidad, buenas prácticas y SEO en las páginas públicas.
- axe-core: 0 fallas WCAG 2.1 AA en 68 vistas (tienda, checkout, pedido, referidos y administración; claro/oscuro; celular/escritorio).
- Fuentes propias precargadas, compresión, JS/CSS minificados al arrancar con versión en la URL y caché de un año, Content-Security-Policy estricta.

## Despliegue (Render)
`render.yaml` define el servicio. Variables: ver `.env.example`. Llena `LEGAL_NAME`, `LEGAL_ID` (NIT), `LEGAL_ADDRESS`, `LEGAL_CITY`, `CONTACT_EMAIL` y `CONTACT_PHONE` para que aparezcan los datos del responsable en las páginas legales. Para facturar en Siigo agrega `SIIGO_USERNAME` y `SIIGO_ACCESS_KEY` y completa Administración → Facturación. Para activar Mercado Pago agrega `MP_ACCESS_TOKEN` (y `MP_WEBHOOK_SECRET`) y configura el webhook `https://TU-DOMINIO/api/mp/webhook`.
