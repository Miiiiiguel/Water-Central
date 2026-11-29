# Arma y hace crecer la base de productos de Amazon EE. UU. que consulta
# Marco Polo (server/amazon/base-amazon/): los más vendidos de las
# categorías que le sirven a un exportador latinoamericano, con precio,
# ranking, compras del mes, calificación, reseñas y competencia.
#
# Sale de la API de datos de Amazon que tiene contratada Easycomex. La
# llave se lee de KEEPA_API_KEY y no se guarda en ningún lado. Cada
# corrida avanza lo que alcancen los tokens y el tiempo (LIMITE_MINUTOS),
# y deja todo escrito: la siguiente sigue donde quedó. La corre sola una
# tarea de GitHub (.github/workflows/base-amazon.yml).
#
# Crece por etapas, de lo más útil a lo menos:
#   1. los 30 más vendidos de cada categoría,
#   2. los 100, 3. los 300,
#   y después actualiza los productos que tengan más de 30 días.
# Con 1 token por minuto (el plan de hoy) son ~650 productos al día; con
# un plan más grande, lo mismo pero más rápido.
#
# Archivos (uno por categoría, para que cada corrida cambie poco):
#   base-amazon/<categoria>.ndjson.gz  los productos, del más vendido al menos
#   base-amazon/asins.json             qué productos le tocan a cada categoría
#   base-amazon/meta.json              resumen para el servidor
#
#   KEEPA_API_KEY=... LIMITE_MINUTOS=330 python3 -I scripts/amazon/armar_base.py server/amazon/base-amazon
import sys, os, json, gzip, time, urllib.request, urllib.parse, urllib.error

DIR = sys.argv[1]
KEY = os.environ.get('KEEPA_API_KEY', '').strip()
LIMITE = time.time() + float(os.environ.get('LIMITE_MINUTOS', '0') or 0) * 60 if os.environ.get('LIMITE_MINUTOS') else None
NIVELES = [30, 100, 300]
VIEJO_DIAS = 30
if not KEY: sys.exit('Falta KEEPA_API_KEY')
os.makedirs(DIR, exist_ok=True)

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
    # Las categorías principales de Amazon, para lo que no cae en las de arriba.
    ('abarrotes', 'Alimentos y abarrotes', 'Grocery & gourmet food', 16310101),
    ('salud', 'Salud y hogar', 'Health & household', 3760901),
    ('belleza', 'Belleza y cuidado personal', 'Beauty & personal care', 3760911),
    ('deportes', 'Deportes y aire libre', 'Sports & outdoors', 3375251),
    ('manualidades', 'Manualidades y costura', 'Arts, crafts & sewing', 2617941011),
    ('hecho-a-mano', 'Hecho a mano', 'Handmade', 11260432011),
    ('jardin', 'Jardín y exteriores', 'Patio, lawn & garden', 2972638011),
    ('herramientas', 'Herramientas y mejoras del hogar', 'Tools & home improvement', 228013),
    ('oficina', 'Oficina y papelería', 'Office products', 1064954),
    ('equipaje', 'Equipaje y viaje', 'Luggage & travel gear', 9479199011),
]

# ---------------------------------------------------------------------
# Lo que ya hay
# ---------------------------------------------------------------------

def ruta(nombre): return os.path.join(DIR, nombre)

asins = json.load(open(ruta('asins.json'))) if os.path.exists(ruta('asins.json')) else {}
productos = {}
for cid, *_ in CATEGORIAS:
    f = ruta(f'{cid}.ndjson.gz')
    if os.path.exists(f):
        for l in gzip.open(f, 'rt', encoding='utf-8'):
            if l.strip():
                p = json.loads(l); productos[p['asin']] = p
cambiadas = set()

