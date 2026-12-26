import express from "express";
import { createServer } from "http";
import path from "path";
import { fileURLToPath } from "url";
import { stripeRouter } from "./stripe";
import { checkoutRouter } from "./checkout";
import { chatRouter } from "./chat";
import { pushRouter } from "./push";
import { ttsRouter } from "./tts";
import { healthRouter } from "./health";
import { leadsRouter } from "./leads";
import { researchRouter } from "./research";
import { diagnosticRouter } from "./diagnostic";
import { freightRouter } from "./freight";
import { cspRouter } from "./csp";
import { accountRouter } from "./account";
import { seoRouter } from "./seo";
import { etiquetaRouter } from "./etiqueta/route";
import { htsRouter } from "./hts/route";
import { enviosRouter } from "./usps/route";
import { destinosRouter } from "./destinos/route";
import { revendedoresRouter } from "./revendedores/route";
import { roiRouter } from "./roi/route";
import { academiaRouter } from "./academia/route";
import { fabricantesRouter } from "./fabricantes/route";
import { casilleroRouter } from "./casillero/route";
import { inventarioRouter } from "./inventario/route";
import { vivoRouter } from "./comercio/vivo/route";
import { viralesRouter } from "./virales/route";
import { revisarConexion, videoIARouter } from "./videoIA/route";
import { revisarVoz } from "./videoIA/voz";
import { securityHeaders, permissionsPolicy, corsPolicy, methodAllowlist, apiRateLimiter, academiaRateLimiter } from "./security";
import compression from "compression";
import { validateEnv } from "./env";
import { initMonitoring, attachErrorMonitoring, captureException } from "./monitoring";
import { logSecurityEvent } from "./log";
import { caidaDemo, montarDemo } from "./caidaPrueba";
import { modoSplash } from "./splash";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

async function startServer() {
  validateEnv();
  initMonitoring();

  const app = express();
  const server = createServer(app);

  // Needed for correct req.protocol / rate-limit IPs behind a reverse
  // proxy (Render, Railway, etc. all sit behind one).
  app.set("trust proxy", 1);
  app.disable("x-powered-by");

  // Demo de recuperación (CAIDA_DEMO): sólo cae para el navegador que la
  // activa en /caida-demo; los clientes no se ven afectados. Va primero,
  // para que parezca que el servidor no está.
  app.use(caidaDemo());
  montarDemo(app);

  // Modo pantalla de código (MODO_SPLASH): muestra código de ciberseguridad
  // en lugar del sitio. Va antes de las cabeceras de seguridad porque la
  // pantalla es autosuficiente y usa script en línea; las rutas /api (pagos,
  // avisos, salud) no se tocan y siguen funcionando.
  app.use(modoSplash());

  app.use(methodAllowlist);
  app.use(securityHeaders);
  app.use(permissionsPolicy);

  // API routes — must be registered before the SPA catch-all below.
  app.use("/api", corsPolicy);
  app.use("/api", apiRateLimiter);
  app.use("/api/academia", academiaRateLimiter);
  app.use("/api", stripeRouter);
  app.use("/api", checkoutRouter);
  app.use("/api", chatRouter);
  app.use("/api", pushRouter);
  app.use("/api", ttsRouter);
  app.use("/api", healthRouter);
  app.use("/api", leadsRouter);
  app.use("/api", researchRouter);
  app.use("/api", diagnosticRouter);
  app.use("/api", freightRouter);
  app.use("/api", cspRouter);
  app.use("/api", accountRouter);
  app.use("/api", etiquetaRouter);
  app.use("/api", revendedoresRouter);
  app.use("/api", roiRouter);
  app.use("/api", academiaRouter);
  app.use("/api", fabricantesRouter);
  app.use("/api", htsRouter);
  app.use("/api", enviosRouter);
  app.use("/api", destinosRouter);
  app.use("/api", vivoRouter);
  app.use("/api", viralesRouter);
  app.use("/api", videoIARouter);
  // El Casillero está en desarrollo, en su propio servicio y su propia
  // base: acá sólo se monta si está prendido (client/src/lib/casilleroActivo.ts).
  if (String(process.env.VITE_CASILLERO_ACTIVO ?? "").toLowerCase() === "true") {
    app.use("/api", casilleroRouter);
    app.use("/api", inventarioRouter);
  }
  // Anything under /api that no router claimed is a 404, never the SPA shell.
  app.use("/api", (_req, res) => res.status(404).json({ error: "Not found" }));

  // Serve static files from dist/public in production
  const staticPath =
    process.env.NODE_ENV === "production"
      ? path.resolve(__dirname, "public")
      : path.resolve(__dirname, "..", "dist", "public");

  // gzip/brotli-negotiated compression for the static bundle (the main
  // JS chunk goes from ~1.2MB to ~340KB). Deliberately NOT applied to
  // /api responses: compressing responses that mix secrets with
  // attacker-influenced input is what the BREACH attack exploits.
  app.use(compression({ filter: (req, res) => !req.path.startsWith("/api") && compression.filter(req, res) }));

  // iOS Universal Links need this exact path with a JSON content type and
  // no extension — express.static would serve it as an octet-stream.
  app.get("/.well-known/apple-app-site-association", (_req, res) => {
    res.type("application/json").sendFile(path.join(staticPath, ".well-known", "apple-app-site-association"));
  });

  // robots.txt y sitemap.xml, generados con la URL real de la app.
  const seo = seoRouter(staticPath);
  app.use(seo.router);

  // `index: false` a propósito: por defecto express.static contesta "/"
  // con index.html tal cual está en disco, y nuestro handler de abajo
  // —el que corrige el canonical— no llegaba a ejecutarse nunca.
  app.use(express.static(staticPath, { dotfiles: "allow", index: false })); // .well-known/*

  // Handle client-side routing - serve index.html for all routes, con el
  // canonical apuntando a donde la app vive de verdad.
  app.get("*", (req, res) => seo.sendIndex(req, res));

  // Sentry sees the error first (with request context), then we answer.
  attachErrorMonitoring(app);

  // One place that turns failures into small, generic responses. Client
  // mistakes get a precise status; anything else is logged with its
  // stack on the server and answered with a bare "Internal error" — no
  // stack traces, file paths, SQL or config ever reach a response.
  app.use((err: any, req: express.Request, res: express.Response, _next: express.NextFunction) => {
    const isApi = req.path.startsWith("/api");
    if (err?.message === "Origin not allowed") return res.status(403).json({ error: "Origin not allowed" });
    if (err?.type === "entity.too.large") return res.status(413).json({ error: "Request body too large" });
    if (err?.type === "entity.parse.failed") return res.status(400).json({ error: "Malformed JSON" });

    logSecurityEvent("server_error", req, { message: String(err?.message ?? err).slice(0, 200) });
    console.error(err?.stack ?? err);
    captureException(err);
    if (isApi) return res.status(500).json({ error: "Internal error" });
    res.status(500).type("text/plain").send("Internal error");
  });

  const port = process.env.PORT || 3000;

  server.listen(port, () => {
    // Deja en el registro si la cuenta de Higgsfield (videos con IA) responde.
    setTimeout(() => {
      void revisarConexion(true).then((r) => console.log(`[video ia] ${r.conectado ? 'conectado' : 'NO conectado'}: ${r.detalle}`));
      void revisarVoz().then((r) => console.log(`[voz ia] ${r.conectado ? 'conectado' : 'NO conectado'}: ${r.detalle}`));
    }, 5000);
    console.log(`Server running on http://localhost:${port}/`);
  });
}

startServer().catch((err) => {
  console.error("Fatal startup error:", err);
  process.exit(1);
});
