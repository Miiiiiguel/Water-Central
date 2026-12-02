"""Arma server/comercio/datos-comercio/importaciones-<ISO>.json: lo que
cada país importa de los productos que más preguntan los clientes
(calzado, ropa, juguetes...) y de dónde viene.

- Colombia (descargas/impo-CO.jsonl): por cada origen principal, quién lo
  importa y quién se lo vende afuera.
- Los demás (descargas/impo-otros.jsonl, una línea por país y producto):
  quién lo importa y quién se lo vende, en total (sin separar por origen).

Uso: python3 scripts/comercio/armar_importaciones.py
"""
import json
import re
from pathlib import Path

RAIZ = Path(__file__).resolve().parents[1].parent
DESCARGAS = RAIZ / 'scripts' / 'comercio' / 'descargas'
ENTRADA = DESCARGAS / 'impo-CO.jsonl'
OTROS = DESCARGAS / 'impo-otros.jsonl'
DETALLE = DESCARGAS / 'impo-detalle.jsonl'
DATOS = RAIZ / 'server' / 'comercio' / 'datos-comercio'
SALIDA = DATOS / 'importaciones-CO.json'

# País importador: nombre, período consultado y métrica de su aduana.
IMPORTADORES = {
    'MX': ('México', '2025-09-01', '2026-08-31', 'FOB'),
    'CL': ('Chile', '2025-11-01', '2026-10-31', 'FOB'),
    'PE': ('Perú', '2025-11-01', '2026-10-31', 'FOB'),
    'AR': ('Argentina', '2025-11-01', '2026-10-31', 'FOB'),
    'EC': ('Ecuador', '2025-11-01', '2026-10-31', 'FOB'),
    'PA': ('Panamá', '2025-11-01', '2026-10-31', 'FOB'),
    # Costa Rica: la aduana sólo responde por trimestre y jun–ago 2025 no carga; todo sale del detalle sep–may.
    'CR': ('Costa Rica', '2025-09-01', '2026-05-31', 'CIF'),
    'UY': ('Uruguay', '2025-11-01', '2026-10-31', 'FOB'),
    'PY': ('Paraguay', '2025-11-01', '2026-10-31', 'FOB'),
    'VE': ('Venezuela', '2023-09-01', '2024-08-31', 'FOB'),
}

PAISES = {
    'CHINA': 'China', 'VIETNAM': 'Vietnam', 'INDONESIA': 'Indonesia', 'BRAZIL': 'Brasil', 'ECUADOR': 'Ecuador',
    'CAMBODIA': 'Camboya', 'BANGLADESH': 'Bangladés', 'TURKEY': 'Turquía', 'PERU': 'Perú', 'UNITED STATES': 'Estados Unidos',
    'MEXICO': 'México', 'SLOVENIA': 'Eslovenia', 'BULGARIA': 'Bulgaria', 'TAIWAN': 'Taiwán', 'THAILAND': 'Tailandia',
    'SPAIN': 'España', 'FRANCE': 'Francia', 'GERMANY': 'Alemania', 'ITALY': 'Italia', 'JAPAN': 'Japón', 'INDIA': 'India',
    'SOUTH KOREA': 'Corea del Sur', 'POLAND': 'Polonia', 'MALAYSIA': 'Malasia', 'CANADA': 'Canadá',
    'COLOMBIA': 'Colombia', 'ARGENTINA': 'Argentina', 'PAKISTAN': 'Pakistán', 'PANAMA': 'Panamá',
    'URUGUAY': 'Uruguay', 'HONG KONG': 'Hong Kong', 'SWEDEN': 'Suecia', 'EL SALVADOR': 'El Salvador',
    'UNITED ARAB EMIRATES': 'Emiratos Árabes Unidos', 'CHILE': 'Chile', 'PARAGUAY': 'Paraguay',
    'UNITED KINGDOM': 'Reino Unido', 'IRELAND': 'Irlanda', 'SWITZERLAND': 'Suiza', 'DENMARK': 'Dinamarca',
    'IVORY COAST': 'Costa de Marfil', 'NETHERLANDS': 'Países Bajos', 'BELGIUM': 'Bélgica', 'AUSTRIA': 'Austria',
    'PORTUGAL': 'Portugal', 'NEW ZEALAND': 'Nueva Zelanda', 'AUSTRALIA': 'Australia', 'RUSSIA': 'Rusia',
    'UKRAINE': 'Ucrania', 'SOUTH AFRICA': 'Sudáfrica', 'GUATEMALA': 'Guatemala', 'BOLIVIA': 'Bolivia',
    'COSTA RICA': 'Costa Rica', 'VENEZUELA': 'Venezuela', 'SINGAPORE': 'Singapur', 'ISRAEL': 'Israel',
    'SWEDEN': 'Suecia', 'FINLAND': 'Finlandia', 'NORWAY': 'Noruega', 'CZECH REPUBLIC': 'República Checa',
    'HUNGARY': 'Hungría', 'ROMANIA': 'Rumania', 'PHILIPPINES': 'Filipinas', 'SRI LANKA': 'Sri Lanka',
    'EGYPT': 'Egipto', 'MOROCCO': 'Marruecos', 'NICARAGUA': 'Nicaragua', 'HONDURAS': 'Honduras',
    'DOMINICAN REPUBLIC': 'República Dominicana', 'CUBA': 'Cuba', 'KOREA': 'Corea del Sur',
}

