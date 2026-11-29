import express from 'express';
import { getProfileFromRequest, getUserFromRequest } from './supabaseAdmin';
import { isConfigured as kalodataConfigured } from './kalodata';
import { isConfigured as jungleConfigured, probarAmazon } from './junglescout';
import { isConfigured as datosConfigured, probar as probarDatos } from './amazon/fuente';

const amazonConfigured = () => jungleConfigured() || datosConfigured();
import { esCuentaMaestra } from './maestros';
import { configurado as fedexConfigurado } from './fedex/cliente';
import { configurado as uspsConfigurado } from './usps/cliente';

// GET /api/health
//   - Unauthenticated (hosting health checks): { ok: true } only.
//   - Team members (vendedor JWT): which integrations are configured, as
//     booleans — never values. Powers the "Integraciones" dashboard panel.
// Configuration details aren't secret, but there's no reason to hand a
// map of the stack to anonymous visitors either.

const set = (name: string) => Boolean(process.env[name] && process.env[name]!.trim());

export const healthRouter = express.Router();

healthRouter.get('/health', async (req, res) => {
  res.setHeader('Cache-Control', 'no-store');

  const ctx = await getProfileFromRequest(req);
  if (!ctx || ctx.profile.role !== 'vendedor') {
    return res.json({ ok: true });
  }

  res.json({
    ok: true,
    env: process.env.NODE_ENV || 'development',
    // Los nombres de los proveedores de datos se mandan sólo acá, a un
    // vendedor autenticado. Si vivieran en el código del cliente
    // viajarían dentro del JavaScript que descarga cualquiera con
    // sesión, y bastaría abrir las herramientas del navegador para
    // saber a quién contratar directo.
    // Las claves son las públicas (server/research.ts); el nombre real
    // del proveedor sólo viaja en este valor, y sólo hacia un vendedor.
    sources: { tiktok: 'Kalodata', aduanas: 'Sicex', clasificacion: 'FedEx', amazon: 'Jungle Scout' },
    integrations: {
      supabase: set('VITE_SUPABASE_URL') && set('VITE_SUPABASE_ANON_KEY'),
      supabaseServer: set('SUPABASE_SERVICE_ROLE_KEY'),
      stripe: set('STRIPE_SECRET_KEY') && set('STRIPE_PRICE_ANALISIS_MERCADO'),
      stripeWebhook: set('STRIPE_WEBHOOK_SECRET'),
      push: set('VAPID_PUBLIC_KEY') && set('VAPID_PRIVATE_KEY') && set('PUSH_WEBHOOK_SECRET'),
      chatAI: set('ANTHROPIC_API_KEY'),
      voicePremium: set('ELEVENLABS_API_KEY') && set('ELEVENLABS_VOICE_ID'),
      monitoring: set('SENTRY_DSN'),
      calendly: set('VITE_CALENDLY_URL'),
      metaPixel: set('VITE_META_PIXEL_ID'),
      tiktokPixel: set('VITE_TIKTOK_PIXEL_ID'),
      googleAnalytics: set('VITE_GA_MEASUREMENT_ID'),
      // Kalodata solo necesita la llave: su endpoint ya lo conoce el
      // código. Pedir también KALODATA_API_URL acá hacía que el panel
      // dijera "sin conectar" con la integración funcionando.
      tiktok: kalodataConfigured(),
      aduanas: set('SICEX_API_KEY') && set('SICEX_API_URL'),
      // Ventas estimadas por marca en Amazon.
      amazon: amazonConfigured(),
      // Partidas sugeridas al terminar de leer una etiqueta.
      clasificacion: fedexConfigurado(),
      // Tarifas reales del envío dentro de EE. UU. en la calculadora ROI.
      enviosEEUU: uspsConfigurado(),
      // El diagnóstico de madurez cobra con Wompi: sin estas cuatro, el
      // cuestionario funciona gratis pero nadie puede comprar el plan.
      wompi:
        set('WOMPI_PUBLIC_KEY') &&
        set('WOMPI_PRIVATE_KEY') &&
        set('WOMPI_INTEGRITY_SECRET') &&
        set('WOMPI_EVENTS_SECRET'),
      publicAppUrl: set('PUBLIC_APP_URL'),
      // Sin esto no sale recibo al comprador ni aviso de lead al equipo.
      email: set('RESEND_API_KEY') && set('EMAIL_FROM'),
      emailTeamInbox: set('TEAM_EMAIL'),
    },
  });
});

// Para el equipo: una consulta real a la fuente de Amazon, para saber
// desde el panel por qué no trae datos (llave, plan, límite o caída).
// Sólo vendedores y cuentas maestras: la respuesta nombra al proveedor.
healthRouter.get('/health/amazon', async (req, res) => {
  res.setHeader('Cache-Control', 'no-store');
  const ctx = await getProfileFromRequest(req);
  const permitido = ctx ? ctx.profile.role === 'vendedor' || esCuentaMaestra(ctx.user) : esCuentaMaestra(await getUserFromRequest(req));
  if (!permitido) {
    return res.status(403).json({ error: 'forbidden' });
  }
  // La fuente que esté en uso (ver server/connectors.ts).
  res.json(jungleConfigured() ? await probarAmazon() : await probarDatos());
});
