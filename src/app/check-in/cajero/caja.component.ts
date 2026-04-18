import { Component, OnInit, OnDestroy, ChangeDetectorRef, ElementRef,ViewChild } from '@angular/core';
import { VentasHttpServices } from '../services/ventas-https.services';
import { timer, Subscription,firstValueFrom } from 'rxjs';
import { AuthService } from '../../login/services/auth.service';
import { FormsModule } from '@angular/forms'; // 1. Importa esto
import { DatePipe,CurrencyPipe} from '@angular/common';
//import { Modal } from 'bootstrap'; // Asegúrate de importar esto

@Component({
  selector: 'app-caja',
  standalone: true,
  imports: [FormsModule,DatePipe,CurrencyPipe], // 2. Agrégalo aquí
  templateUrl: './caja.component.html',
  styleUrls: ['./caja.component.scss']
})
export class CajaComponent implements OnInit, OnDestroy {
  // Listas
  pendientes: any[] = [];
  pendientesFiltrados: any[] = [];  // Lista que se muestra en el HTML
  filtroBusqueda: string = '';
  
 
  
  // Utilidades
  loading: boolean = false;
  isSaving: boolean = false;
  private refreshSub?: Subscription;

  //variables para controlar los datos de la factura y el modal de pago en pago factura
  @ViewChild('pagoModal') pagoModal!: ElementRef; //para abreir el pago
  facturaSeleccionada: any = null;
  totalFactura: number = 0;
  metodoPago: string = 'Efectivo';
  monedaPago: string = 'NIO';
  montoRecibido: number = 0;
  cambio: number = 0;
  cargando: boolean = false;
  tasaCambio: number = 36.60; // Traer esto de tu DB o servicio
  modalInstance: any; // Variable para guardar la instancia modal pago
  showModalCobro: boolean = false; // <--- AÑADE ESTA LÍNEA

  constructor(
    private service: VentasHttpServices,
    private serviceauth: AuthService,
    private cdr: ChangeDetectorRef
  ) {}

  ngOnInit() {
    // Refresco automático cada 20 segundos para ver facturas nuevas
    this.refreshSub = timer(0, 20000).subscribe(() => {
      this.cargarPendientes();
    });
  }

  ngOnDestroy() {
    this.refreshSub?.unsubscribe();
  }

  async cargarPendientes() {
    //if (this.isSaving) return;
    this.loading = true;
    try {
      this.pendientes = await this.service.getFacturasPendientes();
      this.aplicarFiltro(); // Aplicamos el filtro cada vez que cargamos datos
    } catch (error) {
      console.error("Error al cargar pendientes:", error);
    } finally {
      this.loading = false;
      this.cdr.detectChanges();
    }
  }

  // 3. Crea la función de filtrado
aplicarFiltro() {
  const termino = this.filtroBusqueda.toLowerCase().trim();
  
  if (!termino) {
    this.pendientesFiltrados = [...this.pendientes];
  } else {
    this.pendientesFiltrados = this.pendientes.filter(f => 
      // Busca por nombre de cliente, nombre de dependiente o el ID (últimos 5)
      f.cliente?.nombre?.toLowerCase().includes(termino) ||
      f.dependiente?.correo?.toLowerCase().includes(termino) ||
      f.id.toLowerCase().includes(termino)
    );
  }
}

  // Al hacer clic en el botón "Cobrar" de la lista
  abrirCobro(factura: any) {
    this.facturaSeleccionada = factura;
    this.totalFactura = factura.total;
    this.montoRecibido = 0;
    this.cambio = -this.totalFactura;
    this.metodoPago = 'Efectivo';
    this.monedaPago = 'NIO';

    // Usamos (window as any).bootstrap si no tienes los @types instalados
    const bootstrap = (window as any).bootstrap;
    
    if (!this.modalInstance) {
      this.modalInstance = new bootstrap.Modal(this.pagoModal.nativeElement, {
        backdrop: 'static',
        keyboard: false
      });
    }

    this.modalInstance.show();

    // Foco automático
    setTimeout(() => {
      const input = this.pagoModal.nativeElement.querySelector('#inputMontoRecibido');
      if (input) input.focus();
    }, 500);
  }

  calcularCambio() {
    const recibido = Number(this.montoRecibido) || 0;
  const total = Number(this.totalFactura) || 0;
  const tasa = Number(this.tasaCambio) || 36.60; // Usa tu tasa de la DB

  // 2. Calculamos el equivalente en Córdobas si el pago es en Dólares
  // Pero NO tocamos this.montoRecibido para que el input no salte
  const montoEnCordobas = this.monedaPago === 'USD' 
    ? recibido * tasa 
    : recibido;

  // 3. El cambio siempre se muestra en Córdobas (o puedes convertirlo luego)
  this.cambio = montoEnCordobas - total;

  this.cdr.detectChanges();

      /*
    if (this.montoRecibido >= this.facturaSeleccionada.total) {
      this.cambio = this.montoRecibido - this.facturaSeleccionada.total;
    } else {
      this.cambio = 0;
      //this.cambio;
    }
      */
  //this.cdr.detectChanges();
  }