# Lo que no es una empresa a la que se le pueda vender: entidades públicas,
# bancos que importan maquinaria en leasing, embajadas, registros sin
# nombre y razones sociales que son un número.
EXCLUIR = re.compile(
    r'^(BANCO|BANCOLOMBIA|FONDO ROTATORIO|FUERZA AEREA|EMBAJADA|UNION TEMPORAL|UNIDAD ADMINISTRATIVA|DESCONOCIDO|SE DESCONOCE'
    r'|MINISTERIO|INSTITUTO|AUTORIDAD|ADMINISTRACION NAL|DIRECCION GENERAL|EMP PUBLICA|CORP ELECTRICA DEL ECUADOR'
    r'|PETROLEOS DE VENEZUELA|PDVSA|CORP VENEZOLANA|C A VENEZOLANA DE INDUSTRIAS|FUNDACION|MINERIA BINACIONAL'
    r'|METANOL DE ORIENTE|TRANSPORTE MASIVO|REGISTRO NACIONAL|FIDEICOMISO|CLASIFICACION GENERAL|OFICINA SANITARIA|CAJA COSTARRICENSE|CAJA DEL SEGURO|CONSEJO NACIONAL|CORREOS DE|ARZOBISPADO|PETROLEOS|PEMEX|PRELATURA|CENTRO DE INTELIGENCIA|IND MILITAR|SISTEMA METROPOLITANO|\d+ \d{3} \d{6})', re.I)
# Agentes de carga y operadores logísticos: mueven la mercancía, no la compran.
CARGA = re.compile(r'INTERMODAL|LOGISTIC|SHIPPING|CARGO\b|FORWARDING|EXPEDITE|AEROCAMIONES|KUEHNE|\bDHL\b|DAMCO|APM |COURIER|PARCEL|DB SERVICES', re.I)
# Personas naturales que importan a su nombre: no se publican.
PERSONAS = {
    'HERRERA VIQUEZ PEDRO ANDRES',
    'NAVATTA MANZONI CESAR HUGO', 'SILVA NAUAR JORGE FERNANDO', 'SKUNCA SPINELLI CAROLINA',
    'IRAOLA GARATEGUY ROBERTO', 'HERNANDEZ BERMUDEZ GUSTAVO ADOLFO', 'LUIS URETA DIAZ',
    'AGUIRRE SERRANO SANTIAGO FERNANDO', 'ALBAN ORDONEZ JOSE LUIS', 'CASTILLO CALLE JEANNETTE SARVELLA',
    'MERO PILLIGUA GLORIA MARIA', 'PEREZ PADILLA CARLOS ANDRES', 'SOLIS GOMEZJURADO HUGO MARCELO',
    'ZHUO YAO GUOLONG', 'IRIARTE VARGAS JUAN CARLOS', 'BOLÍVAR VALLARINO', 'JARAMILLO LASCANO ALEJANDRO RAFAEL',
    'WU CHEN LINA', 'CABRERA CUEVAS MIRTA CLOTILDE', 'PORTILLO FEDERICO ANDRES', 'CORREA MENESTRINA ALVARO RAUL',
    'LAMANNA ACEVEDO MARIO NELSON', 'LEGUIZAMON RAVERA ROLANDO JOSE', 'MORAES ACOSTA PABLO MARIANO',
    'PUJOL CASTRO JOSE ANDRES', 'QUEROL CAVANI CARLOS RAFAEL', 'QUEROL CAVANI DANIEL FERNANDO',
    'SANCHEZ CANO ADRIAN MARCEL', 'SCHRAMM MOSCA GUILLERMO', 'VIDELA BENTANCOUR LUIS EDUARDO',
    'IZQUIERDO OSVALDO RU', 'CALDERON TERREROS KARINA', 'CARRERA NUNEZ EDISON MARCELO', 'NARANJO AGUILAR ROLANDO ARIOLFO',
    'ARZAMENDIA FERREIRA CARLOS DARIO', 'ROJAS GIMENEZ ATANACIO', 'BUERO GARI ISABEL', 'TURCHII SANCHEZ JUAN ALBERTO',
    'SANCHEZ CASTANEDA LUZ ENITH', 'PERSONA NATURAL', 'DI BENEDETTO MATIAS JOSE', 'VALVERDE DIEGO MAURICIO', 'BOBADILLA MORAN JAVIER EDUARDO', 'GOMEZ NARANJO JHONATHAN ALEXANDER', 'HARRY STRUZ', 'ANIANO MASSIMINO PABLO DANIEL', 'MIERES ADRIANA', 'SILVA COLOMER GERARDO', 'INSAURRALDE FLORENTIN EDWIN PEDRO CANUTO', 'ORTIZ SILVA FLAMINIO', 'MICHEL AGUILAR ARAYA', 'YOUNG HEE KIM', 'WEI MIN HU', 'GARBIN EVERALDO', 'SANTA CRUZ BUTRON GUNNAR',
}

