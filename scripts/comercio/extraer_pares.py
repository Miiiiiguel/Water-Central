"""Guarda en descargas/pares.jsonl quién le vende a quién: una consulta
"comprador × vendedor × partida" (exportaciones: comprador en el destino ×
exportador; importaciones: importador × proveedor extranjero) se reparte
entre los grupos de producto pedidos según la partida de cada fila.

Uso: python3 scripts/comercio/extraer_pares.py PAIS expo|impo GRUPO[,GRUPO...] ARCHIVO [ARCHIVO...]
"""
import json
import sys
from pathlib import Path

AQUI = Path(__file__).resolve().parent
sys.path.insert(0, str(AQUI))
SALIDA = AQUI / 'descargas' / 'pares.jsonl'
MAX_PARES = 400


def prefijos(lado: str) -> dict[str, list[str]]:
    if lado == 'expo':
        from armar_exportaciones import GRUPOS
        return {g: p for g, (_, p, _s) in GRUPOS.items()}
    from armar_importaciones import PRODUCTOS
    return {g: [x.split(' ')[0] for x in p] for g, (_, p, _s) in PRODUCTOS.items()}


def main() -> None:
    pais, lado, grupos = sys.argv[1], sys.argv[2], sys.argv[3].split(',')
    todos = prefijos(lado)
    # La partida más larga que coincida decide el grupo (8471 es electrónica, no maquinaria).
    tabla = sorted(((pre, g) for g in grupos for pre in todos[g]), key=lambda x: -len(x[0]))
    pares: dict[str, dict[tuple[str, str], float]] = {g: {} for g in grupos}
    filas = 0
    for archivo in sys.argv[4:]:
        for f in json.loads(Path(archivo).read_text(encoding='utf-8'))['data']['pivotData']['pivotResults']:
            v = list(f.values())
            comprador, vendedor = str(v[1]).strip(), str(v[3]).strip()
            # Sin la partida como 3.ª dimensión, la consulta es de un solo grupo.
            partida = str(v[4]) if len(grupos) > 1 else todos[grupos[0]][0]
            total = f.get('GrandTotal')
            if total is None:
                total = sum(x for k, x in f.items() if k.startswith('P_') and isinstance(x, (int, float)))
            g = next((g for pre, g in tabla if partida.startswith(pre)), None)
            if not g or not comprador or not vendedor:
                continue
            filas += 1
            clave = (comprador, vendedor)
            pares[g][clave] = pares[g].get(clave, 0) + float(total or 0)
    viejas = [l for l in SALIDA.read_text(encoding='utf-8').splitlines() if l.strip()] if SALIDA.exists() else []
    viejas = [l for l in viejas if not (lambda d: d['pais'] == pais and d['lado'] == lado and d['id'] in grupos)(json.loads(l))]
    nuevas = []
    for g in grupos:
        orden = sorted(pares[g].items(), key=lambda x: -x[1])[:MAX_PARES]
        if orden:
            nuevas.append(json.dumps({'pais': pais, 'lado': lado, 'id': g, 'pares': [[c, s, round(x)] for (c, s), x in orden]}, ensure_ascii=False))
    SALIDA.write_text('\n'.join(viejas + nuevas) + '\n', encoding='utf-8')
    print(pais, lado, filas, 'filas;', ', '.join(f'{g}:{len(pares[g])}' for g in grupos))


if __name__ == '__main__':
    main()
