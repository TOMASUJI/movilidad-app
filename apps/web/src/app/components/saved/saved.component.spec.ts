import { TestBed } from '@angular/core/testing';
import { SavedComponent } from './saved.component';
import type { SavedPlace, SavedRoute } from './saved.models';

describe('SavedComponent', () => {
  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [SavedComponent],
    }).compileComponents();
  });

  it('filters places and routes and emits the selected items', () => {
    const fixture = TestBed.createComponent(SavedComponent);
    const selectedPlaces: SavedPlace[] = [];
    const selectedRoutes: SavedRoute[] = [];
    const deletedPlaces: SavedPlace[] = [];
    const deletedRoutes: SavedRoute[] = [];
    fixture.componentInstance.selectPlace.subscribe((place) =>
      selectedPlaces.push(place),
    );
    fixture.componentInstance.selectRoute.subscribe((route) =>
      selectedRoutes.push(route),
    );
    fixture.componentInstance.deletePlace.subscribe((place) =>
      deletedPlaces.push(place),
    );
    fixture.componentInstance.deleteRoute.subscribe((route) =>
      deletedRoutes.push(route),
    );
    fixture.detectChanges();
    const compiled = fixture.nativeElement as HTMLElement;

    expect(compiled.textContent).toContain('Todos · 5');
    compiled
      .querySelector<HTMLButtonElement>('.saved-filter:nth-child(3)')
      ?.click();
    fixture.detectChanges();

    expect(compiled.textContent).toContain('Tus rutas habituales');
    expect(compiled.textContent).not.toContain('Tus lugares');
    compiled.querySelector<HTMLButtonElement>('.saved-route__main')?.click();
    compiled.querySelector<HTMLButtonElement>('.saved-route__delete')?.click();
    fixture.detectChanges();
    expect(selectedRoutes[0]?.origin).toBe('Casa');
    expect(deletedRoutes[0]?.id).toBe('home-work');

    compiled
      .querySelector<HTMLButtonElement>('.saved-filter:nth-child(2)')
      ?.click();
    fixture.detectChanges();
    compiled.querySelector<HTMLButtonElement>('.saved-place__main')?.click();
    compiled.querySelector<HTMLButtonElement>('.saved-place__delete')?.click();
    expect(selectedPlaces[0]?.name).toBe('Casa');
    expect(deletedPlaces[0]?.id).toBe('home');
  });

  it('previews error, success, and empty states with their actions', () => {
    const fixture = TestBed.createComponent(SavedComponent);
    let addRequested = false;
    let exploreRequested = false;
    let deleteRequested = false;
    fixture.componentInstance.addPlace.subscribe(() => {
      addRequested = true;
    });
    fixture.componentInstance.exploreMap.subscribe(() => {
      exploreRequested = true;
    });
    fixture.componentInstance.deletePlace.subscribe(() => {
      deleteRequested = true;
    });
    fixture.detectChanges();
    const compiled = fixture.nativeElement as HTMLElement;
    const stateButtons = compiled.querySelectorAll<HTMLButtonElement>(
      '.saved-preview button',
    );

    stateButtons.item(1).click();
    fixture.detectChanges();
    expect(compiled.textContent).toContain(
      'No se puede eliminar un lugar en uso actualmente',
    );
    compiled.querySelector<HTMLButtonElement>('.saved-place__delete')?.click();
    expect(deleteRequested).toBe(true);

    stateButtons.item(2).click();
    fixture.detectChanges();
    expect(compiled.textContent).toContain('Alias asignado con éxito');

    stateButtons.item(3).click();
    fixture.detectChanges();
    expect(compiled.textContent).toContain('Todos · 0');
    expect(compiled.textContent).toContain('No tienes lugares guardados');
    compiled.querySelector<HTMLButtonElement>('.saved-header__add')?.click();
    compiled.querySelector<HTMLButtonElement>('.button-primary')?.click();
    expect(addRequested).toBe(true);
    expect(exploreRequested).toBe(true);
  });
});
