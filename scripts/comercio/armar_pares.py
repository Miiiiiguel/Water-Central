"""Arma server/comercio/datos-comercio/pares-<ISO>.json: quién le vende a
quién, por grupo de producto. En exportaciones, el comprador en el destino y
el exportador; en importaciones, el importador y su proveedor extranjero.
Sólo los países cuya aduana publica los dos nombres (Colombia, México, Perú,
Ecuador).

Sale de descargas/pares.jsonl, que llena extraer_pares.py.

Uso: python3 scripts/comercio/armar_pares.py
"""
import json
import re
import sys
from pathlib import Path

AQUI = Path(__file__).resolve().parent
sys.path.insert(0, str(AQUI))
from armar_exportaciones import EXPORTADORES, GRUPOS, NO_EMPRESA, PERSONAS_EXPO, es_persona  # noqa: E402
from armar_importaciones import CARGA, EXCLUIR, IMPORTADORES, PERSONAS, PRODUCTOS, limpiar  # noqa: E402

ENTRADA = AQUI / 'descargas' / 'pares.jsonl'
DATOS = AQUI.parents[1] / 'server' / 'comercio' / 'datos-comercio'
PAISES = {'CO': 'Colombia', 'MX': 'México', 'PE': 'Perú', 'EC': 'Ecuador'}
VENTANA_IMPO = {'CO': ('2025-10-01', '2026-09-30', 'FOB')}
MINIMO = 20_000
# Registros sin razón social ("RFC-RAZON SOCIAL NO DETERMINADA", "ACCOUNT 1937...").
SIN_NOMBRE = re.compile(r'RAZON SOCIAL NO DETERMINADA|^ACCOUNT \d|FOR THE ACCOUNT OF$')
# Identificación fiscal pegada al final ("CAFE Y CIA S A 891410182", "... CNPJ BR0106...").
ID_FISCAL = re.compile(r'\s+(?:NIT |CNPJ |ID NO |OEA )?[A-Z]{0,2}\d{6,}$')
POR_PRODUCTO = 200


def nombre(crudo: str, iso: str) -> str | None:
    n = ID_FISCAL.sub('', str(crudo).strip())
    if SIN_NOMBRE.search(n):
        return None
    if (not n or NO_EMPRESA.match(n) or EXCLUIR.match(n) or CARGA.search(n) or n in PERSONAS
            or n.upper() in PERSONAS_EXPO or es_persona(n)):
        return None
    return limpiar(n, iso)


def main() -> None:
    lineas = [json.loads(l) for l in ENTRADA.read_text(encoding='utf-8').splitlines() if l.strip()]
    for iso, pais in PAISES.items():
        salida = {'pais': pais, 'iso': iso}
        for lado in ('expo', 'impo'):
            propias = [d for d in lineas if d['pais'] == iso and d['lado'] == lado]
            if not propias:
                continue
            if lado == 'expo':
                _, desde, hasta, metrica, montos = EXPORTADORES[iso]
                catalogo = {g: (n, s) for g, (n, _p, s) in GRUPOS.items()}
            else:
                desde, hasta, metrica = VENTANA_IMPO.get(iso) or IMPORTADORES[iso][1:4]
                montos = iso != 'EC'
                catalogo = {g: (n, s) for g, (n, _p, s) in PRODUCTOS.items()}
            productos = {}
            for d in propias:
                suma: dict[tuple[str, str], float] = {}
                for comprador, vendedor, v in d['pares']:
                    c, s = nombre(comprador, iso), nombre(vendedor, iso)
                    if c and s and c != s:
                        suma[(c, s)] = suma.get((c, s), 0) + v
                pares = [[c, s, round(v)] for (c, s), v in sorted(suma.items(), key=lambda x: -x[1]) if v >= MINIMO][:POR_PRODUCTO]
                if pares:
                    n, sinonimos = catalogo[d['id']]
                    productos[d['id']] = {'nombre': n, 'sinonimos': sinonimos.split(), 'pares': pares}
            salida[lado] = {'desde': desde, 'hasta': hasta, 'metrica': metrica, 'montos': montos, 'productos': productos}
        archivo = DATOS / f'pares-{iso}.json'
        archivo.write_text(json.dumps(salida, ensure_ascii=False, separators=(',', ':')), encoding='utf-8')
        print(archivo.name, {l: sum(len(p['pares']) for p in salida[l]['productos'].values()) for l in ('expo', 'impo') if l in salida})


if __name__ == '__main__':
    main()
