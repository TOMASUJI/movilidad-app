import { TestBed } from '@angular/core/testing';
import { App } from './app';

describe('App', () => {
  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [App],
    }).compileComponents();
  });

  it('should create the app', () => {
    const fixture = TestBed.createComponent(App);
    const app = fixture.componentInstance;
    expect(app).toBeTruthy();
  });

  it('should render the map, explore overlay, and bottom navigation', () => {
    const fixture = TestBed.createComponent(App);
    fixture.detectChanges();
    const compiled = fixture.nativeElement as HTMLElement;
    expect(
      compiled.querySelector('[aria-label="Mapa interactivo centrado en Madrid"]'),
    ).not.toBeNull();
    expect(compiled.querySelector('app-explore')).not.toBeNull();
    expect(compiled.querySelector('app-bottom-nav')).not.toBeNull();
  });

  it('should activate the routes tab when searching routes', () => {
    const fixture = TestBed.createComponent(App);
    fixture.detectChanges();
    const compiled = fixture.nativeElement as HTMLElement;

    compiled.querySelector<HTMLButtonElement>('.route-card__search')?.click();
    fixture.detectChanges();

    const activeTab = compiled.querySelector<HTMLButtonElement>(
      '.bottom-nav__tab[aria-pressed="true"]',
    );
    expect(activeTab?.textContent).toContain('Rutas');
    expect(compiled.querySelector('app-routes')).not.toBeNull();
    expect(compiled.querySelector('app-explore')).toBeNull();
  });

  it('returns to explore from the routes header', () => {
    const fixture = TestBed.createComponent(App);
    fixture.detectChanges();
    const compiled = fixture.nativeElement as HTMLElement;

    compiled.querySelector<HTMLButtonElement>('.route-card__search')?.click();
    fixture.detectChanges();
    compiled.querySelector<HTMLButtonElement>('[aria-label="Volver a explorar"]')?.click();
    fixture.detectChanges();

    expect(compiled.querySelector('app-routes')).toBeNull();
    expect(compiled.querySelector('app-explore')).not.toBeNull();
  });

  it('shows saved items without the map and returns to explore from its actions', () => {
    const fixture = TestBed.createComponent(App);
    fixture.detectChanges();
    const compiled = fixture.nativeElement as HTMLElement;
    const savedTab = Array.from(
      compiled.querySelectorAll<HTMLButtonElement>('.bottom-nav__tab'),
    ).find((tab) => tab.textContent?.includes('Guardados'));

    savedTab?.click();
    fixture.detectChanges();

    expect(compiled.querySelector('app-saved')).not.toBeNull();
    expect(compiled.querySelector('app-map-canvas')).toBeNull();
    expect(compiled.querySelector('app-explore')).toBeNull();

    compiled.querySelector<HTMLButtonElement>('.saved-header__add')?.click();
    fixture.detectChanges();

    expect(compiled.querySelector('app-saved')).toBeNull();
    expect(compiled.querySelector('app-explore')).not.toBeNull();
  });

  it('shows the profile without the map or explore overlay', () => {
    const fixture = TestBed.createComponent(App);
    fixture.detectChanges();
    const compiled = fixture.nativeElement as HTMLElement;
    const profileTab = Array.from(
      compiled.querySelectorAll<HTMLButtonElement>('.bottom-nav__tab'),
    ).find((tab) => tab.textContent?.includes('Perfil'));

    profileTab?.click();
    fixture.detectChanges();

    expect(compiled.querySelector('app-profile')).not.toBeNull();
    expect(compiled.querySelector('app-map-canvas')).toBeNull();
    expect(compiled.querySelector('app-explore')).toBeNull();
    expect(compiled.querySelector('app-routes')).toBeNull();
  });

  it('opens the vehicle editor from routes and returns to the profile', () => {
    const fixture = TestBed.createComponent(App);
    fixture.detectChanges();
    const compiled = fixture.nativeElement as HTMLElement;

    compiled.querySelector<HTMLButtonElement>('.route-card__search')?.click();
    fixture.detectChanges();
    compiled.querySelector<HTMLButtonElement>('.routes-preview__button:nth-child(3)')?.click();
    fixture.detectChanges();
    compiled.querySelector<HTMLButtonElement>('.button-primary')?.click();
    fixture.detectChanges();

    expect(compiled.querySelector('app-vehicles')).not.toBeNull();
    expect(compiled.querySelector('app-map-canvas')).toBeNull();
    expect(
      compiled.querySelector<HTMLButtonElement>('.bottom-nav__tab[aria-pressed="true"]')
        ?.textContent,
    ).toContain('Perfil');

    compiled.querySelector<HTMLButtonElement>('[aria-label="Volver a Mis vehículos"]')?.click();
    fixture.detectChanges();
    expect(compiled.querySelector('app-vehicles')).toBeNull();
    expect(compiled.querySelector('app-profile')).not.toBeNull();
  });

  it('opens add and edit vehicle forms from profile and views the active route', () => {
    const fixture = TestBed.createComponent(App);
    fixture.detectChanges();
    const compiled = fixture.nativeElement as HTMLElement;
    const profileTab = Array.from(
      compiled.querySelectorAll<HTMLButtonElement>('.bottom-nav__tab'),
    ).find((tab) => tab.textContent?.includes('Perfil'));

    profileTab?.click();
    fixture.detectChanges();
    compiled.querySelector<HTMLButtonElement>('.button-primary')?.click();
    fixture.detectChanges();
    expect(compiled.querySelector('app-vehicles h1')?.textContent).toContain('Añadir vehículo');

    compiled.querySelector<HTMLButtonElement>('[aria-label="Volver a Mis vehículos"]')?.click();
    fixture.detectChanges();
    compiled.querySelector<HTMLButtonElement>('[aria-label="Editar Toyota Yaris"]')?.click();
    fixture.detectChanges();
    expect(compiled.querySelector('app-vehicles h1')?.textContent).toContain('Editar vehículo');

    compiled.querySelector<HTMLButtonElement>('.vehicles-delete-link')?.click();
    fixture.detectChanges();
    compiled.querySelector<HTMLButtonElement>('.vehicles-modal__route')?.click();
    fixture.detectChanges();

    expect(compiled.querySelector('app-vehicles')).toBeNull();
    expect(compiled.querySelector('app-routes')).not.toBeNull();
    expect(
      compiled.querySelector<HTMLButtonElement>('.bottom-nav__tab[aria-pressed="true"]')
        ?.textContent,
    ).toContain('Rutas');
  });
});
