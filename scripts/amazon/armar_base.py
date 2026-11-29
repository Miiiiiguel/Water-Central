# Arma la base de productos de Amazon EE. UU. que usa Marco Polo
# (server/amazon/base-amazon.ndjson.gz): los más vendidos de las
# categorías que le sirven a un exportador latinoamericano, con precio,
# ranking, ventas del mes, calificación, reseñas y competencia.
#
# Sale de la API de datos de Amazon que tiene contratada Easycomex. La
# llave se lee de KEEPA_API_KEY y no se guarda en ningún lado. El plan de
# hoy da 1 token por minuto: buscar los más vendidos de una categoría
# cuesta ~11 tokens y cada producto 2 (con calificación y reseñas), así
# que la base completa tarda alrededor de un día. Se puede cortar y
# volver a correr: sigue donde iba (estado en <trabajo>/estado.json).
#
#   KEEPA_API_KEY=... python3 -I scripts/amazon/armar_base.py <trabajo> server/amazon [por_categoria]
import sys, os, json, gzip, time, urllib.request, urllib.parse

TRABAJO, SALIDA = sys.argv[1], sys.argv[2]
POR_CATEGORIA = int(sys.argv[3]) if len(sys.argv) > 3 else 30
KEY = os.environ.get('KEEPA_API_KEY', '').strip()
if not KEY: sys.exit('Falta KEEPA_API_KEY')
os.makedirs(TRABAJO, exist_ok=True)

# id propio, nombre en español, nombre en inglés, nodo de Amazon EE. UU.
CATEGORIAS = [
    ('cafe', 'Café', 'Coffee', 16318031),
    ('chocolate', 'Chocolates y dulces', 'Chocolate candy', 23759922011),
    ('snacks', 'Snacks', 'Snack foods', 16322721),
    ('salsas', 'Salsas y condimentos', 'Sauces', 6502775011),
    ('suplementos', 'Vitaminas y suplementos', 'Vitamins & supplements', 23675621011),
    ('piel', 'Cuidado de la piel', 'Skin care', 11060451),
    ('cabello', 'Cuidado del cabello', 'Hair care', 11057241),
    ('ropa-mujer', 'Ropa de mujer', "Women's clothing", 1040660),
    ('ropa-hombre', 'Ropa de hombre', "Men's clothing", 1040658),
    ('deportiva', 'Ropa deportiva', 'Activewear', 24436413011),
    ('calzado', 'Calzado de mujer', "Women's shoes", 679337011),
    ('bolsos', 'Bolsos y billeteras', 'Handbags & wallets', 15743631),
    ('joyeria', 'Joyería', 'Jewelry', 7192394011),
    ('decoracion', 'Decoración del hogar', 'Home décor', 1063278),
    ('cocina', 'Cocina y comedor', 'Kitchen & dining', 284507),
    ('mascotas', 'Mascotas', 'Pet supplies', 2619533011),
    ('bebe', 'Bebé', 'Baby', 165796011),
    ('juguetes', 'Juguetes', 'Toys & games', 165793011),
    ('plantas', 'Flores y plantas', 'Flowers & plants', 3745171),
    ('bebidas', 'Bebidas', 'Beverages', 16310231),
]

ESTADO = os.path.join(TRABAJO, 'estado.json')
estado = json.load(open(ESTADO)) if os.path.exists(ESTADO) else {'asins': {}, 'productos': {}}
def guardar():
    tmp = ESTADO + '.tmp'
    json.dump(estado, open(tmp, 'w'))
    os.replace(tmp, ESTADO)

ultimo = {'tokensLeft': 60, 'refillIn': 0}
def pedir(ruta, costo, **p):
    # Espera a tener los tokens: pedir sin tokens da error y no adelanta nada.
    while ultimo['tokensLeft'] < costo:
        espera = max(5, (ultimo.get('refillIn') or 60000) / 1000 + 1)
        time.sleep(espera)
        r = llamar('token')
        ultimo.update({k: r.get(k) for k in ('tokensLeft', 'refillIn')})
    r = llamar(ruta, **p)
    ultimo.update({k: r.get(k) for k in ('tokensLeft', 'refillIn')})
    if r.get('error'): raise RuntimeError(str(r['error'])[:200])
    return r

def llamar(ruta, **p):
    p['key'] = KEY
    for intento in range(5):
        try:
            req = urllib.request.Request(f'https://api.keepa.com/{ruta}?' + urllib.parse.urlencode(p), headers={'Accept-Encoding': 'gzip'})
            with urllib.request.urlopen(req, timeout=90) as res:
                b = res.read()
                if res.headers.get('Content-Encoding') == 'gzip': b = gzip.decompress(b)
                return json.loads(b)
        except urllib.error.HTTPError as e:
            cuerpo = e.read()
            try:
                if e.headers.get('Content-Encoding') == 'gzip': cuerpo = gzip.decompress(cuerpo)
                r = json.loads(cuerpo)
            except Exception:
                r = {}
            if e.code == 429:  # sin tokens: esperar la recarga
                ultimo.update({k: r.get(k, ultimo.get(k)) for k in ('tokensLeft', 'refillIn')})
                time.sleep(max(60, (r.get('refillIn') or 60000) / 1000 + 1)); continue
            raise RuntimeError(f'HTTP {e.code}')
        except Exception as e:
            print('  reintento:', type(e).__name__, flush=True); time.sleep(20 * (intento + 1))
    raise RuntimeError('sin respuesta')

