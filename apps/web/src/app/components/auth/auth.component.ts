// Importamos las herramientas básicas de Angular:
// - Component: para indicar que esta clase es un componente visual.
// - signal: para crear variables reactivas (cuando cambian, el HTML se actualiza solo).
// - computed: para crear valores calculados a partir de otros (como un getter automático).
import { Component, computed, signal } from '@angular/core';

// Importamos una utilidad de Angular para cargar imágenes y SVG de forma optimizada.
import { NgOptimizedImage } from '@angular/common';

// Creamos dos tipos personalizados (parecidos a un 'enum' en Java) para limitar los valores posibles:
// 'AuthMode' solo podrá valer 'login' o 'register'.
type AuthMode = 'login' | 'register';
// 'PreviewState' solo podrá tener uno de estos tres estados visuales.
type PreviewState = 'normal' | 'login-error' | 'register-error';

// El decorador @Component (igual que una anotación @ en Java) configura esta pieza visual:
@Component({
  selector: 'app-auth',                  // Nombre de la etiqueta HTML que usaremos (<app-auth />).
  imports: [NgOptimizedImage],           // Utilidades que necesita el HTML de este componente.
  templateUrl: './auth.component.html',  // Archivo HTML que dibuja esta pantalla.
  styleUrl: './auth.component.css',      // Archivo CSS con los estilos exclusivos de esta pantalla.
})
// Definimos la clase del componente ('export' equivale a 'public' en Java).
export class AuthComponent {

  // --- ESTADO REACTIVO (Variables que controla la pantalla) ---
  // 'protected' permite que el HTML lea estas variables, pero ocultándolas hacia fuera.
  // 'readonly' evita reasignar la variable en sí (su valor interno se modifica con .set()).

  // Guarda qué estado estamos previsualizando; arranca en 'normal'.
  protected readonly previewState = signal<PreviewState>('normal');

  // Guarda si el usuario está viendo el formulario de 'login' o de 'register'; arranca en 'login'.
  protected readonly mode = signal<AuthMode>('login');

  // --- PROPIEDADES CALCULADAS (Getters automáticos) ---
  // Se recalculan solas cada vez que cambia 'mode()' o 'previewState()'.
  // Nota: para leer el valor actual de un signal se usan paréntesis: this.mode().

  // Devuelve true si estamos en modo registro, o false si estamos en login.
  protected readonly isRegister = computed(() => this.mode() === 'register');

  // Devuelve true solo si está activo el error de contraseña incorrecta.
  protected readonly isLoginError = computed(
    () => this.previewState() === 'login-error',
  );

  // Devuelve true solo si está activo el error de usuario ya existente.
  protected readonly isRegisterError = computed(
    () => this.previewState() === 'register-error',
  );

  // Calcula qué texto de error mostrar en pantalla (o null si no hay error):
  protected readonly errorMessage = computed(() => {
    if (this.isLoginError()) {
      return 'Contraseña incorrecta';
    }

    // Operador ternario igual que en Java: condición ? valorSiTrue : valorSiFalse
    return this.isRegisterError() ? 'El usuario ya existe' : null;
  });

  // --- MÉTODOS (Acciones que se ejecutan al hacer clic en botones o enlaces) ---

  // Se ejecuta al pulsar los botones superiores de "Vista previa de estados":
  protected selectPreviewState(state: PreviewState): void {
    this.previewState.set(state); // Actualiza el estado visual seleccionado.
    // Si elegimos 'register-error', cambia el formulario a 'register'; en los demás casos, a 'login'.
    this.mode.set(state === 'register-error' ? 'register' : 'login');
  }

  // Se ejecuta al hacer clic en los enlaces "Crear cuenta" o "Iniciar sesión":
  protected switchMode(mode: AuthMode): void {
    this.previewState.set('normal'); // Limpia cualquier mensaje de error previo.
    this.mode.set(mode);             // Cambia entre el formulario de login y el de registro.
  }
}