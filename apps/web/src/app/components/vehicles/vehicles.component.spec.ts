import { TestBed } from '@angular/core/testing';
import { VehiclesComponent } from './vehicles.component';
import type { VehicleFormData } from './vehicles.models';

describe('VehiclesComponent', () => {
  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [VehiclesComponent],
    }).compileComponents();
  });

  it('renders the add form and emits its data and back action', () => {
    const fixture = TestBed.createComponent(VehiclesComponent);
    let savedVehicle: VehicleFormData | undefined;
    let backRequested = false;
    fixture.componentInstance.saveVehicle.subscribe((vehicle) => (savedVehicle = vehicle));
    fixture.componentInstance.back.subscribe(() => {
      backRequested = true;
    });
    fixture.detectChanges();
    const compiled = fixture.nativeElement as HTMLElement;

    expect(compiled.textContent).toContain('Añadir vehículo');
    expect(compiled.textContent).toContain('Este vehículo ya está registrado');
    expect(compiled.querySelector<HTMLInputElement>('input[name="vehiclePlate"]')?.value).toBe(
      '1234QWR',
    );

    compiled.querySelector<HTMLButtonElement>('.vehicles-form .button-primary')?.click();
    compiled.querySelector<HTMLButtonElement>('.vehicles-back-link')?.click();

    expect(savedVehicle?.brand).toBe('Toyota');
    expect(savedVehicle?.avgConsumption).toBe('6,0');
    expect(backRequested).toBe(true);
  });

  it('previews edit and active-route deletion error actions', () => {
    const fixture = TestBed.createComponent(VehiclesComponent);
    let deletedVehicle: VehicleFormData | undefined;
    let routeRequested = false;
    fixture.componentRef.setInput('initialMode', 'edit');
    fixture.componentInstance.deleteVehicle.subscribe((vehicle) => (deletedVehicle = vehicle));
    fixture.componentInstance.viewActiveRoute.subscribe(() => {
      routeRequested = true;
    });
    fixture.detectChanges();
    const compiled = fixture.nativeElement as HTMLElement;

    expect(compiled.textContent).toContain('Editar vehículo');
    expect(compiled.textContent).toContain('Toyota Yaris');
    expect(compiled.textContent).toContain('1234QWR');
    expect(compiled.querySelector<HTMLInputElement>('input[name="vehiclePlate"]')?.value).toBe(
      '1234QWS',
    );

    compiled.querySelector<HTMLButtonElement>('.vehicles-delete-link')?.click();
    fixture.detectChanges();

    expect(deletedVehicle?.plate).toBe('1234QWR');
    expect(compiled.textContent).toContain('No se puede eliminar');
    expect(compiled.textContent).toContain('Casa → Trabajo · Ruta activa');
    compiled.querySelector<HTMLButtonElement>('.vehicles-modal__route')?.click();

    expect(routeRequested).toBe(true);
  });
});
