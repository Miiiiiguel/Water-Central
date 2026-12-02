"""Arma server/comercio/datos-comercio/exportaciones-<ISO>.json: lo que cada
país de la base exporta al mundo, por grupo de producto (café, flores,
camarón, acero...): a qué destinos va, quién lo exporta a cada destino y,
donde la aduana lo publica (Colombia, México, Perú, Ecuador), quién lo
compra allá.

Sale de descargas/expo-detalle.jsonl, que llena extraer_detalle.py con las
consultas "destino × exportador" (tipo exp) y "destino × comprador" (comp).

Uso: python3 scripts/comercio/armar_exportaciones.py
"""
import json
import re
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))
from armar_importaciones import CARGA, EXCLUIR, PAISES, PERSONAS, limpiar  # noqa: E402

RAIZ = Path(__file__).resolve().parents[2]
DETALLE = Path(__file__).resolve().parent / 'descargas' / 'expo-detalle.jsonl'
DATOS = RAIZ / 'server' / 'comercio' / 'datos-comercio'

PAISES_EXTRA = {
    'ALGERIA': 'Argelia', 'BELIZE': 'Belice', 'CAMEROON': 'Camerún', 'ESTONIA': 'Estonia',
    'FRENCH GUIANA': 'Guayana Francesa', 'GEORGIA': 'Georgia', 'GUYANA': 'Guyana', 'HAITI': 'Haití',
    'KAZAKHSTAN': 'Kazajistán', 'MAURITANIA': 'Mauritania', 'NIGERIA': 'Nigeria', 'PUERTO RICO': 'Puerto Rico',
    'SAUDI ARABIA': 'Arabia Saudita', 'ZIMBABWE': 'Zimbabue',
}
NOMBRE_PAIS = {**PAISES, **PAISES_EXTRA}

# País, desde, hasta, métrica y si los montos de la fuente son confiables.
# Ecuador, Argentina y Paraguay traen montos inflados frente a las cifras
# oficiales (el camarón de Ecuador suma el doble de lo que reporta el país):
# ahí se muestra la participación de cada destino y empresa, no los dólares.
EXPORTADORES = {
    'CO': ('Colombia', '2025-10-01', '2026-09-30', 'FOB', True),
    'MX': ('México', '2025-09-01', '2026-08-31', 'FOB', True),
    'PE': ('Perú', '2025-11-01', '2026-10-31', 'FOB', True),
    'EC': ('Ecuador', '2025-11-01', '2026-10-31', 'FOB', False),
    'CL': ('Chile', '2025-11-01', '2026-10-31', 'FOB', True),
    'AR': ('Argentina', '2025-11-01', '2026-10-31', 'FOB', False),
    'UY': ('Uruguay', '2025-11-01', '2026-10-31', 'FOB', True),
    'PY': ('Paraguay', '2025-11-01', '2026-10-31', 'FOB', False),
    'PA': ('Panamá', '2025-11-01', '2026-10-31', 'FOB', True),
    'CR': ('Costa Rica', '2025-09-01', '2026-05-31', 'CIF', True),
    'VE': ('Venezuela', '2023-09-01', '2024-08-31', 'FOB', True),
    'BR': ('Brasil', '2025-11-01', '2026-10-31', 'FOB', True),
    'GT': ('Guatemala', '2025-10-01', '2026-09-30', 'FOB', True),
    'DO': ('República Dominicana', '2025-10-01', '2026-09-30', 'FOB', True),
    'HN': ('Honduras', '2025-08-01', '2026-07-31', 'FOB', True),
    'SV': ('El Salvador', '2025-11-01', '2026-10-31', 'FOB', True),
    'BO': ('Bolivia', '2025-10-01', '2026-09-30', 'FOB', True),
}
# Fuentes estadísticas: traen destinos y montos, pero no el nombre de la empresa.
SIN_EMPRESAS = {'BR', 'GT', 'DO', 'HN', 'SV', 'BO'}

