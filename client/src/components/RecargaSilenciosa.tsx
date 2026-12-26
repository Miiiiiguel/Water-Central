import { useEffect } from 'react';
import { escucharConexion } from '@/lib/conexion';

/** ¿La persona está escribiendo? (no se le recarga la página en la cara). */
function escribiendo(): boolean {
  const el = document.activeElement as HTMLElement | null;
  if (!el) return false;
  return el.isContentEditable || el.tagName === 'TEXTAREA' || (el.tagName === 'INPUT' && !['button', 'submit', 'checkbox', 'radio'].includes((el as HTMLInputElement).type));
}

/**
 * Cuando el servidor vuelve después de una caída, recarga la página sola,
 * sin mostrar ningún aviso. Si en ese momento la persona está escribiendo,
 * espera a que salga del campo para no borrarle lo que lleva.
 */
export default function RecargaSilenciosa() {
  useEffect(
    () =>
      escucharConexion((estado) => {
        if (estado !== 'volvio') return;
        if (!escribiendo()) return window.location.reload();
        document.addEventListener('focusout', () => window.location.reload(), { once: true });
      }),
    [],
  );
  return null;
}
