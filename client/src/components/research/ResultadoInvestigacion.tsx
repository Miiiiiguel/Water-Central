import { useState, type ReactNode } from 'react';
import { ExternalLink, Factory, Package, RefreshCw, Search, ShoppingBag, Ship, Sparkles, Star, Store, UserRound } from 'lucide-react';
import { SOURCE_LABEL, fuenteVisible, type ResearchOk, type ResearchRow, type ResearchSource } from '@/lib/research';

// El resultado de una consulta del escritorio de investigación, como
// tarjeta: foto, título y los datos en etiquetas, en vez de un párrafo de
// viñetas. Abajo, cambiar de fuente con un toque (la misma búsqueda en
// Amazon, TikTok Shop o comercio exterior) o empezar otra.
//
// No suma ni inventa nada: pinta las filas que mandó el servidor.

const FUENTES: ResearchSource[] = (['amazon', 'tiktok', 'aduanas'] as ResearchSource[]).filter(fuenteVisible);

const ESTILO: Record<ResearchSource, { icono: typeof ShoppingBag; color: string; fondo: string }> = {
  amazon: { icono: ShoppingBag, color: 'text-[#c45500]', fondo: 'bg-[#fff4e5]' },
  tiktok: { icono: Sparkles, color: 'text-[#e1306c]', fondo: 'bg-[#fdeef4]' },
  aduanas: { icono: Ship, color: 'text-[#1d4ed8]', fondo: 'bg-[#eaf1ff]' },
};

const VISIBLES = 4;

/** Las partes de una fila ("Marca · US$24,99 · 3.000+ compras al mes"). */
const partes = (v: string) =>
  v
    .split(' · ')
    .map((x) => x.trim())
    .filter((x) => x && x !== '—');

