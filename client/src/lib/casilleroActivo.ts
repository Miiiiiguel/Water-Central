// El Casillero (bodega, inventario, despachos) está todavía en desarrollo
// y vive en su propio servicio y su propia base. Dentro de Easycomex queda
// apagado hasta que esté listo: sin sus rutas, sin su tarjeta en el panel
// y sin sus endpoints. Se prende con VITE_CASILLERO_ACTIVO=true en Render
// (y "Save, rebuild, and deploy": las VITE_ se fijan al compilar).
//
// El servidor lee la misma variable (server/index.ts), así una sola
// perilla prende o apaga todo.

export const CASILLERO_ACTIVO = String(import.meta.env.VITE_CASILLERO_ACTIVO ?? '').toLowerCase() === 'true';
