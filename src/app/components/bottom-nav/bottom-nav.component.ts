import { NgOptimizedImage } from '@angular/common';
import { Component, input, output } from '@angular/core';

export type BottomTab = 'explorar' | 'rutas' | 'guardados' | 'perfil';

@Component({
  selector: 'app-bottom-nav',
  imports: [NgOptimizedImage],
  templateUrl: './bottom-nav.component.html',
  styleUrl: './bottom-nav.component.css',
})
export class BottomNavComponent {
  readonly activeTab = input<BottomTab>('explorar');
  readonly tabChange = output<BottomTab>();

  protected readonly tabs: ReadonlyArray<{
    id: BottomTab;
    label: string;
    icon: string;
    activeIcon: string;
  }> = [
    {
      id: 'explorar',
      label: 'Explorar',
      icon: '/assets/trazo/nav-explorar.svg',
      activeIcon: '/assets/trazo/nav-explorar-active.svg',
    },
    {
      id: 'rutas',
      label: 'Rutas',
      icon: '/assets/trazo/nav-rutas.svg',
      activeIcon: '/assets/trazo/nav-rutas-active.svg',
    },
    {
      id: 'guardados',
      label: 'Guardados',
      icon: '/assets/trazo/nav-guardados.svg',
      activeIcon: '/assets/trazo/nav-guardados-active.svg',
    },
    {
      id: 'perfil',
      label: 'Perfil',
      icon: '/assets/trazo/nav-perfil.svg',
      activeIcon: '/assets/trazo/nav-perfil-active.svg',
    },
  ];
}