# id: (nombre, prefijos HS, sinónimos)
GRUPOS = {
    'cafe': ('Café', ['0901', '2101'], 'cafe coffee cafes'),
    'flores': ('Flores y follaje', ['0603', '0604'], 'flores flor rosas claveles follaje flowers'),
    'banano': ('Banano', ['0803'], 'banano bananas banana platano guineo'),
    'aguacate': ('Aguacate', ['080440'], 'aguacate aguacates palta paltas avocado hass'),
    'frutas': ('Frutas frescas y procesadas', ['0804', '0805', '0806', '0807', '0808', '0809', '0810', '0811', '0813', '2008', '2009'],
               'frutas fruta uvas arandanos berries mango pina cerezas citricos limon mandarina naranja manzana pera kiwi fresas frambuesas papaya maracuya granadilla uchuva durazno ciruela melon sandia jugos'),
    'cacao': ('Cacao y chocolate', ['1801', '1802', '1803', '1804', '1805', '1806'], 'cacao chocolate chocolates cocoa'),
    'camaron': ('Camarón y langostino', ['0306'], 'camaron camarones langostino langostinos shrimp'),
    'pescado': ('Pescado, atún y mariscos', ['0302', '0303', '0304', '0305', '0307', '1604', '1605'],
                'pescado pescados atun salmon salmones mariscos pota calamar fish seafood'),
    'carne': ('Carne', ['0201', '0202', '0203', '0204', '0206', '0207', '0210', '1602'], 'carne carnes res bovina cerdo pollo beef'),
    'bebidas': ('Vino, cerveza y licores', ['2203', '2204', '2208'], 'vino vinos cerveza licores tequila ron pisco mezcal whisky'),
    'azucar': ('Azúcar y dulces', ['1701', '1702', '1704'], 'azucar dulces confites caramelos golosinas'),
    'granos': ('Soya, maíz, trigo y arroz', ['1001', '1003', '1005', '1006', '1201', '1205', '1206', '1207', '2304'],
               'granos soya soja maiz trigo arroz cebada girasol harina'),
    'aceites': ('Aceites vegetales', ['1507', '1511', '1512', '1513', '1515', '1517'], 'aceite aceites palma oil'),
    'hortalizas': ('Hortalizas', ['07'], 'hortalizas verduras vegetales esparragos tomate cebolla papa brocoli zanahoria ajo lechuga frijol frijoles lentejas garbanzos yuca'),
    'lacteos': ('Lácteos', ['04'], 'lacteos leche quesos queso mantequilla miel huevos'),
    'alimentos': ('Alimentos procesados', ['19', '2001', '2002', '2005', '2103', '2104', '2105', '2106'],
                  'alimentos procesados galletas pasta salsas snacks panaderia conservas'),
    'ropa': ('Ropa y textiles confeccionados', ['61', '62', '63'], 'ropa prendas confecciones camisetas vestidos textiles'),
    'madera': ('Madera, celulosa y papel', ['44', '47', '48'], 'madera celulosa papel carton tableros'),
    'plasticos': ('Plásticos', ['39'], 'plastico plasticos resinas envases polietileno'),
    'vehiculos': ('Vehículos y autopartes', ['8703', '8704', '8708', '4011'], 'vehiculos carros autos camionetas autopartes llantas'),
    'electronica': ('Electrónica y equipo eléctrico', ['8471', '8473', '8517', '8528', '8544', '8504', '8536', '8537'],
                    'electronica computadores celulares televisores cables transformadores'),
    'medicos': ('Dispositivos médicos', ['9018', '9019', '9021', '9022'], 'dispositivos medicos jeringas catéteres protesis implantes'),
    'medicamentos': ('Medicamentos', ['3002', '3003', '3004'], 'medicamentos farmaceuticos vacunas'),
    'cosmeticos': ('Cosméticos y aseo', ['3303', '3304', '3305', '3307', '3401'], 'cosmeticos maquillaje perfumes champu jabon'),
    'acero': ('Hierro, acero y aluminio', ['72', '73', '76'], 'acero hierro aluminio metal tubos varillas'),
    'calzado': ('Calzado', ['64'], 'calzado zapatos zapatillas botas sandalias tenis shoes'),
    'muebles': ('Muebles y colchones', ['94'], 'muebles mueble sillas mesas colchones lamparas furniture'),
    'juguetes': ('Juguetes y artículos deportivos', ['95'], 'juguetes juegos munecas deportivos balones toys'),
    'maquinaria': ('Maquinaria y equipos', ['840', '841', '842', '843', '844', '845', '846', '8470', '8472', '8474', '8475', '8476', '8477', '8478', '8479', '848'], 'maquinaria maquinas equipos bombas motores compresores calderas refrigeradores valvulas'),
    'quimicos': ('Químicos y fertilizantes', ['28', '29', '31', '38'], 'quimicos quimica fertilizantes abonos insecticidas plaguicidas reactivos'),
    'tabaco': ('Tabaco y cigarros', ['24'], 'tabaco cigarros cigarrillos puros habanos'),
    'textiles': ('Hilados y telas', ['50', '51', '52', '53', '54', '55', '56', '57', '58', '59', '60'], 'textiles telas hilados hilos algodon tejidos lana'),
    'cuero': ('Cuero y marroquinería', ['41', '42'], 'cuero cueros pieles marroquineria bolsos carteras maletas billeteras'),
    'mineria': ('Minerales, oro y cobre', ['26', '7106', '7108', '74'], 'mineria minerales oro plata cobre concentrado'),
}

