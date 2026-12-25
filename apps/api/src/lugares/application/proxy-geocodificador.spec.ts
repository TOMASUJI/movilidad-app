import { describe, expect, it, vi } from 'vitest';
import type { DatosLugar } from '../domain/lugar.js';
import type { Geocodificador } from './ports/geocodificador.js';
import { ProxyGeocodificador } from './proxy-geocodificador.js';
import { GeocodingUnavailableException } from '../domain/excepciones.js';

const alcala: DatosLugar = { nombre: 'Calle de Alcalá 1, Madrid', latitud: 40.4172, longitud: -3.7022 };


describe('ProxyGeocodificador', () => {
  it('busca un topónimo en el geocodificador solo la primera vez', async () => {
    const buscar = vi.fn<Geocodificador['buscar']>().mockResolvedValue(alcala);
    const proxy = new ProxyGeocodificador({ buscar });

    const primera = await proxy.buscar('Calle de Alcalá 1, Madrid');
    const segunda = await proxy.buscar('Calle de Alcalá 1, Madrid');

    expect(primera).toEqual(alcala);
    expect(segunda).toEqual(alcala);
    expect(buscar).toHaveBeenCalledTimes(1);
  });

  it('trata como el mismo topónimo aunque cambien las mayúsculas o los espacios de los extremos', async () => {
    const buscar = vi.fn<Geocodificador['buscar']>().mockResolvedValue(alcala);
    const proxy = new ProxyGeocodificador({ buscar });

    await proxy.buscar('Calle de Alcalá 1, Madrid');
    await proxy.buscar('  calle de alcalá 1, madrid ');

    expect(buscar).toHaveBeenCalledTimes(1);
  });

  it('recuerda también que un topónimo no existe', async () => {
    const buscar = vi.fn<Geocodificador['buscar']>().mockResolvedValue(null);
    const proxy = new ProxyGeocodificador({ buscar });

    await expect(proxy.buscar('Qwzxkvbnmpl')).resolves.toBeNull();
    await expect(proxy.buscar('Qwzxkvbnmpl')).resolves.toBeNull();
    expect(buscar).toHaveBeenCalledTimes(1);
  });

  it('no guarda los errores: si el geocodificador falla, el siguiente intento vuelve a preguntar', async () => {
    const buscar = vi
      .fn<Geocodificador['buscar']>()
      .mockRejectedValueOnce(new GeocodingUnavailableException())
      .mockResolvedValue(alcala);
    const proxy = new ProxyGeocodificador({ buscar });

    await expect(proxy.buscar('Calle de Alcalá 1, Madrid')).rejects.toThrow(GeocodingUnavailableException);
    await expect(proxy.buscar('Calle de Alcalá 1, Madrid')).resolves.toEqual(alcala);
    expect(buscar).toHaveBeenCalledTimes(2);
  });
});
