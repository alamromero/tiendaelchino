import { Component, Input, ViewEncapsulation } from '@angular/core';
import { IconComponent } from "../Icon/icon.component";

@Component({
  selector: 'app-breadcrumb',
  standalone: true,
  encapsulation: ViewEncapsulation.None,
  imports: [IconComponent],
  template: `
    <nav aria-label="breadcrumb">
      <ol class="breadcrumb">
        <li class="breadcrumb-item">
         
          <a href="/home" class="d-flex align-items-center text-secondary">
            <app-icon name='House' class="me-1" [size]="14" />
            
          </a>
          
        </li>
        @if (moduloPadre) {
          <li class="breadcrumb-item">
            <a href="/" class="text-secondary">{{ moduloPadre }}</a>
          </li>
        }
        <li class="breadcrumb-item active" aria-current="page">
          {{ paginaActual }}
        </li>
      </ol>
    </nav>
  `
})
export class BreadcrumbsComponent {
  @Input() paginaActual: string = ''; // Nombre de donde estás parado
  @Input() moduloPadre?: string;                 // Opcional: Ej. "Ventas"
}