PRODUCTOS = {
    'calzado': ('Calzado', ['64'], 'calzado zapatos zapato tenis zapatillas botas sandalias shoes footwear sneakers'),
    'ropa': ('Ropa y confecciones', ['61', '62'], 'ropa prendas confecciones camisetas camisas pantalones vestidos jeans clothes clothing apparel'),
    'juguetes': ('Juguetes, juegos y videojuegos', ['9503', '9504', '9505'], 'juguetes juguete juegos videojuegos consolas munecas toys'),
    'electronica': ('Electrónica: celulares, computadores, televisores y audio', ['8517', '8471', '8528', '8518'],
                    'electronica electronicos celulares celular telefonos smartphones computadores computadoras portatiles laptops televisores televisor audifonos parlantes electronics phones'),
    'cosmeticos': ('Cosméticos, perfumes y cuidado personal', ['3303', '3304', '3305', '3307'],
                   'cosmeticos cosmetico maquillaje perfumes perfume cremas champu shampoo belleza cosmetics skincare'),
    'maquinaria': ('Maquinaria, equipos y electrodomésticos', ['84 (sin 8471)'],
                   'maquinaria maquinas equipos electrodomesticos neveras lavadoras compresores bombas machinery'),
    'autopartes': ('Autopartes y llantas', ['8708', '4011', '8409', '8511', '8512'],
                   'autopartes repuestos llantas neumaticos partes piezas tires'),
    'muebles': ('Muebles y colchones', ['9401', '9403', '9404'], 'muebles mueble sillas mesas colchones sofas furniture'),
    'alimentos': ('Alimentos procesados: dulces, chocolates, galletas, conservas y salsas', ['16', '17', '18', '19', '20', '21'],
                  'alimentos alimento comida procesados dulces confites chocolates galletas pastas cereales conservas enlatados salsas snacks food'),
    'bebidas': ('Bebidas alcohólicas: cerveza, vino y licores', ['2203', '2204', '2205', '2206', '2208'],
                'bebidas bebida gaseosas refrescos cerveza cervezas vino vinos licores licor whisky ron tequila vodka drinks beverages wine beer'),
    'plasticos': ('Plásticos: resinas, envases, láminas y artículos', ['39'],
                  'plasticos plastico resinas polietileno polipropileno pvc envases empaques bolsas laminas plastics'),
    'acero': ('Hierro y acero: láminas, tubos, varillas y estructuras', ['72', '73'],
              'acero hierro metal metales laminas tubos tuberias varillas perfiles alambre tornillos steel iron'),
    'medicamentos': ('Medicamentos y vacunas', ['3002', '3003', '3004'],
                     'medicamentos medicamento medicinas farmacos farmaceuticos vacunas pharma medicines drugs'),
    'textiles': ('Telas, hilos y fibras textiles', ['50', '51', '52', '53', '54', '55', '56', '57', '58', '59', '60'],
                 'textiles textil telas tela hilos hilados tejidos fibras algodon poliester fabrics yarn'),
    'granos': ('Cereales y soya: maíz, trigo, arroz y torta de soya', ['1001', '1005', '1006', '1201', '2304'],
               'granos cereales maiz trigo arroz soya soja torta grains corn wheat rice'),
    'carnes': ('Carnes y lácteos', ['02', '04'], 'carne carnes cerdo pollo res lacteos leche queso quesos mantequilla meat dairy cheese milk'),
    'vehiculos': ('Vehículos: carros, camionetas y motos', ['8703', '8704', '8711'],
                  'vehiculos vehiculo carros carro autos automoviles camionetas camiones motos motocicletas cars trucks motorcycles'),
    'quimicos': ('Químicos y fertilizantes', ['28', '29', '31', '38'],
                 'quimicos quimica productos quimicos fertilizantes abonos insecticidas plaguicidas reactivos chemicals fertilizers'),
    'papel': ('Papel, cartón y empaques de papel', ['48'], 'papel carton cajas empaques etiquetas paper cardboard'),
    'medicos': ('Equipos y dispositivos médicos', ['9018', '9019', '9020', '9021', '9022'],
                'equipos medicos dispositivos jeringas catéteres protesis rayos ortopedia medical devices'),
    'electrico': ('Material eléctrico: cables, interruptores e iluminación', ['8536', '8537', '8539', '8544', '9405'],
                  'material electrico cables interruptores tableros lamparas iluminacion bombillos luminarias led electrical lighting'),
}


