// role.guard.ts (o dentro de app.routes.ts si es pequeño)
import { inject } from '@angular/core';
import { Router } from '@angular/router';
import { AuthService } from './auth.service'; // Ajusta la ruta

export const roleGuard = () => {
  const authService = inject(AuthService);
  const router = inject(Router);

  // Si es Admin o Cajero, lo dejamos pasar
  if (authService.esCajero()) {
    return true;
  }

  // Si es un Dependiente intentando entrar a /caja:
  alert('Acceso denegado: Solo el personal de caja puede entrar aquí.');
  return router.parseUrl('/facturacion'); // Redirigir a su área permitida
};