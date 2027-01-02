// es el espejo de los controladores de la API, con un método por URL. Es el único sitio del frontend que sabe que existe HTTP.


import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { firstValueFrom, type Observable } from 'rxjs';
import type {
  Coste,
  DatosVehiculo,
  Lugar,
  ModoTransporte,
  Ruta,
  RutaCalculada,
  TipoRuta,
  Usuario,
  Vehiculo,
} from './api.models';

// Todas las llamadas a la API en un único sitio. Los componentes nunca usan HttpClient directamente.
// firstValueFrom convierte la respuesta en una Promise para poder usar async/await.
@Injectable({ providedIn: 'root' })
export class TrazoApi {
  private readonly http = inject(HttpClient);

  // ---- Usuarios y sesión ----
  registrar(correo: string, contrasena: string): Promise<Usuario> {
    return this.pedir(this.http.post<Usuario>('/api/usuarios', { correo, contrasena }));
  }

  iniciarSesion(correo: string, contrasena: string): Promise<{ token: string }> {
    return this.pedir(this.http.post<{ token: string }>('/api/usuarios/sesion', { correo, contrasena }));
  }

  cerrarSesion(): Promise<void> {
    return this.pedir(this.http.delete<void>('/api/usuarios/sesion'));
  }

  yo(): Promise<Usuario> {
    return this.pedir(this.http.get<Usuario>('/api/usuarios/yo'));
  }

  modificarCuenta(datos: Partial<Pick<Usuario, 'nombre' | 'correo' | 'telefono' | 'ciudad'>>): Promise<Usuario> {
    return this.pedir(this.http.patch<Usuario>('/api/usuarios/yo', datos));
  }

  eliminarCuenta(): Promise<void> {
    return this.pedir(this.http.delete<void>('/api/usuarios/yo'));
  }

  // ---- Vehículos ----
  vehiculos(): Promise<Vehiculo[]> {
    return this.pedir(this.http.get<Vehiculo[]>('/api/vehiculos'));
  }

  altaVehiculo(datos: DatosVehiculo): Promise<Vehiculo> {
    return this.pedir(this.http.post<Vehiculo>('/api/vehiculos', datos));
  }

  modificarVehiculo(id: string, cambios: Partial<DatosVehiculo>): Promise<Vehiculo> {
    return this.pedir(this.http.patch<Vehiculo>(`/api/vehiculos/${id}`, cambios));
  }

  eliminarVehiculo(id: string): Promise<void> {
    return this.pedir(this.http.delete<void>(`/api/vehiculos/${id}`));
  }

  // ---- Lugares ----
  lugares(): Promise<Lugar[]> {
    return this.pedir(this.http.get<Lugar[]>('/api/lugares'));
  }

  altaLugarPorToponimo(toponimo: string): Promise<Lugar> {
    return this.pedir(this.http.post<Lugar>('/api/lugares', { toponimo }));
  }

  altaLugarPorCoordenadas(latitud: number, longitud: number): Promise<Lugar> {
    return this.pedir(this.http.post<Lugar>('/api/lugares', { latitud, longitud }));
  }

  eliminarLugar(id: string): Promise<void> {
    return this.pedir(this.http.delete<void>(`/api/lugares/${id}`));
  }

  // ---- Rutas ----
  calcularRuta(idOrigen: string, idDestino: string, modo: ModoTransporte, tipo: TipoRuta, idVehiculo?: string): Promise<RutaCalculada> {
    return this.pedir(
      this.http.post<RutaCalculada>('/api/rutas/calcular', {
        origen: { tipo: 'lugar', idLugar: idOrigen },
        destino: { tipo: 'lugar', idLugar: idDestino },
        modo,
        tipo,
        idVehiculo,
      }),
    );
  }

  coste(ruta: RutaCalculada, modo: ModoTransporte, idVehiculo?: string): Promise<Coste> {
    const { distanciaKm, duracionMinutos } = ruta;
    return this.pedir(this.http.post<Coste>('/api/rutas/coste', { distanciaKm, duracionMinutos, modo, idVehiculo }));
  }

  guardarRuta(datos: Omit<Ruta, 'id' | 'coste'> & { idVehiculo?: string; coste?: number }): Promise<Ruta> {
    return this.pedir(this.http.post<Ruta>('/api/rutas', datos));
  }

  rutas(): Promise<Ruta[]> {
    return this.pedir(this.http.get<Ruta[]>('/api/rutas'));
  }

  eliminarRuta(id: string): Promise<void> {
    return this.pedir(this.http.delete<void>(`/api/rutas/${id}`));
  }

  // ---- Preferencias ----
  vehiculoPorDefecto(idVehiculo: string): Promise<{ idVehiculoDefecto: string | null }> {
    return this.pedir(this.http.put<{ idVehiculoDefecto: string | null }>('/api/preferencias/vehiculo', { idVehiculo }));
  }

  tipoRutaPorDefecto(tipo: TipoRuta): Promise<{ tipoRutaDefecto: TipoRuta | null }> {
    return this.pedir(this.http.put<{ tipoRutaDefecto: TipoRuta | null }>('/api/preferencias/tipo-ruta', { tipo }));
  }

  private pedir<T>(peticion: Observable<T>): Promise<T> {
    return firstValueFrom(peticion);
  }
}
