"""Arma server/comercio/datos-comercio/<ISO>.json desde lo que se bajó de la fuente
de comercio exterior (un <ISO>.raw.json por país, ver la nota de abajo).

Cada país: las exportaciones a EE. UU. de los últimos 12 meses con datos,
las partidas que más pesan, los exportadores y, donde la aduana lo
publica, los compradores en EE. UU.

Las descripciones de la aduana vienen en mayúsculas, sin tildes y
abreviadas ("LAS DMS- BANANAS"); acá se limpian y, cuando dicen poco
("LOS DEMÁS"), se completan con el nombre de la partida (4 dígitos) del
arancel en español que ya está en server/aranceles/. Ese nombre va además
como quinto campo de cada partida, para que el buscador encuentre
"café" aunque la línea diga "Sin tostar, sin descafeinar".

Uso: python3 scripts/comercio/armar_datos.py scripts/comercio/descargas

En descargas/: un <ISO>.raw.json por país (partidas, exportadores y
compradores del país) y fase2.jsonl (por grupo de producto: los prefijos
HS, sus exportadores y compradores).
"""
import gzip
import json
import re
import sys
from pathlib import Path

RAIZ = Path(__file__).resolve().parents[2]
SALIDA = RAIZ / 'server' / 'comercio' / 'datos-comercio'
ARANCELES = RAIZ / 'server' / 'aranceles'

# Qué arancel en español sirve para los nombres de partida de cada país.
# Las partidas (4 dígitos) son las mismas en todos los países: se toman del
# arancel colombiano, que está en español y bien escrito (el del Mercosur
# está en portugués y el mexicano trae textos cortados a 4 dígitos).
ARANCEL_PARTIDAS = 'CO'

# Lo que no es un producto que un exportador pueda vender: sellos, billetes, monedas, códigos especiales.
EXCLUIR_PARTIDA = re.compile(r'^(00|4907|7118)')
EXCLUIR_EMPRESA = re.compile(r'^(DESCONOCIDO|A LA ORDEN|BANCO CENTRAL|EMBAJADA|OTROS |Y CLIENTES VARIOS|CLIENTES VARIOS|APM TERMINALS|FIDEICOMISO|CAJA DE JUBILACIONES)', re.I)

TILDES = {
    'cafe': 'café', 'petroleo': 'petróleo', 'catodos': 'cátodos', 'arandanos': 'arándanos', 'pinas': 'piñas',
    'esparragos': 'espárragos', 'neumaticos': 'neumáticos', 'algodon': 'algodón', 'electricos': 'eléctricos',
    'tension': 'tensión', 'azucares': 'azúcares', 'azucar': 'azúcar', 'cana': 'caña', 'ninos': 'niños', 'ninas': 'niñas',
    'platanos': 'plátanos', 'maquinas': 'máquinas', 'vehiculos': 'vehículos', 'telefonos': 'teléfonos',
    'moviles': 'móviles', 'genero': 'género', 'fecula': 'fécula', 'estano': 'estaño', 'articulos': 'artículos',
    'protesis': 'prótesis', 'electrodiagnostico': 'electrodiagnóstico', 'sinteticas': 'sintéticas',
    'artifciales': 'artificiales', 'citrico': 'cítrico', 'polimeros': 'polímeros', 'metilico': 'metílico',
    'aluminocalcicos': 'aluminocálcicos', 'plastico': 'plástico', 'vacio': 'vacío', 'automoviles': 'automóviles',
    'accion': 'acción', 'mercancias': 'mercancías', 'disenadas': 'diseñadas', 'seccion': 'sección',
    'liquida': 'líquida', 'destilacion': 'destilación', 'fermentacion': 'fermentación', 'cardiacos': 'cardíacos',
    'demas': 'demás', 'dms': 'demás', 'dmas': 'demás', 'decapodos': 'decápodos', 'higados': 'hígados',
    'atlantico': 'Atlántico', 'pacifico': 'Pacífico', 'fria': 'fría', 'yautia': 'yautía', 'pinus': 'Pinus',
    'raices': 'raíces', 'cateteres': 'catéteres', 'canulas': 'cánulas', 'mecanoterapia': 'mecanoterapia',
    'ozonoterapia': 'ozonoterapia', 'reanimacion': 'reanimación', 'recepcion': 'recepción', 'conversion': 'conversión',
    'transmision': 'transmisión', 'regeneracion': 'regeneración', 'imagen': 'imagen', 'logicos': 'lógicos',
    'quinua': 'quinua', 'unicamente': 'únicamente', 'aviacion': 'aviación', 'aeronautica': 'aeronáutica',
    'carroceria': 'carrocería', 'cirugia': 'cirugía', 'portatiles': 'portátiles', 'graficos': 'gráficos',
    'electronicos': 'electrónicos', 'fabricacion': 'fabricación', 'adicion': 'adición', 'unidades': 'unidades',
    'fosfatadas': 'fosfatadas', 'minerales': 'minerales', 'calcio': 'calcio', 'litio': 'litio', 'potasio': 'potasio',
    'oleaginosos': 'oleaginosos', 'jamon': 'jamón', 'limon': 'limón', 'margarina': 'margarina', 'ron': 'ron',
    'electroconductores': 'electroconductores', 'oro': 'oro', 'monetario': 'monetario', 'filetes': 'filetes',
    'organicos': 'orgánicos', 'quimicos': 'químicos', 'farmaceuticos': 'farmacéuticos', 'medicos': 'médicos',
    'quirurgicos': 'quirúrgicos', 'odontologia': 'odontología', 'veterinaria': 'veterinaria', 'tocador': 'tocador',
    'galapagos': 'Galápagos', 'tecnico': 'técnico',
}
SIGLAS = {'kva', 'kv', 'kn', 'v', 'mm', 'kg', 'l', 'spp', 'ii'}


