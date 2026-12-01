"""Arma server/comercio/datos-comercio/importaciones-CO.json desde
scripts/comercio/descargas/impo-CO.jsonl: lo que Colombia importa de los
productos que más le preguntan los clientes (calzado, ropa, juguetes...),
de dónde viene y, por cada origen principal, quién lo importa y quién se
lo vende afuera.

Uso: python3 scripts/comercio/armar_importaciones.py
"""
import json
import re
from pathlib import Path

RAIZ = Path(__file__).resolve().parents[1].parent
ENTRADA = RAIZ / 'scripts' / 'comercio' / 'descargas' / 'impo-CO.jsonl'
SALIDA = RAIZ / 'server' / 'comercio' / 'datos-comercio' / 'importaciones-CO.json'

PAISES = {
    'CHINA': 'China', 'VIETNAM': 'Vietnam', 'INDONESIA': 'Indonesia', 'BRAZIL': 'Brasil', 'ECUADOR': 'Ecuador',
    'CAMBODIA': 'Camboya', 'BANGLADESH': 'Bangladés', 'TURKEY': 'Turquía', 'PERU': 'Perú', 'UNITED STATES': 'Estados Unidos',
    'MEXICO': 'México', 'SLOVENIA': 'Eslovenia', 'BULGARIA': 'Bulgaria', 'TAIWAN': 'Taiwán', 'THAILAND': 'Tailandia',
    'SPAIN': 'España', 'FRANCE': 'Francia', 'GERMANY': 'Alemania', 'ITALY': 'Italia', 'JAPAN': 'Japón', 'INDIA': 'India',
    'SOUTH KOREA': 'Corea del Sur', 'POLAND': 'Polonia',
}

# Lo que no es una empresa a la que se le pueda vender: entidades públicas,
# bancos que importan maquinaria en leasing, embajadas.
EXCLUIR = re.compile(r'^(BANCO|BANCOLOMBIA|FONDO ROTATORIO|FUERZA AEREA|EMBAJADA|UNION TEMPORAL|UNIDAD ADMINISTRATIVA)', re.I)

PRODUCTOS = {
    'calzado': ('Calzado', ['64'], 'calzado zapatos zapato tenis zapatillas botas sandalias shoes footwear sneakers'),
    'ropa': ('Ropa y confecciones', ['61', '62'], 'ropa prendas confecciones camisetas camisas pantalones vestidos jeans textiles clothes clothing apparel'),
    'juguetes': ('Juguetes, juegos y videojuegos', ['9503', '9504', '9505'], 'juguetes juguete juegos videojuegos consolas munecas toys'),
    'electronica': ('Electrónica: celulares, computadores, televisores y audio', ['8517', '8471', '8528', '8518'],
                    'electronica electronicos celulares celular telefonos smartphones computadores computadoras portatiles laptops televisores televisor audifonos parlantes electronics phones'),
    'cosmeticos': ('Cosméticos, perfumes y cuidado personal', ['3303', '3304', '3305', '3307'],
                   'cosmeticos cosmetico maquillaje perfumes perfume cremas champu shampoo belleza cosmetics skincare'),
    'maquinaria': ('Maquinaria, equipos y electrodomésticos', ['84 (sin 8471)'],
                   'maquinaria maquinas equipos electrodomesticos neveras lavadoras compresores bombas machinery'),
    'autopartes': ('Autopartes y llantas', ['8708', '4011', '8409', '8511', '8512'],
                   'autopartes repuestos llantas neumaticos partes carros autos vehiculos tires'),
    'muebles': ('Muebles y colchones', ['9401', '9403', '9404'], 'muebles mueble sillas mesas colchones sofas furniture'),
}


# Nombres que en la aduana quedaron enredados.
RENOMBRAR = {
    'COLOMBIANA DE COMERCIO SA SIGLAS CORBETA SA Y/O ALKOSTO SA': 'COLOMBIANA DE COMERCIO (CORBETA / ALKOSTO)',
    'XIAOMI COLOMBIA SAS - ID 901530638': 'XIAOMI COLOMBIA SAS',
}


def lista(filas, n):
    vistas = [[RENOMBRAR.get(nombre.strip(), nombre.strip()), round(v)] for nombre, v in filas if not EXCLUIR.match(nombre.strip()) and v >= 100_000]
    return sorted(vistas, key=lambda x: -x[1])[:n]


def main() -> None:
    registros = [json.loads(l) for l in ENTRADA.read_text(encoding='utf-8').splitlines() if l.strip()]
    productos = []
    for pid, (nombre, prefijos, sinonimos) in PRODUCTOS.items():
        origenes = next(r['origenes'] for r in registros if r['tipo'] == 'origenes' and r['id'] == pid)
        por_origen = {}
        for r in registros:
            if r['id'] != pid or r['tipo'] not in ('importadores', 'proveedores'):
                continue
            o = por_origen.setdefault(r['origen'], {'origen': PAISES[r['origen']], 'importadores': [], 'proveedores': []})
            o[r['tipo']] = lista(r['filas'], 8)
        orden = [o for o, _ in sorted(origenes, key=lambda x: -x[1])]
        productos.append({
            'id': pid,
            'nombre': nombre,
            'prefijos': prefijos,
            'sinonimos': sinonimos.split(),
            'origenes': [[PAISES[o], round(v)] for o, v in sorted(origenes, key=lambda x: -x[1])],
            'porOrigen': [por_origen[o] for o in orden if o in por_origen],
        })
    datos = {
        'pais': 'Colombia',
        'iso': 'CO',
        'desde': '2025-10-01',
        'hasta': '2026-09-30',
        'metrica': 'FOB',
        'productos': productos,
    }
    SALIDA.write_text(json.dumps(datos, ensure_ascii=False, separators=(',', ':')), encoding='utf-8')
    print(SALIDA.name, len(productos), 'productos', sum(len(p['porOrigen']) for p in productos), 'orígenes con empresas')


if __name__ == '__main__':
    main()