# Keepa guarda el tiempo en minutos desde 2011-01-01.
def fecha(minutos):
    if not minutos or minutos <= 0: return None
    return time.strftime('%Y-%m-%d', time.gmtime((minutos + 21564000) * 60))

def valor(x, div=1):
    return None if x is None or x < 0 else (round(x / div, 2) if div != 1 else x)

def normalizar(p, cat):
    s = p.get('stats') or {}
    cur = s.get('current') or []
    avg = s.get('avg90') or []
    c = lambda arr, i: arr[i] if len(arr) > i else -1
    # Precio: el de la caja de compra si hay; si no, el nuevo más barato o el de Amazon.
    precio = next((v for v in (s.get('buyBoxPrice'), c(cur, 1), c(cur, 0)) if v is not None and v > 0), None)
    img = next((i.get('m') or i.get('l') for i in (p.get('images') or []) if i), None)
    return {
        'asin': p['asin'],
        'cat': cat,
        'titulo': (p.get('title') or '').strip()[:300],
        'marca': (p.get('brand') or p.get('manufacturer') or '').strip()[:80] or None,
        'precio': valor(precio, 100),
        'precio90': valor(c(avg, 1) if c(avg, 1) > 0 else c(avg, 0), 100),
        'rank': valor(c(cur, 3)),
        'rank90': valor(c(avg, 3)),
        'ventasMes': p.get('monthlySold') if (p.get('monthlySold') or 0) > 0 else None,
        'calificacion': valor(c(cur, 16), 10),
        'resenas': valor(c(cur, 17)),
        'vendedores': valor(s.get('totalOfferCount')),
        'vendedoresFba': valor(s.get('offerCountFBA')),
        'desde': fecha(p.get('listedSince')),
        'comisionPct': p.get('referralFeePercentage') if (p.get('referralFeePercentage') or 0) > 0 else None,
        'feeFba': valor(((p.get('fbaFees') or {}).get('pickAndPackFee')), 100),
        'pesoG': valor(p.get('packageWeight')),
        'imagen': f'https://m.media-amazon.com/images/I/{img}' if img else None,
        'actualizado': time.strftime('%Y-%m-%d', time.gmtime()),
    }

def escribir():
    # La salida: una fila por producto, en el orden de las categorías y del ranking.
    filas = [estado['productos'][a] for cid, *_ in CATEGORIAS for a in estado['asins'].get(cid, []) if a in estado['productos']]
    os.makedirs(SALIDA, exist_ok=True)
    with gzip.open(os.path.join(SALIDA, 'base-amazon.ndjson.gz'), 'wt', encoding='utf-8') as f:
        for x in filas: f.write(json.dumps(x, ensure_ascii=False, separators=(',', ':')) + '\n')
    meta = {
        'mercado': 'Amazon EE. UU. (amazon.com)',
        'categorias': [{'id': c, 'nombre': n, 'nombreEn': e, 'nodo': nd, 'productos': sum(1 for a in estado['asins'].get(c, []) if a in estado['productos'])} for c, n, e, nd in CATEGORIAS],
        'productos': len(filas),
        'actualizado': time.strftime('%Y-%m-%d', time.gmtime()),
        'nota': 'Los más vendidos de cada categoría. "ventasMes" es lo que Amazon muestra como compras del último mes; precio, ranking y calificación son los del día en que se armó.',
    }
    json.dump(meta, open(os.path.join(SALIDA, 'base-amazon.meta.json'), 'w'), ensure_ascii=False, indent=1)
    print('listo:', len(filas), 'productos', flush=True)

for cid, nombre, _en, nodo in CATEGORIAS:
    if cid not in estado['asins']:
        sel = {'categories_include': [nodo], 'current_SALES_gte': 1, 'sort': [['current_SALES', 'asc']], 'perPage': max(50, POR_CATEGORIA), 'page': 0}
        r = pedir('query', 11, domain=1, selection=json.dumps(sel))
        estado['asins'][cid] = (r.get('asinList') or [])[:POR_CATEGORIA]
        guardar()
        print(f'{nombre}: {len(estado["asins"][cid])} más vendidos (quedan {ultimo["tokensLeft"]} tokens)', flush=True)
    faltan = [a for a in estado['asins'][cid] if a not in estado['productos']]
    # De a 5 por pedido: si se corta, se pierde poco.
    for i in range(0, len(faltan), 5):
        lote = faltan[i:i + 5]
        r = pedir('product', 2 * len(lote), domain=1, asin=','.join(lote), stats=90, history=0, rating=1)
        for p in r.get('products') or []:
            estado['productos'][p['asin']] = normalizar(p, cid)
        guardar()
    print(f'  {nombre}: {sum(1 for a in estado["asins"][cid] if a in estado["productos"])} productos', flush=True)
    # Lo avanzado queda escrito después de cada categoría: si se corta, ya sirve.
    escribir()

escribir()
