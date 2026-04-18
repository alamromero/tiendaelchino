import { Injectable } from '@angular/core';
import { BehaviorSubject, map } from 'rxjs';
import { IRawUser, IUser } from '../interfaces/user.interface';

@Injectable({ providedIn: 'root' })
export class AuthService {
  private user = new BehaviorSubject<IUser | null>(null);
  user$ = this.user.asObservable();
  //isLogin$ = this.user$.pipe(map((user) => !!(user?.id && user?.id_login)));
  //role$ = this.user$.pipe(map((user) => user?.roles));

  // Clave para el almacenamiento
  private readonly STORAGE_KEY = 'usuarios_elchino';

  constructor() {
    // IMPORTANTE: Al cargar el servicio, revisamos si había alguien logueado
    const savedUser = sessionStorage.getItem(this.STORAGE_KEY);
    if (savedUser) {
      this.user.next(JSON.parse(savedUser));
    }
  }

  

 setLogin(user: IUser) {
    sessionStorage.setItem(this.STORAGE_KEY, JSON.stringify(user));
    this.user.next(user);
  }

  isLogin() {
    const user = this.user.getValue();
    // Verificamos que existan los datos esenciales
    return !!(user?.id && user?.id_login);
  }

  buildUserData(rawData: IRawUser): IUser {
    const roles: string[] = [];
    const permissions: string[] = [];

    rawData.usu_rol?.forEach((item) => {
      roles.push(item.rol.nombre);
      item.rol.rol_per?.forEach((p) => permissions.push(p.permiso.nombre));
    });

    return {
      ...rawData,
      roles,
      permissions,
    };
  }

  logout() {
    sessionStorage.removeItem(this.STORAGE_KEY);
    this.user.next(null);
  }
 // En tu servicio de auth
 getCurrentUser(): IUser | null {
  return this.user.getValue(); // getValue() extrae el último objeto IUser guardado
 }

 // En auth-https.services.ts
 /*
 getUsuarioId(): string | null {
  // Opción A: Si usas el cliente de Supabase directamente (la más segura)
  const sessionString = localStorage.getItem(this.STORAGE_KEY); // Supabase suele usar esta llave
  if (sessionString) {
    const session = JSON.parse(sessionString);
    return session.user?.id || null;
  }

  // Opción B: Si guardas el usuario manualmente en una variable al loguearte
  

  return null;
 }
 */
 getUsuarioId(): string | null {
  const currentUser = this.user.value; 
  
  // Usamos id_login porque, según tu esquema de tabla public.usuario,
  // ese es el campo que guarda el UUID (vinculado a auth.users)
  return currentUser ? currentUser.id_login : null; 
 } 

 // Opcional: Si también necesitas el ID numérico (bigint) para id_usuario
 getUsuarioNumerico(): number | null {
  const currentUser = this.user.value;
  return currentUser ? currentUser.id : null;
 }

 hasRole(rolNombre: string): boolean {
  const user = this.getCurrentUser();
  // Buscamos en el array de roles que armaste en buildUserData
  return user ? user.roles.includes(rolNombre) : false;
 }

 // Funciones directas para mayor comodidad
 esCajero(): boolean {
  return this.hasRole('cajero') || this.esAdmin(); // Asegúrate que el nombre coincida con tu DB
 }

 // Si necesitas una función que sea estrictamente para ver si puede facturar
 puedeFacturar(): boolean {
  // En tu caso, todos pueden (Admin, Cajero, Dependiente)
  return true; 
 }

 esAdmin(): boolean {
  return this.hasRole('admin'); // O 'Administrador', según tu DB
 }

}
