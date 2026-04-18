import { Component, OnInit, inject, signal } from '@angular/core';
import { FormBuilder, FormGroup, Validators, ReactiveFormsModule } from '@angular/forms';
import { UsuarioService } from './service/usuario.service';
import { SupabaseService } from '../../../services/supabase.service';

@Component({
  selector: 'app-usuario-modal',
  standalone: true,
  imports: [ReactiveFormsModule],
  templateUrl: './usuario-modal.component.html'
})
export class UsuarioModalComponent implements OnInit {
  private fb = inject(FormBuilder);
  private usuarioService = inject(UsuarioService);
  private supabaseservice =inject(SupabaseService);

  userForm: FormGroup;
  roles = signal<any[]>([]);
  sucursales = signal<any[]>([]);
  cargando = signal(false);

  
  constructor() {
    
    this.userForm = this.fb.group({
      nombre: ['', Validators.required],
      cedula: [''],
      telefono: [''],
      direccion: [''],
      correo: ['', [Validators.email]],
      nbr_usuario: ['', Validators.required],
      contra: ['', [Validators.required, Validators.minLength(4)]],
      id_rol: ['', Validators.required],
      id_sucursal: ['', Validators.required]
    });
  }

  async ngOnInit() {
    // Cargamos los combos al abrir el modal
    try {
      this.roles.set(await this.usuarioService.getRoles());
      this.sucursales.set(await this.usuarioService.getSucursales());
    } catch (e) {
      console.error('Error cargando catálogos', e);
    }
  }

  async onSubmit() {
    
    if (this.userForm.invalid) return;
    
    this.cargando.set(true);
    try {
        // 1. Obtenemos la sesión actual para sacar el UUID técnico
    const { data: { session } } = await this.supabaseservice.client.auth.getSession();
    const uuidTecnico = session?.user.id;

    if (!uuidTecnico) {
      alert("Error: No hay una sesión activa de administrador.");
      return;
    }
     const nuevoUsuario = {
      ...this.userForm.value, // Esto trae nombre, cedula, nbr_usuario, etc.
      id_login: uuidTecnico  // Inyectamos el ID manualmente aquí
     };
      await this.usuarioService.guardarUsuarioCompleto(nuevoUsuario);
      alert('Usuario creado correctamente');
      this.userForm.reset();
      // Aquí podrías cerrar el modal usando una referencia de Bootstrap
    } catch (e) {
      alert('Error al guardar: ' + e);
    } finally {
      this.cargando.set(false);
    }
  }
}