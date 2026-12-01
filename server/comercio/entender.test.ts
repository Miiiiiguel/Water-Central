import { describe, expect, it } from 'vitest';
import { armarVocabulario, distancia, entenderConsulta, sonido } from './entender';
import { buscarComercio } from './base';

const v = armarVocabulario(['Colombia colombiano Ecuador ecuatoriano México mexicano Perú Alemania China Japón Holanda Costa Rica Estados Unidos',
  'café camarón camarones aguacate arándanos flores calzado juguetes tequila', 'exporta exportadores importa importadores destino']);

describe('entender la consulta', () => {
  it('suena igual, se escribe igual', () => {
    expect(sonido('kamaron')).toBe(sonido('camaron'));
    expect(sonido('aguakate')).toBe(sonido('aguacate'));
    expect(sonido('harandanos')).toBe(sonido('arandanos'));
    expect(sonido('calsado')).toBe(sonido('calzado'));
    expect(sonido('brazil')).toBe(sonido('brasil'));
    expect(distancia('alemnia', 'alemania')).toBe(1);
    expect(distancia('ecaudor', 'ecuador')).toBe(1);
  });

  it('corrige abreviaturas, faltas y relleno', () => {
    expect(entenderConsulta('hola kiero saber kien esporta kamaron d ecuador pa china porfa', v)).toBe('quien exporta camaron de ecuador para china');
    expect(entenderConsulta('Café de Colonbia a Alemnia!!', v)).toBe('cafe de colombia a alemania');
    expect(entenderConsulta('aguakate mexicano pa japon', v)).toBe('aguacate mexicano para japon');
    expect(entenderConsulta('q paises le compran cafeee a colombia', v)).toBe('que paises le compran cafe a colombia');
    expect(entenderConsulta('tekila d mexico a EE.UU.', v)).toBe('tequila de mexico a eeuu');
    expect(entenderConsulta('flores pa costarica', v)).toBe('flores para costa rica');
  });

  it('no toca lo que ya está bien ni adivina palabras cortas', () => {
    expect(entenderConsulta('pero el cafe de peru', v)).toBe('pero el cafe de peru');
    expect(entenderConsulta('pera de colombia', v)).toBe('pera de colombia');
    expect(entenderConsulta('cosa rara', v)).toBe('cosa rara');
  });

  it('con los datos reales, la búsqueda entiende frases con errores', () => {
    const r = buscarComercio('hola kiero saber kien esporta kamaron d ecuador pa china porfa');
    expect(r.summary).toContain('de Ecuador a China');
    expect(buscarComercio('cafe de colonbia a alemnia').summary).toContain('café de Colombia a Alemania');
    expect(buscarComercio('aguakate mexicano a japon').summary).toContain('aguacate de México a Japón');
    expect(buscarComercio('kienes inportan calsado de china en mexico').summary).toContain('calzado de China a México');
    expect(buscarComercio('q paises le compran cacao a ecuador').summary).toContain('A dónde exporta Ecuador cacao');
    expect(buscarComercio('proveedores de ropa pa peru').summary).toContain('importa Perú ropa');
    // Bien escrita, se repite con sus tildes.
    expect(buscarComercio('café colombia').summary).toContain('café');
  });
});
