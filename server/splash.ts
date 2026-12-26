// Modo "pantalla de código" (MODO_SPLASH).
//
// Cuando el interruptor está encendido, cualquier visita al sitio (no a la
// API) recibe una pantalla negra con código de ciberseguridad corriendo,
// en lugar de la aplicación. Es reversible al instante: se apaga quitando
// la variable MODO_SPLASH en el servidor.
//
// Las rutas /api siguen funcionando con normalidad: los pagos, los avisos
// (webhooks) y la salud del servicio no se ven afectados; sólo cambia lo
// que ve una persona que abre la página.

import type { Request, RequestHandler } from 'express';

const RE_ON = /^(on|1|true|si|sí)$/i;

/** ¿Está encendido el modo pantalla de código? */
export const splashEncendido = (env: NodeJS.ProcessEnv = process.env) =>
  RE_ON.test((env.MODO_SPLASH || '').trim());

/**
 * Sólo interceptamos la navegación a una página (GET que pide HTML y no va
 * a /api). Un pedido de un archivo o de la API pasa de largo; igual la
 * pantalla es autosuficiente (todo va dentro) y no pide nada más.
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
<title>Easycomex</title>
<style>
 html,body{margin:0;height:100%;background:#000;overflow:hidden;font-family:"Courier New",ui-monospace,monospace}
 #rain{position:fixed;inset:0;z-index:0;opacity:.42}
 #term{position:fixed;inset:0;z-index:1;padding:16px;color:#00ff6a;font-size:13px;line-height:1.35;
   white-space:pre-wrap;word-break:break-all;text-shadow:0 0 6px rgba(0,255,110,.45);overflow:hidden}
 #term .w{color:#ffd166}#term .g{color:#39ff9c}#term .c{color:#4bd8ff}#term .r{color:#ff5d6c}
 #hdr{position:fixed;left:0;right:0;top:50%;transform:translateY(-50%);z-index:2;text-align:center;pointer-events:none}
 #hdr .b{font-size:min(10vw,78px);font-weight:bold;letter-spacing:5px;color:#00ff9c;
   text-shadow:0 0 22px rgba(0,255,130,.7),0 0 4px rgba(0,255,130,.9)}
 #hdr .s{font-size:13px;color:#8dffc8;letter-spacing:7px;margin-top:10px;opacity:.85}
 .bk{animation:bk 1s steps(2) infinite}@keyframes bk{50%{opacity:0}}
</style></head>
<body>
<canvas id="rain"></canvas>
<div id="term"></div>
<div id="hdr"><div class="b">EASYCOMEX</div><div class="s">SECURITY &middot; SYSTEM HARDENING<span class="bk">_</span></div></div>
<script>
(function(){
  function r(n){return Math.floor(Math.random()*n);}
  function hex(n){var s='',h='0123456789abcdef';for(var i=0;i<n;i++)s+=h[r(16)];return s;}
  function ip(){return (r(223)+1)+'.'+r(256)+'.'+r(256)+'.'+r(256);}
  function p2(n){return (n<10?'0':'')+n;}
  function ts(){var d=new Date();return p2(d.getHours())+':'+p2(d.getMinutes())+':'+p2(d.getSeconds());}

  // Lluvia de caracteres de fondo.
  var cv=document.getElementById('rain'),cx=cv.getContext('2d');
  var glyphs=('01 { } [ ] < > / \\\\ # $ % & * + = x A B C D E F '+
    '0 1 2 3 4 5 6 7 8 9 Ø Ω Σ Φ Ψ λ').split(' ').filter(Boolean),cols,drops;
  function size(){cv.width=innerWidth;cv.height=innerHeight;cols=Math.floor(cv.width/14);
    drops=[];for(var i=0;i<cols;i++)drops[i]=Math.random()*cv.height/14;}
  size();addEventListener('resize',size);
  function draw(){
    cx.fillStyle='rgba(0,0,0,.09)';cx.fillRect(0,0,cv.width,cv.height);
    cx.fillStyle='#00ff6a';cx.font='13px monospace';
    for(var i=0;i<drops.length;i++){
      cx.fillText(glyphs[r(glyphs.length)],i*14,drops[i]*14);
      if(drops[i]*14>cv.height&&Math.random()>.975)drops[i]=0;
      drops[i]++;
    }
  }
  setInterval(draw,55);

  // Terminal con código suelto de ciberseguridad.
  var term=document.getElementById('term'),max=64,buf=[];
  var L=[
    function(){return '['+ts()+'] <span class="g">[OK]</span> firewall perimetral activo';},
    function(){return '> nmap -sS -p1-65535 '+ip()+' --min-rate 5000';},
    function(){return 'TLS1.3 handshake '+ip()+':443 <span class="g">verificado</span>';},
    function(){return 'AES-256-GCM :: cifrando sesion '+hex(10);},
    function(){return '<span class="w">[WARN]</span> acceso bloqueado desde '+ip();},
    function(){return 'sha256: '+hex(64);},
    function(){return 'IDS/IPS :: paquetes inspeccionados '+(r(90000)+10000);},
    function(){return '> escaneando vulnerabilidades... '+r(101)+'%';},
    function(){return 'rotando llaves '+hex(6)+' -> <span class="c">'+hex(6)+'</span>';},
    function(){return 'MFA aal2 :: requerido para administracion <span class="g">[ON]</span>';},
    function(){return '0x'+hex(4)+'   '+hex(2)+' '+hex(2)+' '+hex(2)+' '+hex(2)+' '+hex(2)+' '+hex(2)+'   ....';},
    function(){return 'bloqueando contrasenas filtradas :: '+(r(9000)+500)+' hashes';},
    function(){return '<span class="r">[ALERT]</span> intento de inyeccion neutralizado ('+ip()+')';},
    function(){return 'HSTS + CSP :: cabeceras de seguridad <span class="g">aplicadas</span>';},
    function(){return 'verificando firma webhook :: '+hex(16)+' <span class="g">OK</span>';},
    function(){return 'audit :: '+(r(1200)+40)+' eventos revisados, 0 criticos';},
    function(){return 'ratelimit :: '+ip()+' -> 429 (umbral superado)';},
    function(){return '> openssl x509 -fingerprint :: '+hex(2)+':'+hex(2)+':'+hex(2)+':'+hex(2)+':'+hex(2);}
  ];
  function tick(){
    buf.push(L[r(L.length)]());
    if(buf.length>max)buf.shift();
    term.innerHTML=buf.join('\\n')+' <span class="bk">&#9608;</span>';
    term.scrollTop=term.scrollHeight;
  }
  for(var i=0;i<28;i++)tick();
  setInterval(tick,110);
})();
</script>
</body></html>`;