NO_EMPRESA = re.compile(r'^(DESCONOCIDO|A LA ORDEN|TO THE ORDER|TO ORDER|OTROS|SIN NOMBRE|VARIOS|CLIENTES VARIOS|Y CLIENTES VARIOS|EMPTY FIELD|PATIOS\b|ALMACEN Y DEPOSITO|ALDEPOSITOS)\b|LOGIST\b|DEPOSITO INTERNACIONAL DE CARGA', re.I)

# Personas naturales: un nombre de pila y ninguna palabra de empresa. No se publican.
NOMBRES_PILA = set('''JOSE JUAN LUIS CARLOS MARIA JORGE EDUARDO FERNANDO HECTOR ELISEO XIOMARA RODOLFO MATTHEW STEPHEN
ANTONIO FRANCISCO PEDRO MIGUEL ANA ROSA MANUEL JAVIER ALBERTO RICARDO ROBERTO DANIEL DAVID ANDRES DIEGO SERGIO RAUL
VICTOR OSCAR MARIO JULIO CESAR ERNESTINA LUCIANO ESTEFANIA ENEIDA NORMAN PATRICIA CARMEN GLORIA SEBASTIAN ALEJANDRO
GUSTAVO ADOLFO ENRIQUE ARTURO RAMON ALFREDO GABRIEL PABLO MARCO MARCOS NICOLAS SANTIAGO CAMILO ANDREA PAOLA CLAUDIA
SANDRA LUZ ELENA SONIA MONICA SILVIA MARTHA MARTA BEATRIZ ISABEL TERESA LAURA LUCIA GUILLERMO RAFAEL HUGO IVAN
ERNESTO FELIPE ALVARO JAIME HERNAN WILLIAM JOHN MICHAEL ROBERT JAMES PETER THOMAS MARK PAUL'''.split())
EMPRESA = re.compile(r'\b(S ?A|S ?A ?S|SAS|SAC|SACI|SAECA|SRL|S R L|LTDA|LIMITADA|LTD|INC|LLC|CORP\w*|CIA|COMPA\w+|EIRL|E I R L|EAS|GMBH|BV|B V|NV|AG|CO|C ?A|'
                     r'SOCIEDAD|ANONIMA|GROUP|GRUPO|TRADING|EXPORT\w*|IMPORT\w*|FOODS?|FARMS?|AGRO\w*|INDUSTRI\w*|COOPERATIVA|'
                     r'INVERSIONES|COMERCIAL\w*|DISTRIBUI\w*|INTERNATIONAL|INTERNACIONAL|HOLDING\w*|ENTERPRISES?|SERVICIOS|'
                     r'PRODUC\w*|FRUT\w*|CAFE|MARISCOS|FLORES|PLANT\w*|LAB\w*|FARMA\w*|S DE R L|DE C V|PTE|SDN|BHD|KG|SPA|SL|SLU|SARL|SAU)\b')