def limpiar(texto: str) -> str:
    t = texto.replace('\r', ' ').strip()
    t = re.sub(r'\(\.\.\)', ' ', t)
    t = re.sub(r'\bD\b', 'DE', t)
    t = re.sub(r'\s*-\s+', ', ', t)          # "LAS DMS- BANANAS" -> "LAS DMS, BANANAS"
    t = re.sub(r'\.\s+(?=[A-ZÁÉÍÓÚÑ])', ', ', t)
    t = re.sub(r'[.:;,\s]+$', '', t)
    t = re.sub(r'\s+', ' ', t).strip(' ,')
    palabras = []
    for w in t.split(' '):
        base = w.lower()
        m = re.match(r'^([(\"]*)([a-záéíóúñü]+)(.*)$', base)
        if m and m.group(2) in TILDES:
            base = m.group(1) + TILDES[m.group(2)] + m.group(3)
        elif m and m.group(2) in SIGLAS:
            base = m.group(1) + m.group(2).upper() + m.group(3)
        palabras.append(base)
    t = ' '.join(palabras)
    t = re.sub(r'^(los|las) demás, ', '', t)  # "las demás, bananas frescas" -> "bananas frescas"
    return t[:1].upper() + t[1:]


def partidas_arancel(id_: str) -> dict:
    """Código de 4 dígitos -> nombre de la partida, del arancel en español."""
    archivo = ARANCELES / f'arancel-{id_}.ndjson.gz'
    nombres = {}
    if not archivo.exists():
        return nombres
    with gzip.open(archivo, 'rt', encoding='utf-8') as f:
        for linea in f:
            fila = json.loads(linea)
            c = fila.get('c') or ''
            if len(c) == 4 and c not in nombres:
                nombres[c] = re.sub(r'[.:;\s]+$', '', fila['d']).strip()
    return nombres


def corto(nombre: str, maximo: int = 60) -> str:
    """El nombre de la partida, recortado a lo esencial si es largo."""
    n = nombre.split(';')[0].strip()
    if len(n) <= maximo:
        return n.rstrip(',')
    for sep in (' (', ', excepto', ', incluso', ', '):
        i = n.find(sep, 6)
        if 0 < i <= maximo:
            return n[:i].rstrip(',')
    return n[:maximo].rsplit(' ', 1)[0].rstrip(',')


GENERICA = re.compile(r'^(los|las) demás|^otros?$|^en bruto$|^frescos?$|^congelad|^camarones$|^de pino|^con pantalla|^eléctricos|^unidades de proceso|^de empuje|^cortes en juego|^sebo$', re.I)


