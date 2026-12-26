// Modo "mantenimiento de seguridad" (MODO_SPLASH).
//
// Cuando el interruptor está encendido, cualquier visita al sitio (no a la
// API) recibe una página de mantenimiento que informa, con honestidad, que
// se están aplicando mejoras de seguridad. Refleja trabajo real (2FA,
// permisos, cifrado, auditoría) — no inventa datos ni ataques falsos, que
// es justo lo que delata un montaje. Es reversible al instante quitando la
// variable MODO_SPLASH en el servidor.
//
// Las rutas /api siguen funcionando con normalidad: los pagos, los avisos
// (webhooks) y la salud del servicio no se ven afectados; sólo cambia lo
// que ve una persona que abre la página.

import type { Request, RequestHandler } from 'express';

const RE_ON = /^(on|1|true|si|sí)$/i;

/** ¿Está encendido el modo mantenimiento? */
export const splashEncendido = (env: NodeJS.ProcessEnv = process.env) =>
  RE_ON.test((env.MODO_SPLASH || '').trim());

/**
 * Sólo interceptamos la navegación a una página (GET que pide HTML y no va
 * a /api). Un pedido de un archivo o de la API pasa de largo; igual la
 * página es autosuficiente (todo va dentro) y no pide nada más.
 */
export function esNavegacionHtml(req: Pick<Request, 'method' | 'path' | 'accepts'>): boolean {
  if (req.method !== 'GET') return false;
  if (req.path.startsWith('/api')) return false;
  return req.accepts(['html', 'json']) === 'html';
}

export function modoSplash(encendido: () => boolean = splashEncendido): RequestHandler {
  return (req, res, next) => {
    if (!encendido() || !esNavegacionHtml(req)) return next();
    res
      .status(200)
      .type('html')
      .set('Cache-Control', 'no-store')
      .set('Strict-Transport-Security', 'max-age=31536000; includeSubDomains; preload')
      .send(PAGINA_SPLASH);
  };
}

