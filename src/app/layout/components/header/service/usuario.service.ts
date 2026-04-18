import { Injectable, inject } from '@angular/core';
import { SupabaseService } from '../../../../services/supabase.service';
//import { Observable, from } from 'rxjs';

@Injectable({
  providedIn: 'root'
})
export class UsuarioService {
  constructor(private supabase: SupabaseService) {}

  // Traer Roles para el Select
  async getRoles() {
    const { data, error } = await this.supabase.client
      .from('rol')
      .select('id, nombre')
      .eq('activo', true);
    if (error) throw error;
    return data;
  }

  // Traer Sucursales para el Select
  async getSucursales() {
    const { data, error } = await this.supabase.client
      .from('sucursal')
      .select('id, nombre')
      .eq('activo', true);
    if (error) throw error;
    return data;
  }

  // Llamar al procedimiento almacenado que creamos en SQL
  async guardarUsuarioCompleto(form: any) {
    const { data, error } = await this.supabase.rpc('crear_usuario_completo', {
      p_nombre: form.nombre,
      p_cedula: form.cedula,
      p_telefono: form.telefono,
      p_direccion: form.direccion,
      p_correo: form.correo,
      p_contra: form.contra,
      p_nbr_usuario: form.nbr_usuario,
      p_id_rol: form.id_rol,
      p_id_sucursal: form.id_sucursal,
      p_id_login: form.id_login
    });

    if (error) throw error;
    return data;
  }
}