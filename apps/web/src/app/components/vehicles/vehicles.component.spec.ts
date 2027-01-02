import { TestBed } from '@angular/core/testing';
import { VehiclesComponent } from './vehicles.component';
import type { VehicleFormData } from './vehicles.models';

describe('VehiclesComponent', () => {
  beforeEach(async () => {
    await TestBed.configureTestingModule({ imports: [VehiclesComponent] }).compileComponents();
  });

  it('envía los datos del formulario y solo muestra el error que le llega', () => {
    const fixture = TestBed.createComponent(VehiclesComponent);
    let guardado: VehicleFormData | undefined;
    fixture.componentInstance.saveVehicle.subscribe((vehiculo) => (guardado = vehiculo));
    fixture.detectChanges();
    const compiled = fixture.nativeElement as HTMLElement;
    expect(compiled.textContent).not.toContain('Este vehículo ya está registrado');

    const matricula = compiled.querySelector<HTMLInputElement>('input[name="vehiclePlate"]')!;
    matricula.value = '1234BCD';
    matricula.dispatchEvent(new Event('input'));
    compiled.querySelector<HTMLInputElement>('.vehicles-default input')?.click();
    compiled.querySelector<HTMLButtonElement>('.vehicles-form .button-primary')?.click();
    expect(guardado?.plate).toBe('1234BCD');
    expect(guardado?.isPrimary).toBe(false); // el ejemplo venía marcado y se ha desmarcado

    fixture.componentRef.setInput('errorMessage', 'Este vehículo ya está registrado');
    fixture.detectChanges();
    expect(compiled.textContent).toContain('Este vehículo ya está registrado');
  });

  it('si la API no deja borrar, muestra el aviso', () => {
    const fixture = TestBed.createComponent(VehiclesComponent);
    fixture.componentRef.setInput('initialMode', 'edit');
    let borrado = false;
    fixture.componentInstance.deleteVehicle.subscribe(() => (borrado = true));
    fixture.detectChanges();
    const compiled = fixture.nativeElement as HTMLElement;

    compiled.querySelector<HTMLButtonElement>('.vehicles-delete-link')?.click();
    expect(borrado).toBe(true);

    fixture.componentRef.setInput('deleteBlocked', true);
    fixture.detectChanges();
    expect(compiled.textContent).toContain('No se puede eliminar');
  });
});
