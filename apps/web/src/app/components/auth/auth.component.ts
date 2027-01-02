// Importamos las herramientas básicas de Angular:
// - Component: para indicar que esta clase es un componente visual.
// - signal: para crear variables reactivas (cuando cambian, el HTML se actualiza solo).
// - computed: para crear valores calculados a partir de otros (como un getter automático).
// - NUEVO: input/output: para recibir datos de App y avisarle de lo que hace el usuario.
// - NUEVO: linkedSignal: un signal que se reinicia cuando cambia el valor del que depende.
import { Component, computed, input, linkedSignal, output, signal } from '@angular/core';

// Importamos una utilidad de Angular para cargar imágenes y SVG de forma optimizada.
import { NgOptimizedImage } from '@angular/common';

// Creamos dos tipos personalizados (parecidos a un 'enum' en Java) para limitar los valores posibles:
// 'AuthMode' solo podrá valer 'login' o 'register'.
type AuthMode = 'login' | 'register';
// 'PreviewState' solo podrá tener uno de estos tres estados visuales.
type PreviewState = 'normal' | 'login-error' | 'register-error';

// NUEVO: lo que la pantalla envía a App al pulsar "Entrar" o "Crear cuenta".
export interface CredencialesForm {
  nombre: string;
  correo: string;
  contrasena: string;
}

// El decorador @Component (igual que una anotación @ en Java) configura esta pieza visual:
@Component({
  selector: 'app-auth',                  // Nombre de la etiqueta HTML que usaremos (<app-auth />).
  imports: [NgOptimizedImage],           // Utilidades que necesita el HTML de este componente.
  templateUrl: './auth.component.html',  // Archivo HTML que dibuja esta pantalla.
  styleUrl: './auth.component.css',      // Archivo CSS con los estilos exclusivos de esta pantalla.
})
// Definimos la clase del componente ('export' equivale a 'public' en Java).
export class AuthComponent {

  // --- ENTRADAS Y SALIDAS (NUEVO) ---
  // El error que ha devuelto la API (lo decide App); null = sin error.
  readonly serverError = input<'login-error' | 'register-error' | null>(null);

  // Avisan a App con lo que ha escrito el usuario. La pantalla no llama a la API.
  readonly login = output<CredencialesForm>();
  readonly register = output<CredencialesForm>();

  // --- ESTADO REACTIVO (Variables que controla la pantalla) ---
  // 'protected' permite que el HTML lea estas variables, pero ocultándolas hacia fuera.
  // 'readonly' evita reasignar la variable en sí (su valor interno se modifica con .set()).

  // NUEVO: lo que el usuario va escribiendo en el formulario.
  protected readonly nombre = signal('');
  protected readonly correo = signal('');
  protected readonly contrasena = signal('');

  // Guarda qué estado de error se está mostrando; arranca en 'normal'.
  // NUEVO: ahora empieza con el error que llega de la API, y se puede limpiar desde aquí.
  protected readonly previewState = linkedSignal<PreviewState>(() => this.serverError() ?? 'normal');

  // Guarda si el usuario está viendo el formulario de 'login' o de 'register'; arranca en 'login'.
  protected readonly mode = signal<AuthMode>('login');

  // --- PROPIEDADES CALCULADAS (Getters automáticos) ---
  // Se recalculan solas cada vez que cambia 'mode()' o 'previewState()'.
  // Nota: para leer el valor actual de un signal se usan paréntesis: this.mode().

  // Devuelve true si estamos en modo registro, o false si estamos en login.
  protected readonly isRegister = computed(() => this.mode() === 'register');

  // Devuelve true solo si está activo el error de login.
  protected readonly isLoginError = computed(
    () => this.previewState() === 'login-error',
  );

  // Devuelve true solo si está activo el error de registro.
  protected readonly isRegisterError = computed(
    () => this.previewState() === 'register-error',
  );

  // Calcula qué texto de error mostrar en pantalla (o null si no hay error):
  protected readonly errorMessage = computed(() => {
    if (this.isLoginError()) {
      // NUEVO: no decimos si falla el correo o la contraseña, para no revelar qué correos existen.
      return 'Correo o contraseña incorrectos';
    }

    // Operador ternario igual que en Java: condición ? valorSiTrue : valorSiFalse
    return this.isRegisterError() ? 'No se ha podido crear la cuenta (¿el usuario ya existe?)' : null;
  });

  // --- MÉTODOS (Acciones que se ejecutan al hacer clic en botones o enlaces) ---

  // NUEVO: saca el texto escrito en un campo del formulario.
  protected valor(evento: Event): string {
    return (evento.target as HTMLInputElement).value;
  }

  // NUEVO: se ejecuta al pulsar "Entrar" / "Crear cuenta" (o Enter en la contraseña).
  protected enviar(): void {
    const datos = { nombre: this.nombre(), correo: this.correo().trim(), contrasena: this.contrasena() };
    this.previewState.set('normal'); // Limpia el error anterior mientras se vuelve a intentar.
    if (this.isRegister()) {
      this.register.emit(datos);
    } else {
      this.login.emit(datos);
    }
  }

  // Se ejecuta al hacer clic en los enlaces "Crear cuenta" o "Iniciar sesión":
  protected switchMode(mode: AuthMode): void {
    this.previewState.set('normal'); // Limpia cualquier mensaje de error previo.
    this.mode.set(mode);             // Cambia entre el formulario de login y el de registro.
  }
}