def escribir():
    json.dump(asins, open(ruta('asins.json'), 'w'), separators=(',', ':'))
    for cid in cambiadas:
        filas = [productos[a] for a in asins.get(cid, []) if a in productos and productos[a]['cat'] == cid]
        texto = ''.join(json.dumps(x, ensure_ascii=False, separators=(',', ':')) + '\n' for x in filas)
        # mtime=0: el mismo contenido da el mismo archivo, y git no ve cambios donde no los hay.
        with open(ruta(f'{cid}.ndjson.gz'), 'wb') as f:
            f.write(gzip.compress(texto.encode('utf-8'), mtime=0))
    cambiadas.clear()
    por_cat = {cid: sum(1 for a in asins.get(cid, []) if a in productos and productos[a]['cat'] == cid) for cid, *_ in CATEGORIAS}
    meta = {
        'mercado': 'Amazon EE. UU. (amazon.com)',
        'categorias': [{'id': c, 'nombre': n, 'nombreEn': e, 'nodo': nd, 'productos': por_cat[c]} for c, n, e, nd in CATEGORIAS],
        'productos': sum(por_cat.values()),
        'actualizado': time.strftime('%Y-%m-%d', time.gmtime()),
        'nota': 'Los más vendidos de cada categoría. "ventasMes" es lo que Amazon muestra como compras del último mes; precio, ranking y calificación son los del día en que se leyó cada producto ("actualizado").',
    }
    json.dump(meta, open(ruta('meta.json'), 'w'), ensure_ascii=False, indent=1)
    print(f'escrito: {meta["productos"]} productos', flush=True)

# ---------------------------------------------------------------------
# La API, respetando los tokens
# ---------------------------------------------------------------------

class SinTiempo(Exception): pass
ultimo = {'tokensLeft': 0, 'refillIn': 0}

def llamar(ruta_api, **p):
    p['key'] = KEY
    for intento in range(5):
        try:
            req = urllib.request.Request(f'https://api.keepa.com/{ruta_api}?' + urllib.parse.urlencode(p), headers={'Accept-Encoding': 'gzip'})
            with urllib.request.urlopen(req, timeout=90) as res:
                b = res.read()
                if res.headers.get('Content-Encoding') == 'gzip': b = gzip.decompress(b)
                return json.loads(b)
        except urllib.error.HTTPError as e:
            if e.code == 429:  # sin tokens: esperar la recarga
                esperar(70); continue
            raise RuntimeError(f'la API respondió {e.code}')
        except (urllib.error.URLError, TimeoutError, ConnectionError) as e:
            print('  reintento:', type(e).__name__, flush=True); esperar(20 * (intento + 1))
    raise RuntimeError('la API no responde')

def esperar(segundos):
    if LIMITE and time.time() + segundos > LIMITE: raise SinTiempo()
    time.sleep(segundos)

# Los tokens que la base nunca gasta: quedan para las búsquedas en vivo
# de los clientes en el sitio (una cuesta 10). La cuenta junta hasta 60.
RESERVA = int(os.environ.get('RESERVA_TOKENS', '20'))

def pedir(ruta_api, costo, **p):
    # Pedir sin tokens da error y no adelanta nada: se espera la recarga,
    # dejando siempre la reserva para el sitio.
    while ultimo['tokensLeft'] < costo + RESERVA:
        esperar(max(5, (ultimo.get('refillIn') or 60000) / 1000 + 1))
        r = llamar('token')
        ultimo.update({k: r.get(k, 0) for k in ('tokensLeft', 'refillIn')})
    r = llamar(ruta_api, **p)
    ultimo.update({k: r.get(k, 0) for k in ('tokensLeft', 'refillIn')})
    if r.get('error'): raise RuntimeError(str(r['error'])[:200])
    return r

# ---------------------------------------------------------------------
# Un producto, en el formato de la base (el mismo de server/amazon/fuente.ts)
# ---------------------------------------------------------------------

def fecha(minutos):  # minutos desde 2011-01-01
    if not minutos or minutos <= 0: return None
    return time.strftime('%Y-%m-%d', time.gmtime((minutos + 21564000) * 60))

def valor(x, div=1):
    if x is None or not isinstance(x, (int, float)) or x < 0: return None
    return x if div == 1 else round(x / div, 2)