PERSONAS_EXPO = {
    'FERNANDEZ GONZALEZ BALDOVINO',
    'DEL VALLE LOJANO',
    'ABARCA LEAL ROSALES OTROS',
    'ELDA ADINA RIVERA',
    'FRANKLIN LEONEL HERNANDEZ MADRID',
    'JAIRON NAHUM RODRIGUEZ CABALLERO',
    'JESUS ISLAS PINEDA',
    'MAGALI ELIZABETH LOPEZ BELTRAN',
    'MONSERRAT VAZQUEZ VILLANUEVA',
    'NELSON ADALBERTO LOPEZ BELTRAN',
    'OTMAN MANOLO CANALES CANALES',
    'RONALD MENA FONSECA',
    'SAMUEL TORRES ORTIZ',
    'TORRES LEON LILIANA',
    'ASHLEY MICAELA GONZALES ALANES',
    'FLOR EUGENIA AGUILAR RUIZ',
    'AGUILAR CARRERA MARGARITA GABRIELA',
    'ALFONSO A QUIROLA BUSTOS',
    'ARIAS CAMUENDO LILIANA ELIZABETH',
    'AVELLAN ACOSTA PATRICIO',
    'BORRERO CARBO RONI YAMFER',
    'CEVALLOS GUDINO CRUZ ANGELICA',
    'CHANGO TOAPANTA SEGUNDO EMILIANO',
    'DAVILA CEVALLOS WILSON PATRICIO',
    'ENGRACIA BASANTES JINSON ORLANDO',
    'ESPINOSA CEVALLOS CARLOS FERNANDO',
    'FEIJOO PASTOR ABRAHAM STEFANO',
    'LEDESMA GALEAS CARLOS JHONEY',
    'OSPINA CRUZ TELMO ABELARDO VLADIMIR',
    'PARIPANCA AYCACHI CENELIA',
    'RUIZ JIMENES YOFRE RENE',
    'SEGOVIA CONEJO GHYSSLEINE DAYANA',
    'CARRERA NUEZ EDISON MARCELO',
    'AGUERO MARTINEZ RUBEN DARIO',
    'BARRETO OLIVEIRA AIDA MARIZA',
    'COMITE OLIMPICO PARAGUAYO',
    'GALEANO ESCOBAR REINALDO',
    'OZUNA SALVIONI ELISA MARGARITA',
    'PATIÑO GARCETE LEOPOLDO FEDERICO',
    'PAVON ESPINOLA CAROLINA DEJESUS',
    'PEREIRA CRISPIN WALTER',
    'RIVEROS AGUILAR SAMUEL',
    'SOSA SUAREZ MILCIADES CONCEPCION',
    'TOEWS PENNER JAMIE BRADEN',
    'VAESKEN GUILLEN LUIZ AUGUSTO',
    'FERMINA VAZQUEZ SALDAÑA',
    'CARBAJO VICENTE',
    'PERSONA NATURAL',
    'BORDON EVERTH',
    'REMACHE SABANDO EDMUNDO VLADIMIR',
    'VERONICA DEL PILAR MONT CAM',
    'MARCELINA MERMA CONDORI',
    'MEREDITH KUBICKI',
    'CHIANG VILLANUEVA KLEBER ARMANDO',
    'HEREDIA ALOMIA PIERINA ASHLY',
    'BLANCO MARCELO',
    'SALIM GENI',
    'AROCENA ORTIZ DE TARANCO IGNACIO',
    'GRAJALES BERMUDEZ MAURICIO FABIAN',
    'PATEL MARTINS KARTER',
    'EMILSON OMAR SANCHEZ',
    'HUMBERTO CEBALLOS VALDEZ',
    'SALMERON SOLANO OLMAN',
}


