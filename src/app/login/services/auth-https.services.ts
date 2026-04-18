import { Injectable } from '@angular/core';
import { SupabaseService } from '../../services/supabase.service';
import { from } from 'rxjs';

@Injectable({ providedIn: 'root' })
export class AuthHttpServices {
  constructor(private supabase: SupabaseService) {}

  login(email: string, password: string) {
    return from(this.supabase.client.auth.signInWithPassword({ email, password }));
  }

  logintecnico() {
    return from(
      this.supabase.client.auth.signInWithPassword({
        email: 'alamromero@gmail.com', // El usuario que creaste en Auth
        password: 'elchino1.'
      })
    );
  }

  getUserInfo(userId: string) {
    return from(
      this.supabase.client
        .from('usuario')
        //.select('*, usu_rol!inner(rol!inner(nombre, rol_per!inner(permiso!inner(nombre, descripcion))))')
        .select('*, usu_rol!inner(rol!inner(nombre, rol_per(permiso(nombre, descripcion))))')
        .eq('id_login', userId),
    );
  }

  // Este método ahora hace la validación contra TU tabla
  loginPersonalizado(correo: string, contra: string) {
    return from(
      this.supabase.client
        .from('usuario')
        //.select('*, usu_rol!inner(rol!inner(nombre, rol_per!inner(permiso!inner(nombre, descripcion))))')
        .select('*, usu_rol!inner(rol!inner(nombre, rol_per(permiso(nombre, descripcion))))')
        .eq('nbr_usuario', correo)
        .eq('contra', contra) // Compara la contraseña de tu tabla
        .eq('activo', true)
        .single()
    );
  }

  getAuthUserId() {
    return from(this.supabase.client.auth.getUser())
  }

  // Método para forzar el cierre de sesión técnica
  signOut() {
    return from(this.supabase.client.auth.signOut());
  }

  logout() {
    return from(this.supabase.signOut());
  }
}
