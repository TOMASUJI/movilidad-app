import { TestBed } from '@angular/core/testing';
import { ExploreComponent, type PlaceEndpoint } from './explore.component';

describe('ExploreComponent', () => {
  beforeEach(async () => {
    await TestBed.configureTestingModule({ imports: [ExploreComponent] }).compileComponents();
  });

  it('muestra el origen y el destino y avisa al pulsarlos para buscar', () => {
    const fixture = TestBed.createComponent(ExploreComponent);
    fixture.componentRef.setInput('originText', 'Mi ubicación');
    const pulsados: PlaceEndpoint[] = [];
    fixture.componentInstance.searchPlace.subscribe((cual) => pulsados.push(cual));
    fixture.detectChanges();
    const compiled = fixture.nativeElement as HTMLElement;
    const campos = compiled.querySelectorAll<HTMLButtonElement>('.journey-location');

    expect(campos[0].textContent).toContain('Mi ubicación');
    expect(campos[1].textContent).toContain('Buscar destino'); // sin destino todavía

    campos[0].click();
    campos[1].click();
    expect(pulsados).toEqual(['origen', 'destino']);
  });

  it('en la vista previa enseña el sitio y deja guardarlo o cancelar', () => {
    const fixture = TestBed.createComponent(ExploreComponent);
    fixture.componentRef.setInput('state', 'preview');
    fixture.componentRef.setInput('previewName', 'Castellón de la Plana, VC, España');
    let guardar = false;
    let cancelar = false;
    fixture.componentInstance.savePreview.subscribe(() => (guardar = true));
    fixture.componentInstance.cancelPreview.subscribe(() => (cancelar = true));
    fixture.detectChanges();
    const compiled = fixture.nativeElement as HTMLElement;

    expect(compiled.textContent).toContain('Castellón de la Plana, VC, España');
    compiled.querySelector<HTMLButtonElement>('.validate-coordinates')?.click();
    compiled.querySelector<HTMLButtonElement>('.add-place-card__link')?.click();
    expect(guardar).toBe(true);
    expect(cancelar).toBe(true);
  });
});
