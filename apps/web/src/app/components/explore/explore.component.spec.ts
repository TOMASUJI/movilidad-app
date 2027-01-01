import { TestBed } from '@angular/core/testing';
import { ExploreComponent, type ExploreState } from './explore.component';

describe('ExploreComponent error previews', () => {
  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [ExploreComponent],
    }).compileComponents();
  });

  it('switches from not-found to invalid-coordinates and emits validation', () => {
    const fixture = TestBed.createComponent(ExploreComponent);
    const stateChanges: ExploreState[] = [];
    let validationRequested = false;
    fixture.componentInstance.stateChange.subscribe((state) => {
      stateChanges.push(state);
    });
    fixture.componentInstance.validateCoordinates.subscribe(() => {
      validationRequested = true;
    });
    fixture.detectChanges();
    const compiled = fixture.nativeElement as HTMLElement;

    compiled
      .querySelector<HTMLButtonElement>(
        '[aria-label="Estado lugar no encontrado"]',
      )
      ?.click();
    fixture.detectChanges();
    expect(
      compiled.querySelector<HTMLInputElement>('#explore-search-place')?.value,
    ).toBe('Higo');
    expect(compiled.textContent).toContain('Lugar no encontrado');

    compiled
      .querySelector<HTMLButtonElement>('.add-place-card__link')
      ?.click();
    fixture.detectChanges();
    expect(compiled.textContent).toContain('Coordenadas no válidas');
    expect(
      compiled.querySelectorAll('input[aria-invalid="true"]').length,
    ).toBe(2);
    expect(stateChanges).toEqual(['not-found', 'invalid-coords']);

    compiled
      .querySelector<HTMLButtonElement>('.validate-coordinates')
      ?.click();
    expect(validationRequested).toBe(true);
  });
});
