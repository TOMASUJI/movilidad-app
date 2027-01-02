import { TestBed } from '@angular/core/testing';
import { vi } from 'vitest';
import { App } from './app';
import { TokenService } from './api/token.service';
import { TrazoApi } from './api/trazo-api.service';
import type { Lugar, RutaCalculada, Usuario } from './api/api.models';

// Datos de prueba
const ANA: Usuario = {
  id: 'u1',
  correo: 'ana@trazo.es',
  nombre: 'Ana',
  telefono: null,
  ciudad: 'Castellón',
  idVehiculoDefecto: null,
  tipoRutaDefecto: null,
};
const CASA: Lugar = { id: 'l1', nombre: 'C/ Mayor, 1', latitud: 39.98, longitud: -0.05, alias: 'Casa', favorito: false };
const TRABAJO: Lugar = { id: 'l2', nombre: 'UJI', latitud: 39.99, longitud: -0.07, alias: 'Trabajo', favorito: false };
const RUTA: RutaCalculada = {
  distanciaKm: 4.2,
  duracionMinutos: 11,
  trayecto: { type: 'LineString', coordinates: [[-0.05, 39.98], [-0.07, 39.99]] },
};

// Mock de TrazoApi: la App se prueba sin servidor, como con Mockito en Java
function apiFalsa() {
  return {
    iniciarSesion: vi.fn().mockResolvedValue({ token: 'tok' }),
    yo: vi.fn().mockResolvedValue(ANA),
    vehiculos: vi.fn().mockRejectedValue(new Error('404')), // sin vehículos: la API responde 404
    lugares: vi.fn().mockResolvedValue([CASA, TRABAJO]),
    rutas: vi.fn().mockResolvedValue([]),
    calcularRuta: vi.fn().mockResolvedValue(RUTA),
    coste: vi.fn().mockResolvedValue({ valor: 95, unidad: 'kcal', tipo: 'CALORIAS' }),
  };
}

describe('App', () => {
  let api: ReturnType<typeof apiFalsa>;

  beforeEach(async () => {
    api = apiFalsa();
    await TestBed.configureTestingModule({
      imports: [App],
      providers: [{ provide: TrazoApi, useValue: api }],
    }).compileComponents();
    TestBed.inject(TokenService).borrar();
  });

  async function pintar(fixture: ReturnType<typeof TestBed.createComponent<App>>): Promise<HTMLElement> {
    fixture.detectChanges();
    await new Promise((fin) => setTimeout(fin)); // deja terminar las respuestas (falsas) de la API
    fixture.detectChanges();
    return fixture.nativeElement as HTMLElement;
  }

  it('sin sesión muestra el acceso', async () => {
    const compiled = await pintar(TestBed.createComponent(App));

    expect(compiled.querySelector('app-auth')).not.toBeNull();
    expect(compiled.querySelector('app-explore')).toBeNull();
  });

  it('al iniciar sesión carga los datos del usuario y muestra Explorar', async () => {
    const fixture = TestBed.createComponent(App);
    let compiled = await pintar(fixture);

    const correo = compiled.querySelector<HTMLInputElement>('#auth-email')!;
    correo.value = 'ana@trazo.es';
    correo.dispatchEvent(new Event('input'));
    const contrasena = compiled.querySelector<HTMLInputElement>('#auth-password')!;
    contrasena.value = 'Secreta1';
    contrasena.dispatchEvent(new Event('input'));
    compiled.querySelector<HTMLButtonElement>('.submit-button')?.click();
    compiled = await pintar(fixture);

    expect(api.iniciarSesion).toHaveBeenCalledWith('ana@trazo.es', 'Secreta1');
    expect(compiled.querySelector('app-explore')).not.toBeNull();
    expect(compiled.textContent).toContain('Hola, Ana.');
    expect(api.lugares).toHaveBeenCalled(); // también ha cargado sus lugares
  });

    it('elige origen y destino en el buscador y calcula la ruta en bici', async () => {
    TestBed.inject(TokenService).guardar('tok'); // ya tenía sesión
    const fixture = TestBed.createComponent(App);
    let compiled = await pintar(fixture);

    // Origen: se abre el buscador y se elige el lugar guardado "Casa"
    compiled.querySelectorAll<HTMLButtonElement>('.journey-location')[0].click();
    compiled = await pintar(fixture);
    elegirOpcion(compiled, 'Casa');
    compiled = await pintar(fixture);

    // Destino: igual, con "Trabajo"
    compiled.querySelectorAll<HTMLButtonElement>('.journey-location')[1].click();
    compiled = await pintar(fixture);
    elegirOpcion(compiled, 'Trabajo');
    compiled = await pintar(fixture);

    compiled.querySelector<HTMLButtonElement>('.transport-option:nth-child(2)')?.click(); // Bici
    compiled.querySelector<HTMLButtonElement>('.route-card__search')?.click();
    compiled = await pintar(fixture);

    expect(api.calcularRuta).toHaveBeenCalledWith(
      { nombre: 'Casa', latitud: 39.98, longitud: -0.05, idLugar: 'l1' },
      { nombre: 'Trabajo', latitud: 39.99, longitud: -0.07, idLugar: 'l2' },
      'BICICLETA',
      'RAPIDA',
      undefined,
    );
    expect(compiled.querySelector('app-routes')).not.toBeNull();
    expect(compiled.textContent).toContain('11 min');
    expect(compiled.textContent).toContain('95 kcal');
  });
});

// Pulsa la opción del buscador que contiene ese texto
function elegirOpcion(compiled: HTMLElement, texto: string): void {
  const opcion = Array.from(compiled.querySelectorAll<HTMLButtonElement>('.buscador__opcion')).find((boton) =>
    boton.textContent?.includes(texto),
  );
  opcion?.click();
}