/** La versión corta de un dato, para que las etiquetas quepan en una línea. */
export function corto(texto: string): string {
  return texto
    .replace(/^([\d.,]+\+?) compras al mes$/, '$1 al mes')
    .replace(/^puesto #(\S+) en ventas$/, '#$1 en ventas')
    .replace(/^★\s*([\d,.]+) \(([\d.,]+) reseñas\)$/, '★ $1 · $2')
    .replace(/^(\d+) vendedor(es)?$/, (_m, n: string) => `${n} vend.`);
}

function Dato({ texto }: { texto: string }) {
  // Lo que más pesa al decidir, resaltado: precio, ventas y estrellas.
  const precio = /^(US\$|USD|\$|€|MXN|CAD|GBP)/.test(texto);
  const ventas = /compras al mes|unidades|\/mes|al mes/i.test(texto);
  const estrellas = texto.startsWith('★');
  const clase = precio
    ? 'bg-primary text-white'
    : ventas
      ? 'bg-green-50 text-green-800'
      : estrellas
        ? 'bg-amber-50 text-amber-800'
        : 'bg-gray-100 text-gray-600';
  const t = corto(texto);
  return (
    <span className={`inline-flex items-center gap-0.5 whitespace-nowrap rounded-full px-1.5 py-px text-[10.5px] font-bold leading-4 ${clase}`}>
      {estrellas && <Star size={9} className="fill-current" />}
      {estrellas ? t.replace(/^★\s*/, '') : t}
    </span>
  );
}

function Producto({ fila, puesto }: { fila: ResearchRow; puesto: number }) {
  const [sinFoto, setSinFoto] = useState(false);
  const creador = fila.label.startsWith('@');
  const datos = partes(fila.value);
  // La primera parte suele ser la marca: va como texto, no como etiqueta.
  const marca = datos.length > 1 && !/\d/.test(datos[0]) ? datos.shift() : null;
  const contenido = (
    <>
      <div className="relative h-14 w-14 flex-none">
      <div className={`h-full w-full overflow-hidden border border-gray-100 bg-white ${creador ? 'rounded-full' : 'rounded-xl'}`}>
        {fila.imagen && !sinFoto ? (
          <img
            src={fila.imagen}
            alt=""
            loading="lazy"
            referrerPolicy="no-referrer"
            onError={() => setSinFoto(true)}
            className={`h-full w-full ${creador ? 'object-cover' : 'object-contain p-1'}`}
          />
        ) : (
          <div className="flex h-full w-full items-center justify-center text-gray-300">
            {creador ? <UserRound size={22} /> : <Package size={22} />}
          </div>
        )}
      </div>
        <span className={`absolute bg-primary px-1.5 text-[10px] font-black leading-4 text-white ${creador ? '-left-1 -top-1 rounded-full' : 'left-0 top-0 rounded-br-lg rounded-tl-xl'}`}>{puesto}</span>
      </div>
      <div className="min-w-0 flex-1">
        <p className="line-clamp-2 text-[12.5px] font-bold leading-snug text-primary">{fila.label}</p>
        {marca && <p className="mt-0.5 truncate text-[11px] font-semibold text-muted-foreground">{marca}</p>}
        {datos.length > 0 && (
          <div className="mt-1 flex flex-wrap gap-1">
            {datos.map((d) => (
              <Dato key={d} texto={d} />
            ))}
          </div>
        )}
      </div>
      {fila.url && <ExternalLink size={13} className="mt-0.5 flex-none text-gray-300 group-hover:text-accent" />}
    </>
  );
  const clase = 'group flex gap-2.5 rounded-2xl border border-gray-100 bg-white p-2 text-left no-underline transition-colors';
  return fila.url ? (
    <a href={fila.url} target="_blank" rel="noopener noreferrer" className={`${clase} hover:border-orange-200`}>
      {contenido}
    </a>
  ) : (
    <div className={clase}>{contenido}</div>
  );
}

/** Una empresa (comercio exterior): quién exporta o quién compra. Más compacta que un producto. */
function Empresa({ fila, puesto }: { fila: ResearchRow; puesto: number }) {
  const datos = partes(fila.value);
  const detalle = datos.length > 1 && !/\d/.test(datos[0]) ? datos.shift() : null;
  const compra = fila.tipo === 'comprador' || fila.tipo === 'importador';
  const Icono = compra ? Store : Factory;
  return (
    <div className="flex items-center gap-2.5 rounded-2xl border border-gray-100 bg-white px-2.5 py-2">
      <span className={`relative flex h-9 w-9 flex-none items-center justify-center rounded-xl ${compra ? 'bg-green-50 text-green-700' : 'bg-[#eaf1ff] text-[#1d4ed8]'}`}>
        <Icono size={16} />
        <span className="absolute -left-1 -top-1 rounded-full bg-primary px-1 text-[9px] font-black leading-[14px] text-white">{puesto}</span>
      </span>
      <div className="min-w-0 flex-1">
        <p className="line-clamp-2 text-[12.5px] font-bold leading-snug text-primary">{fila.label}</p>
        {detalle && <p className="line-clamp-2 text-[11px] font-semibold leading-snug text-muted-foreground">{detalle}</p>}
      </div>
      {datos.length > 0 && (
        <div className="flex flex-none flex-col items-end gap-0.5">
          {datos.map((d) => (
            <Dato key={d} texto={d} />
          ))}
        </div>
      )}
    </div>
  );
}

function Seccion({ titulo, children }: { titulo: string; children: ReactNode }) {
  return (
    <div className="space-y-1.5 pt-1">
      <p className="px-0.5 text-[10.5px] font-black uppercase tracking-wide text-muted-foreground">{titulo}</p>
      {children}
    </div>
  );
}

export default function ResultadoInvestigacion({
  es,
  resultado,
  consulta,
  cuota,
  onBuscar,
  onNueva,
}: {
  es: boolean;
  resultado: ResearchOk;
  consulta: string;
  /** "Te quedan 2 consultas gratis hoy", ya armado. */
  cuota: string;
  /** La misma búsqueda en otra fuente. */
  onBuscar: (fuente: ResearchSource, consulta: string) => void;
  /** Otra búsqueda, en la fuente que se elija. */
  onNueva: (fuente: ResearchSource) => void;
}) {
  const [todos, setTodos] = useState(false);
  const estilo = ESTILO[resultado.source];
  const Icono = estilo.icono;
  const resumen = resultado.rows.filter((r) => r.tipo === 'resumen');
  const productos = resultado.rows.filter((r) => !r.tipo);
  const exportadores = resultado.rows.filter((r) => r.tipo === 'exportador');
  const compradores = resultado.rows.filter((r) => r.tipo === 'comprador');
  const importadores = resultado.rows.filter((r) => r.tipo === 'importador');
  const proveedores = resultado.rows.filter((r) => r.tipo === 'proveedor');
  const corte = <T,>(lista: T[]) => (todos ? lista : lista.slice(0, VISIBLES));
  const visibles = corte(productos);
  const hayMas = [productos, exportadores, compradores, importadores, proveedores].some((l) => l.length > VISIBLES);
  const empresas = exportadores.length + compradores.length + importadores.length + proveedores.length;
  const cuenta = productos.length || empresas;

  return (
    <div className="w-full overflow-hidden rounded-2xl border border-gray-100 bg-gray-50/70 app-shadow">
      {/* Encabezado: de dónde y qué se buscó */}
      <div className="flex items-center gap-2.5 border-b border-gray-100 bg-white px-3 py-2.5">
        <span className={`flex h-8 w-8 flex-none items-center justify-center rounded-xl ${estilo.fondo} ${estilo.color}`}>
          <Icono size={16} />
        </span>
        <div className="min-w-0">
          <p className={`text-[11px] font-black uppercase tracking-wide ${estilo.color}`}>{SOURCE_LABEL[resultado.source]}</p>
          <p className="truncate text-sm font-bold text-primary">«{consulta}»</p>
        </div>
        {cuenta > 0 && (
          <span className="ml-auto flex-none rounded-full bg-gray-100 px-2 py-0.5 text-[11px] font-bold text-gray-600">
            {productos.length
              ? `${cuenta} ${es ? (cuenta === 1 ? 'resultado' : 'resultados') : cuenta === 1 ? 'result' : 'results'}`
              : `${cuenta} ${es ? (cuenta === 1 ? 'empresa' : 'empresas') : cuenta === 1 ? 'company' : 'companies'}`}
          </span>
        )}
      </div>

      <div className="space-y-2 p-2.5">
        {resultado.summary && <p className="px-0.5 text-[12px] leading-relaxed text-muted-foreground">{resultado.summary}</p>}

        {resumen.length > 0 && (
          <div className={`grid gap-1.5 ${resumen.length >= 3 ? 'grid-cols-3' : 'grid-cols-2'}`}>
            {resumen.map((r) => (
              <div key={r.label} className="rounded-xl border border-gray-100 bg-white px-2 py-1.5">
                <p className="text-[9px] font-bold uppercase tracking-wide text-muted-foreground">{r.label}</p>
                <p className={`mt-0.5 text-[12px] font-black leading-snug text-primary ${/^US\$/.test(r.value) ? 'whitespace-nowrap' : ''}`}>{r.value}</p>
              </div>
            ))}
          </div>
        )}

        {visibles.length > 0 && empresas > 0 && <p className="px-0.5 pt-1 text-[10.5px] font-black uppercase tracking-wide text-muted-foreground">{es ? 'Productos' : 'Products'}</p>}
        {visibles.map((r, i) => (
          <Producto key={`${r.label}-${i}`} fila={r} puesto={i + 1} />
        ))}

        {exportadores.length > 0 && (
          <Seccion titulo={es ? 'Quién exporta' : 'Who exports'}>
            {corte(exportadores).map((r, i) => (
              <Empresa key={`e-${r.label}-${i}`} fila={r} puesto={i + 1} />
            ))}
          </Seccion>
        )}
        {compradores.length > 0 && (
          <Seccion titulo={es ? 'Quién compra en EE. UU.' : 'Who buys in the US'}>
            {corte(compradores).map((r, i) => (
              <Empresa key={`c-${r.label}-${i}`} fila={r} puesto={i + 1} />
            ))}
          </Seccion>
        )}

        {importadores.length > 0 && (
          <Seccion titulo={es ? 'Quién lo importa' : 'Who imports it'}>
            {corte(importadores).map((r, i) => (
              <Empresa key={`i-${r.label}-${i}`} fila={r} puesto={i + 1} />
            ))}
          </Seccion>
        )}
        {proveedores.length > 0 && (
          <Seccion titulo={es ? 'Quién se lo vende (proveedores)' : 'Who sells it to them (suppliers)'}>
            {corte(proveedores).map((r, i) => (
              <Empresa key={`p-${r.label}-${i}`} fila={r} puesto={i + 1} />
            ))}
          </Seccion>
        )}

        {hayMas && (
          <button
            type="button"
            onClick={() => setTodos((v) => !v)}
            className="tap-scale-sm w-full cursor-pointer rounded-xl border border-gray-200 bg-white py-2 text-xs font-bold text-primary hover:bg-gray-50"
          >
            {todos ? (es ? 'Ver menos' : 'Show less') : es ? 'Ver todo' : 'Show all'}
          </button>
        )}
      </div>

      {/* Cambiar de fuente sin volver a escribir */}
      <div className="border-t border-gray-100 bg-white px-3 py-2.5">
        <p className="mb-1.5 text-[11px] font-semibold text-muted-foreground">
          {es ? `Buscar «${consulta}» también en:` : `Also search «${consulta}» in:`}
        </p>
        <div className="flex flex-wrap gap-1.5">
          {FUENTES.filter((f) => f !== resultado.source).map((f) => {
            const E = ESTILO[f];
            const I = E.icono;
            return (
              <button
                key={f}
                type="button"
                onClick={() => onBuscar(f, consulta)}
                className={`tap-scale-sm inline-flex cursor-pointer items-center gap-1.5 rounded-full border-0 px-3 py-1.5 text-xs font-bold ${E.fondo} ${E.color} hover:opacity-80`}
              >
                <I size={13} />
                {SOURCE_LABEL[f]}
              </button>
            );
          })}
          <button
            type="button"
            onClick={() => onNueva(resultado.source)}
            className="tap-scale-sm inline-flex cursor-pointer items-center gap-1.5 rounded-full border border-gray-200 bg-white px-3 py-1.5 text-xs font-bold text-primary hover:bg-gray-50"
          >
            <Search size={13} />
            {es ? 'Otra búsqueda' : 'New search'}
          </button>
        </div>
        {cuota && (
          <p className="mt-2 flex items-center gap-1 text-[10px] font-semibold text-muted-foreground">
            <RefreshCw size={10} />
            {cuota}
          </p>
        )}
      </div>
    </div>
  );
}

/** El selector de fuente mientras se escribe qué buscar: cambiarla es un toque. */
export function SelectorFuente({ es, actual, onCambiar, onCancelar }: { es: boolean; actual: ResearchSource; onCambiar: (f: ResearchSource) => void; onCancelar: () => void }) {
  return (
    <div className="flex flex-shrink-0 flex-wrap items-center gap-1.5 border-t border-gray-100 bg-white px-3 py-2">
      <span className="flex-none text-[11px] font-semibold text-muted-foreground">{es ? 'Buscar en:' : 'Search in:'}</span>
      {FUENTES.map((f) => {
        const E = ESTILO[f];
        const I = E.icono;
        const activo = f === actual;
        return (
          <button
            key={f}
            type="button"
            onClick={() => onCambiar(f)}
            aria-pressed={activo}
            className={`tap-scale-sm inline-flex flex-none cursor-pointer items-center gap-1 rounded-full px-2.5 py-1 text-[11px] font-bold transition-colors ${
              activo ? 'border-0 bg-primary text-white' : `border border-gray-200 bg-white ${E.color} hover:bg-gray-50`
            }`}
          >
            <I size={12} />
            {SOURCE_LABEL[f]}
          </button>
        );
      })}
      <button type="button" onClick={onCancelar} className="tap-scale-sm ml-auto flex-none cursor-pointer border-0 bg-transparent text-[11px] font-semibold text-muted-foreground hover:text-primary">
        {es ? 'Cancelar' : 'Cancel'}
      </button>
    </div>
  );
}