# Nombres que en la aduana quedaron enredados.
RENOMBRAR = {
    'COLOMBIANA DE COMERCIO SA SIGLAS CORBETA SA Y/O ALKOSTO SA': 'COLOMBIANA DE COMERCIO (CORBETA / ALKOSTO)',
    'XIAOMI COLOMBIA SAS - ID 901530638': 'XIAOMI COLOMBIA SAS',
}


def lista(filas, n):
    vistas = [[RENOMBRAR.get(nombre.strip(), nombre.strip()), round(v)] for nombre, v in filas if not EXCLUIR.match(nombre.strip()) and v >= 100_000]
    return sorted(vistas, key=lambda x: -x[1])[:n]


def limpiar(nombre: str, iso: str) -> str:
    """Quita lo que la aduana pega al nombre: RUC, IDs, sufijos cortados."""
    n = nombre.strip().replace('`', "'")
    n = n.split(' - ')[0].strip()
    n = re.sub(r'\s+X$', '', n)
    n = re.sub(r'\s+SIN TIPO DE SOCIEDAD$', '', n)
    n = re.sub(r'^[A-Z&]{3,4}\d{6}[A-Z0-9]{3}\s+', '', n)  # RFC pegado al nombre
    n = re.sub(r'\s+\d$', '', n)
    n = n.replace('&AMP;', '&').replace('&AMP', '&')
    # Dirección pegada al nombre: "LTD11 LOCHSIDE PLACE...", "CORPORATION56 GOSAN RO..."
    n = re.sub(r'(?<=[A-Z]{3})\d+\s.*$', '', n)
    n = re.sub(r'\s+(ROD DR|CELESTINE|KINGBIRD)\b.*$', '', n)
    n = n.replace('LA CORUNA DE ZARAGO', 'LA CORUÑA DE ZARAGOZ').replace('ZARAGOZZ', 'ZARAGOZ').replace('LOS NINOS DE', 'LOS NIÑOS DE')
    n = n.replace('COMPA&IA', 'COMPAÑIA').replace('COMPA?IA', 'COMPAÑIA').replace('COMPAIA', 'COMPAÑIA').replace('DISEOS', 'DISEÑOS')
    if iso == 'CR':
        # La aduana de Costa Rica corta el nombre a 40 letras ("... SOCIEDAD DE RESPONSAB").
        n = re.sub(r'\s+(SOC\w*|SO)(\s.*)?$', '', n)
    return n


def empresas(filas, iso: str, n: int):
    total = {}
    for nombre, v in filas:
        crudo = nombre.strip()
        if EXCLUIR.match(crudo) or CARGA.search(crudo) or crudo in PERSONAS or v < 100_000:
            continue
        limpio = limpiar(crudo, iso)
        total[limpio] = total.get(limpio, 0) + round(v)
    return sorted(([k, v] for k, v in total.items()), key=lambda x: -x[1])[:n]


def detalle_por_origen(detalle, iso, pid, origenes):
    """Quién trae el producto de cada origen principal (y quién se lo vende)."""
    imp = next((d['porOrigen'] for d in detalle if d['pais'] == iso and d['id'] == pid and d['tipo'] == 'imp'), {})
    prov = next((d['porOrigen'] for d in detalle if d['pais'] == iso and d['id'] == pid and d['tipo'] == 'prov'), {})
    por_nombre = {PAISES.get(o, o): o for o in imp}
    salida = []
    for origen, _ in origenes:
        crudo = por_nombre.get(origen)
        if not crudo:
            continue
        importadores = empresas(imp[crudo], iso, 8)
        if len(importadores) < 2:
            continue
        salida.append({'origen': origen, 'importadores': importadores, 'proveedores': empresas(prov.get(crudo, []), iso, 5)})
    return salida


