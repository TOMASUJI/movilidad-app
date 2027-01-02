import { TestBed } from '@angular/core/testing';
import { ProfileComponent } from './profile.component';
import { SAMPLE_VEHICLES, type UserPreferences, type UserProfile } from './profile.models';

describe('ProfileComponent', () => {
  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [ProfileComponent],
    }).compileComponents();
  });

  it('switches between vehicles and preferences and emits preference changes', () => {
    const fixture = TestBed.createComponent(ProfileComponent);
    let savedPreferences: UserPreferences | undefined;
    fixture.componentInstance.savePreferences.subscribe(
      (preferences) => (savedPreferences = preferences),
    );
    fixture.detectChanges();
    const compiled = fixture.nativeElement as HTMLElement;

    expect(compiled.textContent).toContain('Toyota Yaris');
    compiled.querySelector<HTMLButtonElement>('.tabs button:nth-child(2)')?.click();
    fixture.detectChanges();

    expect(compiled.textContent).toContain('Priorizar rutas eco');
    compiled.querySelector<HTMLButtonElement>('[role="switch"]')?.click();
    compiled.querySelector<HTMLButtonElement>('.content .button-primary')?.click();

    expect(savedPreferences?.prioritizeEco).toBe(false);
  });

  it('edits profile details and emits logout and account deletion requests', () => {
    const fixture = TestBed.createComponent(ProfileComponent);
    let savedProfile: UserProfile | undefined;
    let logoutRequested = false;
    let deletionRequested = false;
    fixture.componentInstance.saveProfile.subscribe((profile) => (savedProfile = profile));
    fixture.componentInstance.logout.subscribe(() => {
      logoutRequested = true;
    });
    fixture.componentInstance.deleteAccount.subscribe(() => {
      deletionRequested = true;
    });
    fixture.detectChanges();
    const compiled = fixture.nativeElement as HTMLElement;

    compiled.querySelector<HTMLButtonElement>('[aria-label="Editar perfil"]')?.click();
    fixture.detectChanges();
    const nameInput = compiled.querySelector<HTMLInputElement>('input[name="profileName"]');
    if (!nameInput) {
      throw new Error('Name field was not rendered');
    }
    nameInput.value = 'Ana Pérez';
    nameInput.dispatchEvent(new Event('input', { bubbles: true }));
    fixture.detectChanges();
    compiled.querySelector<HTMLButtonElement>('.edit .button-primary')?.click();

    expect(savedProfile?.name).toBe('Ana Pérez');
    compiled.querySelector<HTMLButtonElement>('[aria-label="Volver al perfil"]')?.click();
    fixture.detectChanges();
    compiled.querySelector<HTMLButtonElement>('.account button')?.click();
    fixture.detectChanges();
    expect(logoutRequested).toBe(true);
    fixture.componentRef.setInput('state', 'logout-error'); // la API lo ha rechazado
    fixture.detectChanges();
    expect(compiled.textContent).toContain('No puedes cerrar sesión');

    compiled.querySelector<HTMLButtonElement>('.modal .button-primary')?.click();
    fixture.detectChanges();
    compiled.querySelector<HTMLButtonElement>('.account button:last-child')?.click();
    fixture.detectChanges();
    expect(deletionRequested).toBe(true);
    fixture.componentRef.setInput('state', 'delete-account-error');
    fixture.detectChanges();
    expect(compiled.textContent).toContain('No puedes eliminar la cuenta');
  });

  it('previews the empty-vehicle state and emits vehicle actions', () => {
    const fixture = TestBed.createComponent(ProfileComponent);
    let addRequested = false;
    let editedVehicle: string | undefined;
    fixture.componentRef.setInput('vehicles', []);
    fixture.componentRef.setInput('state', 'vehicles-empty');
    fixture.componentInstance.addVehicle.subscribe(() => {
      addRequested = true;
    });
    fixture.componentInstance.editVehicle.subscribe((vehicle) => (editedVehicle = vehicle.id));
    fixture.detectChanges();
    const compiled = fixture.nativeElement as HTMLElement;

    expect(compiled.textContent).toContain('No hay vehículos registrados');
    compiled.querySelector<HTMLButtonElement>('.empty .button-primary')?.click();
    expect(addRequested).toBe(true);

    fixture.componentRef.setInput('vehicles', SAMPLE_VEHICLES);
    fixture.componentRef.setInput('state', 'vehicles');
    fixture.detectChanges();
    compiled.querySelector<HTMLButtonElement>('[aria-label="Editar Toyota Yaris"]')?.click();
    expect(editedVehicle).toBe('toyota-yaris');
  });
});
