"""Resume una consulta de importaciones "origen × empresa" (todas las filas)
en una línea de descargas/impo-detalle.jsonl: por cada origen principal,
las empresas que más traen de ahí.

Uso: python3 scripts/comercio/extraer_detalle.py PAIS PRODUCTO imp|prov ARCHIVO [ARCHIVO...]
Varios archivos (p. ej. un trimestre cada uno) se suman en una sola línea.
Con exp|comp (destino × exportador o comprador) escribe en expo-detalle.jsonl.
"""
import json
import os
import sys
from pathlib import Path

SALIDA = Path(__file__).resolve().parent / 'descargas' / 'impo-detalle.jsonl'


def main() -> None:
    pais, pid, tipo = sys.argv[1:4]
    salida = SALIDA.with_name('expo-detalle.jsonl') if tipo in ('exp', 'comp') else SALIDA
    filas = []
    for archivo in sys.argv[4:]:
        filas += json.loads(Path(archivo).read_text(encoding='utf-8'))['data']['pivotData']['pivotResults']
    # PREFIJOS=0803,0804: sólo las filas de esas partidas (consulta con la partida como 3.ª dimensión).
    # SIN_EMPRESA=1: consulta "destino × partida" de fuentes estadísticas (sin nombre de empresa).
    sin_empresa = os.environ.get('SIN_EMPRESA') == '1'
    prefijos = [p for p in os.environ.get('PREFIJOS', '').split(',') if p]
    if prefijos:
        i = 2 if sin_empresa else 4
        filas = [f for f in filas if any(str(list(f.values())[i]).startswith(p) for p in prefijos)]
    por_origen: dict[str, dict[str, float]] = {}
    for f in filas:
        valores = list(f.values())
        total = f.get('GrandTotal')
        if total is None:  # con timePeriod llega un valor por período (P_2026_1, ...): se suman
            total = sum(v for k, v in f.items() if k.startswith('P_') and isinstance(v, (int, float)))
        origen, empresa, v = str(valores[1]).strip(), str(valores[3]).strip(), float(total or 0)
        if sin_empresa:
            empresa = 'DESCONOCIDO'
        e = por_origen.setdefault(origen, {})
        e[empresa] = e.get(empresa, 0) + v
    orden = sorted(por_origen, key=lambda o: -sum(por_origen[o].values()))[:8]
    linea = {
        'pais': pais,
        'id': pid,
        'tipo': tipo,
        'totales': {o: round(sum(por_origen[o].values())) for o in orden},
        'porOrigen': {o: [[n, round(v)] for n, v in sorted(por_origen[o].items(), key=lambda x: -x[1])[:14]] for o in orden},
    }
    viejas = [l for l in salida.read_text(encoding='utf-8').splitlines() if l.strip()] if salida.exists() else []
    viejas = [l for l in viejas if not (json.loads(l)['pais'] == pais and json.loads(l)['id'] == pid and json.loads(l)['tipo'] == tipo)]
    salida.write_text('\n'.join(viejas + [json.dumps(linea, ensure_ascii=False)]) + '\n', encoding='utf-8')
    print(pais, pid, tipo, len(filas), 'filas;', ', '.join(f"{o}:{len(por_origen[o])}" for o in orden[:5]))


if __name__ == '__main__':
    main()