def describir(d: str, nombre: str | None) -> str:
    """La línea tal cual si dice qué es; si es "Los demás" o muy corta, con el nombre de la partida adelante."""
    resto = re.sub(r'^(los|las) demás,?\s*', '', d, flags=re.I)
    if len(resto) >= 25 and not GENERICA.search(resto):
        return resto[:1].upper() + resto[1:]
    if not nombre:
        return d
    base = corto(nombre)
    if resto.lower().startswith(base.lower()[:12]):
        return resto[:1].upper() + resto[1:]
    return f'{base} — {(resto or d).lower()}' if len(resto or d) < 60 else base


def armar(raw: dict, partidas_es: dict) -> dict:
    partidas = []
    for codigo, desc, fob, docs, *_ in raw['partidas']:
        if EXCLUIR_PARTIDA.match(codigo):
            continue
        nombre = partidas_es.get(codigo[:4])
        partidas.append([codigo, describir(limpiar(desc), nombre), round(fob), docs, nombre or ''])
    empresas = lambda filas: [[n.strip(), round(f), c] for n, f, c in filas if not EXCLUIR_EMPRESA.match(n.strip())]
    salida = {
        'pais': raw['pais'],
        'iso': raw['iso'],
        'destino': 'US',
        'desde': raw['desde'],
        'hasta': raw['hasta'],
        'totalFob': round(raw['totalFob']),
        'declaraciones': raw['declaraciones'],
        'meses': raw['meses'],
        'partidas': partidas,
        'exportadores': empresas(raw['exportadores'])[:12],
        'compradores': empresas(raw.get('compradores', []))[:10],
    }
    for k in ('compradoresSinIdentificarPct', 'exportadoresSinIdentificarPct', 'sinCompradores', 'metrica', 'nota'):
        if k in raw:
            salida[k] = raw[k]
    return salida


def productos_de(carpeta: Path) -> dict:
    """fase2.jsonl: por país, grupos de producto (prefijos HS) con sus exportadores y compradores."""
    archivo = carpeta / 'fase2.jsonl'
    por_pais: dict = {}
    if not archivo.exists():
        return por_pais
    for linea in archivo.read_text(encoding='utf-8').splitlines():
        if not linea.strip():
            continue
        g = json.loads(linea)
        limpiar_lista = lambda filas: sorted(
            [[n.strip(), round(v)] for n, v in filas if not EXCLUIR_EMPRESA.match(n.strip()) and v >= 100_000],
            key=lambda x: -x[1],
        )
        por_pais.setdefault(g['iso'], []).append({
            'id': g['id'],
            'nombre': g['nombre'],
            'prefijos': g['prefijos'],
            'exportadores': limpiar_lista(g['exp'])[:8],
            'compradores': limpiar_lista(g.get('comp', []))[:8],
        })
    return por_pais


def main() -> None:
    carpeta = Path(sys.argv[1])
    grupos = productos_de(carpeta)
    nombres = partidas_arancel(ARANCEL_PARTIDAS)
    for archivo in sorted(carpeta.glob('*.raw.json')):
        raw = json.loads(archivo.read_text(encoding='utf-8'))
        datos = armar(raw, nombres)
        if raw['iso'] in grupos:
            datos['productos'] = grupos[raw['iso']]
        (SALIDA / f"{raw['iso']}.json").write_text(json.dumps(datos, ensure_ascii=False, separators=(',', ':')), encoding='utf-8')
        print(raw['iso'], len(datos['partidas']), 'partidas', len(datos['exportadores']), 'exportadores', len(datos['compradores']), 'compradores')

    # Colombia se armó a mano antes: sólo se le agrega el nombre de la partida a cada línea.
    co = SALIDA / 'CO.json'
    datos = json.loads(co.read_text(encoding='utf-8'))
    datos['partidas'] = [p[:4] + [nombres.get(p[0][:4], '')] for p in datos['partidas']]
    if 'CO' in grupos:
        datos['productos'] = grupos['CO']
    co.write_text(json.dumps(datos, ensure_ascii=False, separators=(',', ':')), encoding='utf-8')
    print('CO', len(datos['partidas']), 'partidas (nombre de partida agregado)')


if __name__ == '__main__':
    main()
