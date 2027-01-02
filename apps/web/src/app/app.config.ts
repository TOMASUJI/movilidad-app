// es la configuración global de la app


import { ApplicationConfig, provideBrowserGlobalErrorListeners } from '@angular/core';
import { provideHttpClient, withInterceptors } from '@angular/common/http';
import { tokenInterceptor } from './api/token.interceptor';

export const appConfig: ApplicationConfig = {
  providers: [
    provideBrowserGlobalErrorListeners(),
    // HttpClient para hablar con la API; el interceptor añade el token a cada petición
    provideHttpClient(withInterceptors([tokenInterceptor])),
  ],
};
