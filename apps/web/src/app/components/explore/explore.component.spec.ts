import { TestBed } from '@angular/core/testing';
import { ExploreComponent } from './explore.component';

describe('ExploreComponent', () => {
  beforeEach(async () => {
    await TestBed.configureTestingModule({ imports: [ExploreComponent] }).compileComponents();
  });

  it('ofrece los lugares del usuario como origen y destino', () => {
    const fixture = TestBed.createComponent(ExploreComponent);
    fixture.componentRef.setInput('places', [
      { id: 'a', name: 'Casa' },
      { id: 'b', name: 'Trabajo' },
    ]);
    fixture.componentRef.setInput('originId', 'a');
    fixture.componentRef.setInput('destinationId', 'b');
    const destinos: string[] = [];
    fixture.componentInstance.destinationChange.subscribe((id) => destinos.push(id));
    fixture.detectChanges();
    const selects = (fixture.nativeElement as HTMLElement).querySelectorAll('select');

    expect(selects[0].selectedOptions[0].textContent).toContain('Casa');
    expect(selects[1].selectedOptions[0].textContent).toContain('Trabajo');

    selects[1].value = 'a';
    selects[1].dispatchEvent(new Event('change'));
    expect(destinos).toEqual(['a']);
  });

  it('añade un lugar por su nombre y solo muestra el error si lo hay', () => {
    const fixture = TestBed.createComponent(ExploreComponent);
    fixture.componentRef.setInput('state', 'not-found');
    const nombres: string[] = [];
    fixture.componentInstance.addPlaceByName.subscribe((nombre) => nombres.push(nombre));
    fixture.detectChanges();
    const compiled = fixture.nativeElement as HTMLElement;
    expect(compiled.querySelector('.add-place-card__error')).toBeNull();

    const buscador = compiled.querySelector<HTMLInputElement>('#explore-search-place')!;
    buscador.value = 'Castellón';
    buscador.dispatchEvent(new Event('input'));
    compiled.querySelector<HTMLButtonElement>('.validate-coordinates')?.click();
    expect(nombres).toEqual(['Castellón']);

    fixture.componentRef.setInput('placeError', 'No se ha encontrado ningún lugar con ese topónimo.');
    fixture.detectChanges();
    expect(compiled.textContent).toContain('No se ha encontrado ningún lugar con ese topónimo.');
  });
});
