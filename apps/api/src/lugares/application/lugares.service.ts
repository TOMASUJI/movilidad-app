// Servicio de lugares de interés: casos de uso de HU06 (alta por coordenadas), HU07 (alta por topónimo),
// HU08 (listar), HU09 (eliminar) y HU10 (alias).
// De momento es un ESQUELETO: cada historia implementará su método (ATDD: primero las pruebas en rojo).

// ###### BLOQUE 1 ###### Imports
import type { Coordenadas, Lugar } from '../domain/lugar.js';
import type { LugarRepository } from './ports/lugar.repository.js';
import type { Geocodificador } from './ports/geocodificador.js';
import type { SesionService } from '../../usuarios/application/sesion.service.js';
import type { RegistroProcesos } from '../../procesos/application/ports/registro-procesos.js';
import { CoordinatesOutOfBoundsException, InvalidCoordinatesException, NoPlacesOfInterestException, PlaceAlreadyAddedException, GeocodingUnavailableException, InvalidToponymException, PlaceInSavedRouteException, PlaceNotFoundException, UsingPlaceException, AliasAlreadyInUseException, InvalidAliasException} from '../domain/excepciones.js';

// ###### BLOQUE 2 ###### La clase
const LONGITUD_MAXIMA_ALIAS = 30;
const REGEX_ALIAS_VALIDO = /^[\p{L}\p{N}\s-]+$/u;
export class LugaresService {
  constructor(
    private readonly lugares: LugarRepository, // Para guardar y leer lugares
    private readonly sesion: SesionService, // El "portero": quién es el usuario de un token
    private readonly geocodificador: Geocodificador, // HU07: topónimo → coordenadas
    private readonly procesos: RegistroProcesos, // HU09: no borrar un lugar que se está usando
  ) {}

  // ###### BLOQUE 3 ###### Casos de uso (cada historia implementa el suyo)

  // HU06: da de alta un lugar a partir de sus coordenadas (o de un clic en el mapa)
  // nombre: opcional; si la web ya sabe cómo se llama el sitio (buscador o mapa), se guarda con ese nombre
  async darAltaPorCoordenadas(token: string, coordenadas: Coordenadas, nombre?: string): Promise<Lugar> {
    const usuario = await this.sesion.usuarioDeSesion(token);
    const idUsuario = usuario.id;

    // Verificamos si las coordenadas que se pasan son números
    if ( this.noSonCoordenadaNumero(coordenadas)) {
      throw new InvalidCoordinatesException();
    }

    // Verficamos si están dentro de los límites latitud [-90,90]
    // longitud [-180, 180]
    if (this.estanFueraDeLimites(coordenadas.latitud, coordenadas.longitud)) {
      throw new CoordinatesOutOfBoundsException();
    }

    // Verificamos si no se ha añadido anteriormente el lugar
    if (await this.lugares.buscarPorCoordenada(idUsuario, coordenadas) !== null) {
      throw new PlaceAlreadyAddedException();
    }

    return this.lugares.guardar(idUsuario, {
      nombre: nombre?.trim() || `${coordenadas.latitud}, ${coordenadas.longitud}`,
      latitud: coordenadas.latitud,
      longitud: coordenadas.longitud,
    });

  }

  private noSonCoordenadaNumero(coordenadas: Coordenadas): boolean{
    return (coordenadas == null || typeof coordenadas.latitud !== 'number' || !Number.isFinite(coordenadas.latitud) || typeof coordenadas.longitud !== 'number' || !Number.isFinite(coordenadas.longitud))
  }

  private estanFueraDeLimites(latitud: number, longitud: number): boolean {
    return latitud < -90 || latitud > 90 || longitud < -180 || longitud > 180
  }