def desde_detalle(detalle, iso, pid, pais):
    """Un producto armado sólo con la consulta origen × empresa (las categorías nuevas)."""
    imp = next((d for d in detalle if d['pais'] == iso and d['id'] == pid and d['tipo'] == 'imp'), None)
    if not imp:
        return None
    prov = next((d for d in detalle if d['pais'] == iso and d['id'] == pid and d['tipo'] == 'prov'), None)
    totales = imp.get('totales') or {o: sum(v for _, v in filas) for o, filas in imp['porOrigen'].items()}
    origenes = [[PAISES.get(o, o.title()), round(v)] for o, v in sorted(totales.items(), key=lambda x: -x[1])
                if o != 'UNKNOWN' and PAISES.get(o, o.title()) != pais][:5]
    suma = lambda filas_por_origen: [[n, v] for o, filas in filas_por_origen.items() for n, v in filas]
    nombre, prefijos, sinonimos = PRODUCTOS[pid]
    return {
        'id': pid,
        'nombre': nombre,
        'prefijos': prefijos,
        'sinonimos': sinonimos.split(),
        'origenes': origenes,
        'porOrigen': detalle_por_origen(detalle, iso, pid, origenes),
        'importadores': empresas(suma(imp['porOrigen']), iso, 8),
        'proveedores': empresas(suma(prov['porOrigen']), iso, 5) if prov else [],
    }


# Países que se arman sólo con la consulta origen × empresa (misma ventana para todo).
SOLO_DETALLE = {'CR'}


def otros_paises() -> None:
    registros = [json.loads(l) for l in OTROS.read_text(encoding='utf-8').splitlines() if l.strip()]
    detalle = [json.loads(l) for l in DETALLE.read_text(encoding='utf-8').splitlines() if l.strip()] if DETALLE.exists() else []
    for iso, (pais, desde, hasta, metrica) in IMPORTADORES.items():
        productos = []
        for pid, (nombre, prefijos, sinonimos) in PRODUCTOS.items():
            r = None if iso in SOLO_DETALLE else next((x for x in registros if x['pais'] == iso and x['id'] == pid), None)
            if not r:
                derivado = desde_detalle(detalle, iso, pid, pais)
                if derivado and len(derivado['importadores']) >= 3 and len(derivado['origenes']) >= 3:
                    productos.append(derivado)
                continue
            origenes = [[PAISES[o], round(v)] for o, v in sorted(r['origenes'], key=lambda x: -x[1])
                        if o != 'UNKNOWN' and PAISES[o] != pais]
            productos.append({
                'id': pid,
                'nombre': nombre,
                'prefijos': prefijos,
                'sinonimos': sinonimos.split(),
                'origenes': origenes,
                'porOrigen': detalle_por_origen(detalle, iso, pid, origenes),
                'importadores': empresas(r['imp'], iso, 8),
                'proveedores': empresas(r['prov'], iso, 5),
            })
        datos = {'pais': pais, 'iso': iso, 'desde': desde, 'hasta': hasta, 'metrica': metrica, 'productos': productos}
        salida = DATOS / f'importaciones-{iso}.json'
        salida.write_text(json.dumps(datos, ensure_ascii=False, separators=(',', ':')), encoding='utf-8')
        print(salida.name, len(productos), 'productos', sum(len(p['porOrigen']) for p in productos), 'orígenes con empresas')


def main() -> None:
    registros = [json.loads(l) for l in ENTRADA.read_text(encoding='utf-8').splitlines() if l.strip()]
    productos = []
    detalle = [json.loads(l) for l in DETALLE.read_text(encoding='utf-8').splitlines() if l.strip()] if DETALLE.exists() else []
    for pid, (nombre, prefijos, sinonimos) in PRODUCTOS.items():
        origenes = next((r['origenes'] for r in registros if r['tipo'] == 'origenes' and r['id'] == pid), None)
        if origenes is None:
            derivado = desde_detalle(detalle, 'CO', pid, 'Colombia')
            if derivado and len(derivado['importadores']) >= 3:
                productos.append(derivado)
            continue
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
    otros_paises()


if __name__ == '__main__':
    main()