  async procesarPago() {
  if (!this.facturaSeleccionada) return;
  
  this.isSaving = true;

  try {
    // 1. Obtener UUID del cajero
    const idUsuarioCajero = this.serviceauth.getUsuarioNumerico(); 
    if (!idUsuarioCajero) {
      this.mostrarToast('errorToast');
      alert("Error: Sesión de cajero no encontrada.");
      return;
    }

    // 2. Preparar el objeto según tus columnas de la tabla 'factura'
    const datosActualizados = {
      estado: 'Pagada',
      tipo_pago: this.metodoPago, // En tu SQL se llama tipo_pago
      tasaCambio: this.tasaCambio,
      monto_recibido: this.montoRecibido, // Nota: Si no tienes columnas 'monto_recibido' o 'cambio' en SQL, Supabase dará error. Solo envíalas si existen.
      cambio: this.cambio,
      id_cajero: idUsuarioCajero,
      
      
    };

    // 3. Llamada al servicio
    await this.service.actualizarEstadoVenta(Number(this.facturaSeleccionada.id), datosActualizados);

    //imrpimir recibo
    //this.service.generarTicketPro(this.facturaSeleccionada); //imrpimir revisar si esto esta con los datos todos

    //sino havcer de esta manera  pasando los datos de la factura que seria 
    
     this.service.getFacturaCompleta(this.facturaSeleccionada.id).subscribe((factura) => {
          //this.generarPDFRollpaper(factura); });
          this.service.generarTicketPro(factura);
          
        }); 
     
    
    // 4. Feedback Visual y Limpieza
    this.mostrarToast('ventaToast'); // El toast verde de "Venta exitosa"
    
    // Cerrar el modal (usando el ID del HTML)
    this.cerrarModal();

    // 5. Recargar la lista de pendientes
    await this.cargarPendientes();

  } catch (error) {
    console.error("Error al cobrar:", error);
    this.mostrarToast('errorToast'); // El toast rojo
  } finally {
    this.isSaving = false;
    this.cdr.detectChanges();
  }
}

  editarFactura(factura: any) {
  console.log('Editando factura:', factura.id);
  // Aquí podrías redirigir al componente de ventas con el ID
  }
/*
  async anularFactura(factura: any) {
  if (!confirm(`¿Deseas anular la factura #${factura.id}?`)) return;

  this.isSaving = true;
  this.cdr.detectChanges(); // Para que el botón muestre el estado 'procesando'

  try {
    const idUsuarioCajero = this.serviceauth.getUsuarioId();
    
    if (!idUsuarioCajero) {
        this.mostrarToast('errorToast');
        alert("Sesión expirada. Por favor, vuelve a iniciar sesión.");
        return; // Salimos de la función aquí
    }

    // Llamada directa al servicio (ahora es async)
    const res = await this.service.anularFactura(Number(factura.id), idUsuarioCajero);
    
    console.log('Respuesta de Supabase:', res);

    // REFRESCADO MANUAL DE LA LISTA
    // Buscamos el índice en el array local y lo borramos inmediatamente
    // Esto garantiza que desaparezca de la vista aunque cargarPendientes tarde
    this.pendientes = this.pendientes.filter(f => f.id !== factura.id);
    
    this.mostrarToast('ventaToast'); // El azul/verde de éxito
    
    // Recarga oficial desde la DB
    await this.cargarPendientes();

  } catch (error) {
    console.error("ERROR CRÍTICO:", error);
    this.mostrarToast('errorToast');
    alert("Error al anular. Revisa la consola.");
  } finally {
    this.isSaving = false;
    this.cdr.detectChanges(); // Obliga a Angular a pintar los cambios
  }
}
*/


async anularFactura(factura: any) {
  const idUsuario = this.serviceauth.getUsuarioNumerico();
   if (idUsuario === null) {
    alert("Error: No se pudo identificar al usuario activo.");
    return;
    }
  if (!confirm(`¿Anular factura #${factura.id}?`)) return;

  this.isSaving = true; // Bloquea botones para evitar doble clic
  
  try {
       
    // Ejecutamos el RPC
    await this.service.anularFactura(Number(factura.id),  idUsuario);

    // IMPORTANTE: Primero liberamos el ahorro para que cargarPendientes() trabaje
    this.isSaving = false; 

    this.mostrarToast('ventaToast'); // Ahora sí debería verse
    
    // Ahora cargarPendientes ya no encontrará el "return" y sí descargará los datos
    await this.cargarPendientes();

  } catch (error) {
    console.error(error);
    this.mostrarToast('errorToast');
    this.isSaving = false; // Liberar también en caso de error
  } finally {
    this.cdr.detectChanges();
  }
}

  cerrarModal() {
  if (this.modalInstance) {
      this.modalInstance.hide();
    }
}

// Función auxiliar para los Toasts de Tabler/Bootstrap
mostrarToast(toastId: string) {
    const toastEl = document.getElementById(toastId);
    if (toastEl) {
      const toast = new (window as any).bootstrap.Toast(toastEl);
      toast.show();

    }
   
  }

}