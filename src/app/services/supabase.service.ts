import { HttpErrorResponse, HttpInterceptorFn } from '@angular/common/http';
import { inject, Injectable } from '@angular/core';
import { Router } from '@angular/router';
import { createClient, SupabaseClient } from '@supabase/supabase-js';
import { catchError, throwError } from 'rxjs';
import { environment } from '../../environments/environment';

@Injectable({ providedIn: 'root' })
export class SupabaseService {
  private supabase: SupabaseClient;
  private sessionKey: string = 'sb-session'
  // Nueva llave para guardar los datos de tu tabla (roles, nombre, etc)
  private userExtraKey: string = 'user-data';

  constructor() {
    //this.supabase = createClient(environment.apiUrl, environment.apiToken);
    
    this.supabase = createClient(environment.apiUrl, environment.apiToken, {
      auth: {
        autoRefreshToken: false, // Detiene el error de red infinito
        persistSession: false,   // Evita conflictos con sesiones viejas
        detectSessionInUrl: false
      }
    });
    
    this.restoreSession();
    this.listenSessionChange();
  }

  // --- Lógica de Inicio de Sesión personalizada ---
  async signIn(email: string, pass: string) {
    // 1. Autenticación en Supabase Auth
    const { data: authData, error: authError } = await this.supabase.auth.signInWithPassword({
      email,
      password: pass,
    });

    if (authError) throw authError;

    // 2. Traer datos de tu tabla 'usuario' usando el id_login
    const { data: userData, error: dbError } = await this.supabase
      .from('usuario')
      .select('*')
      .eq('id_login', authData.user.id)
      .single();

    if (dbError) {
      await this.signOut(); // Si no existe en tu tabla, lo sacamos de Auth
      throw new Error('El usuario no está registrado en la base de datos de la aplicación.');
    }

    // 3. Verificar si el usuario está activo
    if (!userData.activo) {
      await this.signOut();
      throw new Error('Tu cuenta está desactivada. Contacta al administrador.');
    }

    // 4. Guardar los datos extendidos (roles, etc) en SessionStorage
    sessionStorage.setItem(this.userExtraKey, JSON.stringify(userData));
    
    return { authData, userData };
  }

  // --- Métodos de utilidad ---
  
  // Para obtener el tipo de usuario/permisos en cualquier parte de la app
  getUsuarioData() {
    const data = sessionStorage.getItem(this.userExtraKey);
    return data ? JSON.parse(data) : null;
  }

  private listenSessionChange() {
    this.supabase.auth.onAuthStateChange((event, session) => {
      if (session) {
        sessionStorage.setItem(this.sessionKey, JSON.stringify(session));
      } else {
        sessionStorage.removeItem(this.sessionKey);
        sessionStorage.removeItem(this.userExtraKey); // Limpiar datos extra al salir linea nueva
      }
    });
  }

  private restoreSession() {
    const savedSession = sessionStorage.getItem(this.sessionKey);

    if (savedSession) {
      const session = JSON.parse(savedSession);

      this.supabase.auth.setSession({
        access_token: session.access_token,
        refresh_token: session.refresh_token,
      });
    }
  }

  get client() {
    return this.supabase;
  }

  async getSession() {
    const { data } = await this.supabase.auth.getSession();
    return data.session;
  }

  async signOut() {
    await this.supabase.auth.signOut();
    sessionStorage.removeItem(this.sessionKey);//esto es nuevo y la siguiente linea
    sessionStorage.removeItem(this.userExtraKey);
  }

  rpc(fn: string, params?: object) {
  return this.supabase.rpc(fn, params);
}

}

export const authInterceptor: HttpInterceptorFn = (req, next) => {
  const router = inject(Router);
  const supabase = inject(SupabaseService);

  return next(req).pipe(
    catchError((err: HttpErrorResponse) => {
      if (err.status === 401) {
        supabase.client.auth.signOut();
        router.navigate(['/login']);
      }
      return throwError(() => err);
    }),
  );
};
