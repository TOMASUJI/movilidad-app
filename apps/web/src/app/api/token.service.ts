/*
al iniciar sesión, la API da un token, la "pulsera" de la sesión. Lo guardamos en dos sitios:

· En un signal: la app reacciona al instante. Si hay token, enseña las pantallas; si no, el login.
· En localStorage: si recargas la página, sigues dentro.

@Injectable({ providedIn: 'root' }): Angular crea una sola instancia para toda la app, como un
*/



import { Injectable, signal } from '@angular/core';

const CLAVE = 'trazo.token';

// Guarda el token de la sesión. Se conserva en el navegador (localStorage) para no perder
// la sesión al recargar la página.
@Injectable({ providedIn: 'root' })
export class TokenService {
  readonly token = signal<string | null>(leer());

  guardar(token: string): void {
    this.token.set(token);
    try {
      localStorage.setItem(CLAVE, token);
    } catch {
      // Sin localStorage (modo privado, pruebas): la sesión dura hasta recargar
    }
  }

  borrar(): void {
    this.token.set(null);
    try {
      localStorage.removeItem(CLAVE);
    } catch {
      // Igual que arriba
    }
  }
}

function leer(): string | null {
  try {
    return localStorage.getItem(CLAVE);
  } catch {
    return null;
  }
}