def es_persona(nombre: str) -> bool:
    if nombre.upper() in PERSONAS_EXPO:
        return True
    palabras = nombre.upper().split()
    return 2 <= len(palabras) <= 5 and any(p in NOMBRES_PILA for p in palabras) and not EMPRESA.search(nombre.upper())


def empresas(filas, iso: str, n: int):
    total: dict[str, int] = {}
    for nombre, v in filas:
        crudo = str(nombre).strip()
        if not crudo or NO_EMPRESA.match(crudo) or EXCLUIR.match(crudo) or CARGA.search(crudo) or crudo in PERSONAS or es_persona(crudo) or v < 50_000:
            continue
        limpio = limpiar(crudo, iso)
        total[limpio] = total.get(limpio, 0) + round(v)
    return sorted(([k, v] for k, v in total.items()), key=lambda x: -x[1])[:n]


def main() -> None:
    lineas = [json.loads(l) for l in DETALLE.read_text(encoding='utf-8').splitlines() if l.strip()]
    for iso, (pais, desde, hasta, metrica, montos) in EXPORTADORES.items():
        productos = []
        for gid, (nombre, prefijos, sinonimos) in GRUPOS.items():
            exp = next((d for d in lineas if d['pais'] == iso and d['id'] == gid and d['tipo'] == 'exp'), None)
            if not exp:
                continue
            comp = next((d for d in lineas if d['pais'] == iso and d['id'] == gid and d['tipo'] == 'comp'), None)
            destinos = [[NOMBRE_PAIS.get(o, o.title()), round(v)] for o, v in sorted(exp['totales'].items(), key=lambda x: -x[1])
                        if o not in ('UNKNOWN', 'DESCONOCIDO') and NOMBRE_PAIS.get(o, o.title()) != pais]
            por_destino = []
            for d_es, _ in destinos:
                crudo = next(o for o in exp['porOrigen'] if NOMBRE_PAIS.get(o, o.title()) == d_es)
                exportadores = empresas(exp['porOrigen'][crudo], iso, 8)
                compradores = empresas((comp or {}).get('porOrigen', {}).get(crudo, []), iso, 6)
                if exportadores:
                    por_destino.append({'destino': d_es, 'exportadores': exportadores, 'compradores': compradores})
            suma = lambda d: [[n, v] for filas in d['porOrigen'].values() for n, v in filas]
            exportadores = empresas(suma(exp), iso, 10)
            if iso in SIN_EMPRESAS:
                if len(destinos) < 2 or sum(v for _, v in destinos) < 5_000_000:
                    continue
            elif len(destinos) < 2 or len(exportadores) < 2:
                continue
            productos.append({
                'id': gid,
                'nombre': nombre,
                'prefijos': prefijos,
                'sinonimos': sinonimos.split(),
                'destinos': destinos,
                'exportadores': exportadores,
                'compradores': empresas(suma(comp), iso, 8) if comp else [],
                'porDestino': por_destino,
            })
        datos = {
            'pais': pais, 'iso': iso, 'desde': desde, 'hasta': hasta, 'metrica': metrica,
            'montos': montos, 'conCompradores': iso in ('CO', 'MX', 'PE', 'EC'),
            'conEmpresas': iso not in SIN_EMPRESAS, 'productos': productos,
        }
        salida = DATOS / f'exportaciones-{iso}.json'
        salida.write_text(json.dumps(datos, ensure_ascii=False, separators=(',', ':')), encoding='utf-8')
        print(salida.name, len(productos), 'productos', sum(len(p['porDestino']) for p in productos), 'destinos con empresas')


if __name__ == '__main__':
    main()
