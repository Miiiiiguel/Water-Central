// Modo caída de prueba (sólo cuando CAIDA_DEMO está encendido en el servidor).
//
// En una app de una sola página, muchos botones y secciones se dibujan sin
// volver a pedirle nada al servidor, así que un corte del servidor no se
// nota al tocarlos. Para la prueba se quiere lo contrario: que CUALQUIER
// clic "tumbe" la página. Entonces, al primer clic en cualquier parte, la
// pantalla se pone en blanco y, pasados ~2 minutos (cuando el servidor
// vuelve), se recarga sola. Sin avisos.
//
// Se apaga sólo en TU teléfono abriendo /caida-demo/off (y /caida-demo la
// reactiva). Se apaga para todos quitando CAIDA_DEMO en Render. Si no está
// activo, este módulo no hace absolutamente nada.

let cayendo = false;

async function activaParaEsteNavegador(): Promise<boolean> {
  try {
    const r = await fetch('/api/caida/estado', { cache: 'no-store' });
    if (!r.ok) return false; // CAIDA_DEMO apagado: la ruta no existe
    const d = (await r.json()) as { activa?: boolean };
    return Boolean(d?.activa);
  } catch {
    return false;
  }
}

function pantallaEnBlanco(): void {
  const capa = document.createElement('div');
  capa.setAttribute('data-caida', '');
  // Blanco, encima de todo. Sin texto: no es un aviso, es "se cayó".
  capa.style.cssText = 'position:fixed;inset:0;z-index:2147483647;background:#fff';
  document.body.appendChild(capa);
}

function caer(): void {
  if (cayendo) return;
  cayendo = true;
  pantallaEnBlanco();
  // Arranca la ventana de 2 min en el servidor (deja la cookie de caída).
  fetch('/api/academia', { cache: 'no-store' }).catch(() => {});
  // Cuando el servidor vuelve a responder, se recarga sola.
  const probar = () => {
    fetch('/api/health', { cache: 'no-store' })
      .then((r) => (r.ok ? window.location.reload() : setTimeout(probar, 3000)))
      .catch(() => setTimeout(probar, 3000));
  };
  setTimeout(probar, 3000);
}

/** Se instala al arrancar. Sólo actúa si el modo caída está activo. */
export async function instalarModoCaida(): Promise<void> {
  if (typeof window === 'undefined' || typeof document === 'undefined') return;
  if (!(await activaParaEsteNavegador())) return;
  const alTocar = () => caer();
  // En captura, para que salte antes que cualquier manejador de la app.
  document.addEventListener('click', alTocar, true);
  document.addEventListener('submit', alTocar, true);
  document.addEventListener('keydown', (e) => {
    if ((e as KeyboardEvent).key === 'Enter') caer();
  }, true);
}
