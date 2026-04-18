import { Component, OnDestroy, OnInit, signal,HostListener,ElementRef } from '@angular/core';
import { TextComponent } from '../../../components/Text/text.component';
import { AuthService } from '../../../login/services/auth.service';
import { IconComponent } from '../../../components/Icon/icon.component';
import { AuthHttpServices } from '../../../login/services/auth-https.services';
import { Subscription, tap } from 'rxjs';
import { RouterLink } from '@angular/router';
import { IUser } from '../../../login/interfaces/user.interface';
import { BreadcrumbsComponent } from "../../../components/Breadcrumbs/breadcrumbs.component";


@Component({
  selector: 'app-header',
  template: `
    <header class="navbar navbar-expand-md d-print-none">
      <div class="container-xl">
        <app-breadcrumb />
        <div class="navbar-nav flex-row order-md-last ms-auto">
          <div class="nav-item dropdown">
           <!--asi estaba antes 
            <a
              href="#"
              class="nav-link d-flex lh-1 text-reset"
              data-bs-toggle="dropdown"
              aria-label="Open user menu"
            >
            
            <a
              style="cursor: pointer;"
              class="nav-link d-flex lh-1 text-reset"
              data-bs-toggle="dropdown"
              aria-label="Open user menu"
            >
            -->
            <a (click)="toggleMenu()" class="nav-link d-flex align-items-center text-reset" style="cursor: pointer;">
              <span class="avatar avatar-sm">
                <app-icon name="CircleUser" />
              </span>
              <div class="d-none d-xl-flex flex-column align-items-start ps-2">
                <strong style="font-size: 0.85rem; line-height: 1;">
                  {{ userInfo()?.nombre }}</strong>
                  <span class="badge bg-blue-lt" style="font-size: 0.65rem; margin-top: 2px;">
                        {{ userInfo()?.roles?.join(',') }}
                       </span> 
                    </div>
                  
                
            </a>
            <div class="dropdown-menu dropdown-menu-end dropdown-menu-arrow"
              [class.show]="menuOpen()">
              @if (authService.esAdmin()) {
              <a class="dropdown-item" data-bs-toggle="modal" data-bs-target="#modal-usuario">
                <i class="ti ti-user-plus me-2"></i> Agregar Usuario
                </a>
                <div class="dropdown-divider"></div>
              }
              <a href="./profile.html" class="dropdown-item">Profile</a>
              <a href="#" class="dropdown-item">Feedback</a>
              <div class="dropdown-divider"></div>
              <a href="./settings.html" class="dropdown-item">Settings</a>
              <a routerLink="/login" (click)="logout()" class="dropdown-item" style="cursor: pointer;">Cerrar Sesión</a>
            </div>
          </div>
        </div>
      </div>
    </header>
    
  `,
  styles: [`
    /* 1. Evita que el header corte el menú hacia abajo */
    header.navbar, .container-xl, .navbar-nav {
      overflow: visible !important;
    }

    /* 2. Fuerza al menú a mostrarse correctamente */
    .dropdown-menu.show {
      display: block !important;
      position: absolute !important;
      top: 100% !important;
      z-index: 1060 !important;
      box-shadow: 0 10px 15px -3px rgba(0, 0, 0, 0.1);
    }

    /* 3. Ajuste para que el nombre y badge no se peleen por espacio */
    .lh-1 {
      line-height: 1.2 !important;
    }
    .d-xl-block > div {
    display: block !important; /* Fuerza comportamiento de bloque */
    }
    .fw-bold {
    display: block !important;
    width: 100%;
    }
  `],
  imports: [IconComponent, RouterLink, BreadcrumbsComponent],
})
export class HeaderComponent implements OnInit, OnDestroy {
  suscription: Subscription[] = [];
  userInfo = signal<IUser | null>(null);

  menuOpen = signal(false);

  @HostListener('document:click', ['$event'])
  clickout(event: any) {
  // Si el clic no fue dentro del header, cerramos el menú
  if (!this.eRef.nativeElement.contains(event.target)) {
    this.menuOpen.set(false);
  }
  }

  constructor(
    protected authService: AuthService,
    private authHttpService: AuthHttpServices,
    private eRef: ElementRef
  ) {}

  ngOnInit() {
    this.suscription.push(
      this.authService.user$.pipe(tap((user) => this.userInfo.set(user))).subscribe(),
    );
  }

  ngOnDestroy(): void {
    this.suscription.forEach((i) => i.unsubscribe());
  }

  toggleMenu() {
  this.menuOpen.set(!this.menuOpen());
  }

  logout() {
    this.authHttpService
      .logout()
      .pipe(
        tap(() => {
          this.authService.logout();
          this.userInfo.set(null); // Limpiamos el signal localmente
          // Si tienes un modal de menú abierto, lo cerramos aquí
          this.menuOpen.set(false);
        }),
      )
      .subscribe();
  }
}
