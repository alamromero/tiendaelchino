import { Routes } from '@angular/router';
import { LoginComponent } from './login/login.component';
import { HomeComponent } from './home/home.component';
import { CheckInComponent } from './check-in/check-in.component';
import { LayoutComponent } from './layout/layout.component';
import { Page404Component } from './page404/page404.component';
import { CategoriesComponent } from './categories/categories.component';
import { IncommingsComponent } from './inventary/incommings/incommings.component';
import { HistorialComponent } from './check-in/historial/historial.component';
import { ClienteComponent } from './check-in/clientes/cliente.component';
import { CajaComponent } from './check-in/cajero/caja.component';
import { InventaryComponent } from './inventary/inventary.component';
import { InventaryCreateComponent } from './inventary/components/inventary-create/inventary-create.component';
import { InventaryEditComponent } from './inventary/components/inventary-edit/inventary-edit.component';
import { authGuard } from './login/services/auth.guard';
import { roleGuard } from './login/services/role.guard';

export const routes: Routes = [
  {
    path: 'login',
    title: 'Sistema de Inventario',
    component: LoginComponent,
  },
  {
    path: '',
    component: LayoutComponent,
    children: [
      {
        path: '',
        title: 'Sistema de Inventario',
        component: HomeComponent,
      },
      {
        path: 'home',
        title: 'Sistema de Inventario',
        component: HomeComponent,
        canActivate: [authGuard]
      },
      {
        path: 'check-in',
        title: 'Facturar',
        component: CheckInComponent,
        canActivate: [authGuard]
        
      },
      {
            path: 'history',
            title: 'Historial de Facturas',
            component: HistorialComponent,
            canActivate: [authGuard,roleGuard]
          },
      {
            path: 'clients',
            title: 'Clientes',
            component: ClienteComponent,
            canActivate: [authGuard]
          },
          {
            path: 'cajero',
            title: 'Cajero',
            component: CajaComponent,
            canActivate: [authGuard,roleGuard]
          },
      {
        path: 'categories',
        title: 'Categorias',
        children: [
          {
            path: '',
            component: CategoriesComponent,
            canActivate: [authGuard]
          },
        ],
      },
      {
        path: 'inventary',
        title: 'Inventario',
        children: [
          {
            path: '',
            component: InventaryComponent,
            canActivate: [authGuard]
          },
          {
            path: 'create',
            component: InventaryCreateComponent,
            canActivate: [authGuard]
          },
          {
            path: 'product/:id',
            component: InventaryEditComponent,
            canActivate: [authGuard]
          },
          {
            path: 'incommings',
            component: IncommingsComponent,
            
            children: [
              {
                path: 'create',
                component: InventaryCreateComponent,
                outlet: 'modal' 
              }
            ]
          },
        ],
      },
      {
        path: 'inventary',
        title: 'Inventario',
        children: [
          {
            path: '',
            component: InventaryComponent,
            canActivate: [authGuard]
          },
          {
            path: 'create',
            component: InventaryCreateComponent,
            canActivate: [authGuard]
          },
        ],
      },
    ],
  },
  {
    path: '**',
    component: Page404Component,
  },
];