  // HU07: da de alta un lugar a partir de su topónimo ("Parque de El Retiro")
  async darAltaPorToponimo(token: string, toponimo: string): Promise<Lugar> {
    // 1. Verificar sesión iniciada
    const usuario = await this.sesion.usuarioDeSesion(token);

    // 2. Validar que el topónimo no esté vacío
    if (typeof toponimo !== 'string' || toponimo.trim().length === 0) {
      throw new InvalidToponymException();
    }

    // 3. Buscar el topónimo en el geocodificador
    const datosLugar = await this.geocodificador.buscar(toponimo.trim());
    if (!datosLugar) {
      throw new InvalidToponymException();
    }

    // 4. Comprobar validez de las coordenadas devueltas
    if (
      this.noSonCoordenadaNumero(datosLugar) ||
      this.estanFueraDeLimites(datosLugar.latitud, datosLugar.longitud)
    ) {
      throw new InvalidToponymException();
    }

    // 5. Evitar duplicados
    const lugarExistente = await this.lugares.buscarPorCoordenada(usuario.id, {
      latitud: datosLugar.latitud,
      longitud: datosLugar.longitud,
    });
    if (lugarExistente !== null) {
      throw new PlaceAlreadyAddedException();
    }

    // 6. Guardar y devolver el nuevo lugar
    return this.lugares.guardar(usuario.id, {
      nombre: datosLugar.nombre,
      latitud: datosLugar.latitud,
      longitud: datosLugar.longitud,
    });
  }

  // HU08: lista los lugares del usuario logueado
  async listar(token: string): Promise<Lugar[]> {
    const usuario = await this.sesion.usuarioDeSesion(token); // 1. ¿quién es? (sin sesión → NotLoggedInUserException)
    const lugares = await this.lugares.listarDeUsuario(usuario.id); // 2. sus lugares

    if (lugares.length === 0) {
      throw new NoPlacesOfInterestException(); // 3. no tiene ninguno -> excepción
    }

    return lugares;
  }

  // HU09: elimina un lugar del usuario logueado si no se está usando
  async eliminarLugar(token: string, idLugar: string): Promise<void> {
    const usuario = await this.sesion.usuarioDeSesion(token);
    const lugar = await this.lugares.buscarPorId(idLugar);

    if (!lugar || lugar.idUsuario !== usuario.id) {
      throw new PlaceNotFoundException();
    }

    if (await this.procesos.lugarEnUso(idLugar, usuario.id)) {
      throw new UsingPlaceException();
    }

    if (await this.lugares.usadoEnRutaGuardada(idLugar)) {
      throw new PlaceInSavedRouteException();
    }

    await this.lugares.eliminar(idLugar);
  }

  // HU10: pone un alias ("Casa", "Trabajo") a un lugar del usuario logueado
  async asignarAlias(
    token: string,
    idLugar: string,
    alias: string | null,
  ): Promise<Lugar> {
    const usuario = await this.sesion.usuarioDeSesion(token);
    const lugar = await this.lugares.buscarPorId(idLugar);
    if (!lugar || lugar.idUsuario !== usuario.id) {
      throw new PlaceNotFoundException();
    }

    //Si llega null, se quita el alias conservando el resto de campos
    if (alias === null) {
      return this.lugares.actualizar({ ...lugar, alias: null });
    }

    //Validar formato y longitud del alias
    if (typeof alias !== 'string') {
      throw new InvalidAliasException();
    }

    const aliasLimpio = alias.trim();
    if (
      aliasLimpio.length === 0 ||
      aliasLimpio.length > LONGITUD_MAXIMA_ALIAS ||
      !REGEX_ALIAS_VALIDO.test(aliasLimpio)
    ) {
      throw new InvalidAliasException();
    }

    //Comprobar que no está repetido
    const lugaresUsuario = await this.lugares.listarDeUsuario(usuario.id);
    const aliasDuplicado = lugaresUsuario.some(
      (otro) =>
        otro.id !== lugar.id &&
        otro.alias !== null &&
        otro.alias.toLowerCase() === aliasLimpio.toLowerCase(),
    );
    if (aliasDuplicado) {
      throw new AliasAlreadyInUseException();
    }

    return this.lugares.actualizar({ ...lugar, alias: aliasLimpio });
  }

    // HU25: marca como favorito un lugar del usuario logueado, para que salga el primero al listar
  async marcarFavorito(token: string, idLugar: string): Promise<Lugar> {
    const usuario = await this.sesion.usuarioDeSesion(token);   // 1. ¿quién es? (sin sesión → NotLoggedInUserException)
    const lugar = await this.lugares.buscarPorId(idLugar);

    // 2. El lugar tiene que existir y ser suyo
    if (!lugar || lugar.idUsuario !== usuario.id) {
      throw new PlaceNotFoundException();
    }

    // 3. Lo guardamos como favorito
    return this.lugares.actualizar({ ...lugar, favorito: true });
  }

}