def normalizar(p, cat):
    s = p.get('stats') or {}
    cur = s.get('current') or []
    avg = s.get('avg90') or []
    c = lambda arr, i: arr[i] if len(arr) > i and arr[i] is not None else -1
    precio = next((v for v in (s.get('buyBoxPrice'), c(cur, 1), c(cur, 0)) if isinstance(v, (int, float)) and v > 0), None)
    img = next((i.get('m') or i.get('l') for i in (p.get('images') or []) if i), None)
    return {
        'asin': p['asin'], 'cat': cat,
        'titulo': (p.get('title') or '').strip()[:300],
        'marca': (p.get('brand') or p.get('manufacturer') or '').strip()[:80] or None,
        'precio': valor(precio, 100),
        'precio90': valor(c(avg, 1) if c(avg, 1) > 0 else c(avg, 0), 100),
        'rank': valor(c(cur, 3)), 'rank90': valor(c(avg, 3)),
        'ventasMes': p.get('monthlySold') if (p.get('monthlySold') or 0) > 0 else None,
        'calificacion': valor(c(cur, 16), 10), 'resenas': valor(c(cur, 17)),
        'vendedores': valor(s.get('totalOfferCount')), 'vendedoresFba': valor(s.get('offerCountFBA')),
        'desde': fecha(p.get('listedSince')),
        'comisionPct': p.get('referralFeePercentage') if (p.get('referralFeePercentage') or 0) > 0 else None,
        'feeFba': valor((p.get('fbaFees') or {}).get('pickAndPackFee'), 100),
        'pesoG': valor(p.get('packageWeight')),
        'imagen': f'https://m.media-amazon.com/images/I/{img}' if img else None,
        'actualizado': time.strftime('%Y-%m-%d', time.gmtime()),
    }

def leer_productos(lista, cid):
    # De a 5: si la corrida se corta, se pierde poco. 2 tokens c/u (con estrellas y reseñas).
    for i in range(0, len(lista), 5):
        lote = lista[i:i + 5]
        r = pedir('product', 2 * len(lote), domain=1, asin=','.join(lote), stats=90, history=0, rating=1)
        for p in r.get('products') or []:
            if p.get('asin'):
                productos[p['asin']] = normalizar(p, cid)
        cambiadas.add(cid)

def mas_vendidos(nodo, n):
    sel = {'categories_include': [nodo], 'current_SALES_gte': 1, 'sort': [['current_SALES', 'asc']], 'perPage': max(50, n), 'page': 0}
    r = pedir('query', 10 + (n + 99) // 100, domain=1, selection=json.dumps(sel))
    return (r.get('asinList') or [])[:n]

# ---------------------------------------------------------------------
# La corrida
# ---------------------------------------------------------------------

def correr():
    for nivel in NIVELES:
        for cid, nombre, _en, nodo in CATEGORIAS:
            if len(asins.get(cid, [])) < nivel:
                nuevos = mas_vendidos(nodo, nivel)
                # Lo que ya estaba primero, en su orden; un producto queda en una sola categoría.
                otros = {a for c, l in asins.items() if c != cid for a in l}
                asins[cid] = list(dict.fromkeys(asins.get(cid, []) + [a for a in nuevos if a not in otros]))[:nivel]
                cambiadas.add(cid)
            faltan = [a for a in asins[cid][:nivel] if a not in productos]
            if faltan:
                leer_productos(faltan, cid)
                print(f'{nombre} (top {nivel}): {sum(1 for a in asins[cid] if a in productos)} productos · quedan {ultimo["tokensLeft"]} tokens', flush=True)
                escribir()
    # Todo leído: se actualiza lo más viejo.
    limite = time.strftime('%Y-%m-%d', time.gmtime(time.time() - VIEJO_DIAS * 86400))
    viejos = sorted((p for p in productos.values() if p['actualizado'] < limite), key=lambda p: p['actualizado'])
    for i in range(0, len(viejos), 25):
        por_cat = {}
        for p in viejos[i:i + 25]: por_cat.setdefault(p['cat'], []).append(p['asin'])
        for cid, lista in por_cat.items(): leer_productos(lista, cid)
        escribir()
    print('al día: no queda nada por leer ni por actualizar', flush=True)

try:
    correr()
except SinTiempo:
    print('se acabó el tiempo de esta corrida; la siguiente sigue desde acá', flush=True)
finally:
    escribir()
