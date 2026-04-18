import { Component, computed, OnInit, signal } from '@angular/core';
import { TextComponent } from '../components/Text/text.component';
import { InputComponent } from '../components/Form/Input/Input.component';
import { AuthService } from './services/auth.service';
import { LucideAngularModule, Store, Warehouse } from 'lucide-angular';
import { Router } from '@angular/router';
import { IconComponent } from '../components/Icon/icon.component';
import { AuthHttpServices } from './services/auth-https.services';
import { catchError, filter, map, of, switchMap, tap } from 'rxjs';
import { validateEmail } from '../utils/commons';

@Component({
  selector: 'login',
  standalone: true,
  template: `
    <div class="card">
      <div class="card-header text-center d-block">
        <span
          class="p-2 bg-primary text-white mx-auto d-block mb-3"
          style="border-radius: 50%;width: fit-content;"
        >
          <app-icon [name]="'Store'" />
        </span>
        <Text tag="h2" bold="black" [italic]="true" class="mb-4 d-block"> Cosmeticos Moises </Text>
        <Text>Gestión Inteligente de Inventario y Ventas</Text>
      </div>
      <div class="card-body">
        @if (errorMsg()) {
          <div class="alert alert-warning" role="alert">
            <div class="alert-icon">
              <app-icon name="CircleAlert" />
            </div>
            <div>
              <h4 class="alert-heading">Uh oh, algo salio mal!</h4>
              <div class="alert-description">{{ errorMsg() }}</div>
            </div>
          </div>
        }
        <app-input
          label="Usuario"
          name="email"
          (onChange)="changeForm($event)"
          class="mb-3"
          [iClass]="(invalidEmail() && 'is-invalid') || ''"
        >
        <!--
          @if (invalidEmail()) {
            <div class="invalid-feedback">Por favor, ingrese un usuario valido!</div>
          }
            -->
        </app-input>
        <app-input
          label="Contraseña"
          name="password"
          (onChange)="changeForm($event)"
          class="mb-3"
          iType="password"
        />
        <button
          (click)="login()"
          class="btn btn-primary w-100"
          [disabled]="!formData()['email'] || !formData()['password']"
        >
          <Text>
            Acceder
            @if (loading()) {
              <div class="spinner-border spinner-border-sm ms-2" role="status"></div>
            }
          </Text>
        </button>
        <Text class="text-muted text-center d-block mt-2" [tag]="'smallBody'">
          V 1.0.0 • Roesga
        </Text>
      </div>
    </div>
  `,
  styleUrl: './login.component.scss',
  imports: [TextComponent, InputComponent, LucideAngularModule, IconComponent],
})
export class LoginComponent implements OnInit {
  readonly icons = { Warehouse, Store };
  formData = signal<Record<string, string>>({ email: '', password: '' });
  loading = signal<boolean>(false);
  errorMsg = signal<string>('');

  invalidEmail = computed(() => {
    if (this.formData()['email']) return !validateEmail(this.formData()['email']);
    return false;
  });

  constructor(
    private authService: AuthService,
    private authHttpService: AuthHttpServices,
    private router: Router,
  ) {}

  ngOnInit() {}

  changeForm(e: Event) {
    const { name, value } = e.target as HTMLInputElement;
    if (name in this.formData()) this.formData.update((prev) => ({ ...prev, [name]: value }));
  }
  /*
  login() {
    this.loading.update(() => true);
    this.errorMsg.update(() => ''); // Limpiar errores previos linea nueva
    this.authHttpService
      .login(this.formData()['email'], this.formData()['password'])
      .pipe(
        // 1. Validar autenticación de Supabase Auth
        map(({ error, data }) => {
          if (error) {
            console.error(error);
            this.errorMsg.update(() => 'Usuario o contraseña equivocados!');
            return null;
          }
          //this.errorMsg.update(() => '');
          return data;
        }),

        filter((res) => !!res),
        // 2. Buscar datos en tu tabla 'public.usuario'
        switchMap((dataAuth) => 
          this.authHttpService.getUserInfo(dataAuth.user.id).pipe(
            map(({ error, data }) => {
              if (error || !data || data.length === 0) {
                throw new Error('No se encontraron datos vinculados a este correo.');
              }
              return data[0]; // Retornamos el primer usuario encontrado
            })
          )
        ),

        // 3. Validar si el usuario está activo y procesar login
        tap((usuarioDB) => {
          if (!usuarioDB.activo) {
            // Si no está activo, forzamos cierre de sesión técnica
            this.authHttpService.signOut(); 
            throw new Error('Tu cuenta está desactivada. Contacta al administrador.');
          }

          // Construir data y guardar sesión
          const user = this.authService.buildUserData(usuarioDB);
          this.authService.setLogin(user);
          
          // Navegar al dashboard
          this.router.navigateByUrl('/');
        }),
        // Manejo de errores de todo el flujo
        catchError((err) => {
          console.error('Login Error:', err);
          this.errorMsg.update(() => err.message || 'Error inesperado al iniciar sesión');
          this.loading.update(() => false);
          return of(null);
        }),
        
      )
      .subscribe((e) => {
        this.loading.update(() => false);
      });
  }
  */
/*
  login() {
   this.loading.update(() => true);
   this.errorMsg.update(() => '');

   this.authHttpService.logintecnico()
    .pipe(
      switchMap(({ data: authData, error: authError }) => {
        if (authError) throw new Error('Credenciales incorrectas');
        
        // Buscamos la info extendida en tu tabla 'usuario'
        return this.authHttpService.getUserInfo(authData.user.id);
      }),
      tap(({ data, error }) => {
        if (error || !data || data.length === 0) {
          this.authHttpService.signOut().subscribe();
          throw new Error('No tienes un perfil creado en el sistema.');
        }

        const usuarioDB = data[0];

        // VERIFICACIÓN CRÍTICA: ¿Está activo?
        if (!usuarioDB.activo) {
          this.authHttpService.signOut().subscribe();
          throw new Error('Tu cuenta está desactivada.');
        }

        // Si llegamos aquí, el usuario es válido y está activo
        // El objeto usuarioDB ya trae los roles y permisos gracias a tu select
        const user = this.authService.buildUserData(usuarioDB);
        this.authService.setLogin(user);
        this.router.navigateByUrl('/');
      }),
      catchError((err) => {
        this.errorMsg.update(() => err.message || 'Error en el inicio de sesión');
        this.loading.update(() => false);
        return of(null);
      })
    )
    .subscribe(() => {
      this.loading.update(() => false);
    });
  }
  */

  login() {
  this.loading.update(() => true);
  this.errorMsg.update(() => '');

  // Primero aseguramos una conexión técnica con Supabase
  this.authHttpService.logintecnico().pipe(
    switchMap(() => {
      // Ahora buscamos al usuario real en tu tabla personalizada
      return this.authHttpService.loginPersonalizado(
        this.formData()['email'], 
        this.formData()['password']
      );
    }),
    tap(({ data, error }) => {
      if (error || !data) {
        throw new Error('Usuario o contraseña de sistema incorrectos');
      }

      if (!data.activo) {
        throw new Error('Este usuario está desactivado.');
      }

      // Si todo está bien, guardamos los datos del usuario de tu tabla
      const user = this.authService.buildUserData(data);
      this.authService.setLogin(user);
      this.router.navigateByUrl('/');
    }),
    catchError((err) => {
      this.errorMsg.update(() => err.message || 'Error al iniciar sesión');
      return of(null);
    })
  ).subscribe(() => {
    this.loading.update(() => false);
  });
}

}