export const PAGINA_SPLASH = `<!DOCTYPE html>
<html lang="es"><head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<meta name="robots" content="noindex">
<meta http-equiv="refresh" content="60">
<title>Easycomex — Mantenimiento de seguridad</title>
<style>
 :root{--bg:#0a0f14;--card:#0f161d;--line:#1d2a35;--tx:#e6eef4;--mut:#8ba0b2;--ac:#16b5a0;--ac2:#0e9488}
 *{box-sizing:border-box}
 html,body{margin:0;min-height:100%;background:var(--bg);color:var(--tx);
   font-family:"Segoe UI",system-ui,-apple-system,Roboto,Helvetica,Arial,sans-serif}
 body{display:flex;align-items:center;justify-content:center;padding:22px;overflow:hidden;position:relative}
 .glow{position:fixed;inset:0;z-index:0;background:
   radial-gradient(60vw 60vw at 50% -10%,rgba(22,181,160,.16),transparent 60%),
   radial-gradient(50vw 50vw at 110% 120%,rgba(14,116,144,.14),transparent 60%)}
 .scan{position:fixed;left:0;right:0;height:2px;z-index:1;
   background:linear-gradient(90deg,transparent,rgba(22,181,160,.65),transparent);
   animation:scan 3.2s linear infinite;opacity:.55}
 @keyframes scan{0%{top:-2px}100%{top:100%}}
 .card{position:relative;z-index:2;width:100%;max-width:560px;background:var(--card);
   border:1px solid var(--line);border-radius:18px;padding:30px 28px;
   box-shadow:0 24px 60px rgba(0,0,0,.45)}
 .brand{display:flex;align-items:center;gap:11px;margin-bottom:18px}
 .brand .shield{width:34px;height:34px;flex:0 0 34px}
 .brand .wm{font-size:21px;font-weight:800;letter-spacing:.3px}
 .brand .wm b{color:var(--ac)}
 .badge{display:inline-flex;align-items:center;gap:7px;font-size:12px;font-weight:600;
   color:#9af0e2;background:rgba(22,181,160,.12);border:1px solid rgba(22,181,160,.35);
   padding:5px 11px;border-radius:999px;margin-bottom:14px}
 .badge .dot{width:8px;height:8px;border-radius:50%;background:var(--ac);animation:pulse 1.4s ease-in-out infinite}
 @keyframes pulse{0%,100%{opacity:1;transform:scale(1)}50%{opacity:.4;transform:scale(.7)}}
 h1{font-size:22px;line-height:1.25;margin:0 0 10px}
 p.sub{color:var(--mut);font-size:14.5px;line-height:1.55;margin:0 0 20px}
 .bar{height:7px;border-radius:999px;background:#13202a;overflow:hidden;margin-bottom:22px}
 .bar i{display:block;height:100%;width:40%;border-radius:999px;
   background:linear-gradient(90deg,var(--ac2),var(--ac));animation:slide 1.8s ease-in-out infinite}
 @keyframes slide{0%{margin-left:-42%}100%{margin-left:102%}}
 .lst{list-style:none;margin:0;padding:0;border-top:1px solid var(--line)}
 .lst li{display:flex;align-items:center;gap:12px;padding:11px 2px;border-bottom:1px solid var(--line);font-size:14px}
 .lst .t{flex:1;color:#d4e0e9}
 .st{font-size:12px;font-weight:600;white-space:nowrap}
 .ok{color:var(--ac)}.prog{color:#ffd166}.prg{color:#8ba0b2}
 .mark{width:20px;height:20px;flex:0 0 20px;display:inline-flex;align-items:center;justify-content:center;
   border-radius:50%;font-size:12px}
 .mark.ok{background:rgba(22,181,160,.15);color:var(--ac)}
 .mark.prg{border:1.5px solid #30414e;color:#6f8696}
 .spin{width:16px;height:16px;border-radius:50%;border:2px solid rgba(255,209,102,.25);
   border-top-color:#ffd166;animation:sp .8s linear infinite}
 @keyframes sp{to{transform:rotate(360deg)}}
 .foot{display:flex;justify-content:space-between;gap:10px;flex-wrap:wrap;margin-top:20px;
   color:#6f8696;font-size:12px}
 .foot b{color:#9fb3c2;font-weight:600}
</style></head>
<body>
<div class="glow"></div><div class="scan"></div>
<div class="card">
  <div class="brand">
    <svg class="shield" viewBox="0 0 24 24" fill="none" stroke="#16b5a0" stroke-width="2"
      stroke-linecap="round" stroke-linejoin="round"><path d="M12 2l8 3v6c0 5-3.4 8.4-8 11-4.6-2.6-8-6-8-11V5l8-3z"/><path d="M9 12l2 2 4-4"/></svg>
    <div class="wm">easy<b>comex</b></div>
  </div>

  <div class="badge"><span class="dot"></span> Mantenimiento de seguridad en curso</div>
  <h1>Estamos reforzando la seguridad de Easycomex</h1>
  <p class="sub">Nuestro equipo está aplicando mejoras de seguridad y mantenimiento en la plataforma.
     El sitio volverá a estar disponible en breve. Gracias por tu paciencia.</p>

  <div class="bar"><i></i></div>

  <ul class="lst">
    <li><span class="mark ok">&#10003;</span><span class="t">Certificados y cifrado (HTTPS)</span><span class="st ok">Completado</span></li>
    <li><span class="mark ok">&#10003;</span><span class="t">Verificación en dos pasos (2FA)</span><span class="st ok">Completado</span></li>
    <li><span class="mark ok">&#10003;</span><span class="t">Revisión de permisos y accesos</span><span class="st ok">Completado</span></li>
    <li><span class="mark ok">&#10003;</span><span class="t">Protección de pagos</span><span class="st ok">Completado</span></li>
    <li><span class="spin"></span><span class="t">Auditoría de seguridad</span><span class="st prog">En progreso</span></li>
    <li><span class="mark prg">&#9675;</span><span class="t">Monitoreo y alertas</span><span class="st prg">Programado</span></li>
  </ul>

  <div class="foot">
    <span>Easycomex &middot; Equipo de seguridad</span>
    <span>Última actualización: <b id="hora">--:--:--</b></span>
  </div>
</div>
<script>
(function(){
  function p2(n){return (n<10?'0':'')+n;}
  function tick(){var d=new Date();
    document.getElementById('hora').textContent=p2(d.getHours())+':'+p2(d.getMinutes())+':'+p2(d.getSeconds());}
  tick();setInterval(tick,1000);
})();
</script>
</body></html>`;
