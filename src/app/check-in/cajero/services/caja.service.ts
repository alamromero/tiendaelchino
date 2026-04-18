import { Injectable } from '@angular/core';
import { SupabaseService } from '../../../services/supabase.service';
//import { from } from 'rxjs';
//import { Producto } from '../interfaces/producto.interface';
//import { Cliente } from '../interfaces/cliente.interface';
import { HttpClient } from '@angular/common/http';
//import { environment } from '../../../environments/environment';
//import { createClient } from '@supabase/supabase-js';
import { Observable, from } from 'rxjs';
import { map,switchMap } from 'rxjs/operators';
import jsPDF from 'jspdf';

@Injectable({ providedIn: 'root' })
export class CajaService {
  constructor(
    private http: HttpClient,
    private supabase: SupabaseService,
  ) {}
  
  
  getFacturaCompleta(facturaId: number) {
    return from(
      this.supabase.client.rpc('obtener_detalle_factura', { p_factura_id: facturaId }),
    ).pipe(map((res) => res.data));
  }
  generarTicketPro(factura: any) {
      // Aumentamos el alto dinámico: cada item ahora puede ocupar unas 3 líneas (aprox 12mm)
      const altoDinamico = 110 + (factura.items.length * 12); 
      const doc = new jsPDF('p', 'mm', [80, altoDinamico]);
  
      // 1. Encabezado
      doc.setFontSize(14);
      doc.setFont('helvetica', 'bold');
      doc.text('COMERCIAL JAZMIN', 40, 10, { align: 'center' });
      
      doc.setFontSize(8);
      doc.setFont('helvetica', 'normal');
      doc.text('RUC: 0012605900001X', 40, 14, { align: 'center' });
      doc.text('Chinandega, Nicaragua', 40, 18, { align: 'center' });
  
      // 2. Info de Factura
      doc.text(`Factura: # ${factura.id}`, 5, 25);
      doc.text(`Fecha: ${new Date().toLocaleString()}`, 5, 29);
      doc.text(`Cliente: ${factura.cliente?.nombre || 'Comercial Jazmin'}`, 5, 33);
      doc.text('-'.repeat(45), 5, 37);
  
      // 3. Detalle de Productos
      let y = 42;
      doc.setFontSize(8);
      
      factura.items.forEach((item: any) => {
          // Línea 1: Nombre + Marca
          const descripcionPrincipal = `${item.nombre} ${item.marca ? '[' + item.marca + ']' : ''}`;
          doc.setFont('helvetica', 'bold');
          doc.text(descripcionPrincipal.substring(0, 35), 5, y);
          
          // Línea 2: Subcategoría y Atributos (Color, Talla, etc.)
          y += 4;
          doc.setFont('helvetica', 'normal');
          doc.setFontSize(7);
          const detalles = `${item.subcategoria || ''} | ${item.color || ''} | Talla: ${item.talla || 'N/A'}`;
          doc.text(detalles, 5, y);
  
          // Línea 3: Cantidad, Precio Unitario y Subtotal de línea
          y += 4;
          doc.setFontSize(8);
          const subtotalLinea = item.cantidad * item.precio_unitario;
          doc.text(`${item.cantidad} x C$ ${item.precio_unitario.toFixed(2)}`, 5, y);
          doc.text(`C$ ${subtotalLinea.toFixed(2)}`, 75, y, { align: 'right' });
          
          y += 6; // Espacio entre productos
      });
  
      // 4. Totales
      y += 2;
      doc.text('-'.repeat(45), 5, y);
      
      doc.setFontSize(9);
      const labelX = 40;
      const valueX = 75;
  
      y += 5;
      doc.text('SUBTOTAL:', labelX, y);
      doc.text(`C$ ${factura.subtotal.toFixed(2)}`, valueX, y, { align: 'right' });
  
      y += 5;
      doc.text('IVA (15%):', labelX, y);
      doc.text(`C$ ${(factura.iva).toFixed(2)}`, valueX, y, { align: 'right' });
  
      if (factura.descuento > 0) {
          y += 5;
          doc.text('DESCUENTO:', labelX, y);
          doc.text(`- C$ ${factura.descuento_total.toFixed(2)}`, valueX, y, { align: 'right' });
      }
  
      y += 6;
      doc.setFont('helvetica', 'bold');
      doc.setFontSize(11);
      doc.text('TOTAL A PAGAR:', labelX, y);
      doc.text(`C$ ${factura.total.toFixed(2)}`, valueX, y, { align: 'right' });
  
      // 5. Pago y Cambio
      y += 8;
      doc.setFont('helvetica', 'normal');
      doc.setFontSize(9);
      doc.text('RECIBIDO:', labelX, y);
      doc.text(`C$ ${(factura.montoPagado || 0).toFixed(2)}`, valueX, y, { align: 'right' });
  
      y += 5;
      doc.setFont('helvetica', 'bold');
      doc.text('CAMBIO:', labelX, y);
      doc.text(`C$ ${(factura.cambio || 0).toFixed(2)}`, valueX, y, { align: 'right' });
  
      // 6. Pie de página
      y += 12;
      doc.setFontSize(8);
      doc.setFont('helvetica', 'italic');
      doc.text('¡Gracias por su compra!', 40, y, { align: 'center' });
      doc.text('No se aceptan devoluciones después de 24h', 40, y + 4, { align: 'center' });
  
      // Salida del PDF (Mantenemos tu lógica de ventana derecha)
      const pdfBlob = doc.output('blob');
      const url = URL.createObjectURL(pdfBlob);
      const windowFeatures = `width=400,height=600,left=${window.screen.width - 400},top=0,menubar=no,toolbar=no`;
      
      const nuevaVentana = window.open(url, 'TicketVenta', windowFeatures);
      if (!nuevaVentana) {
          const link = document.createElement('a');
          link.href = url;
          link.target = '_blank';
          link.click();
      }
    }

    // En tu archivo de servicio de ventas:

async getFacturasPendientes() {
  const { data, error } = await this.supabase.client
    .from('factura')
    .select(`
      id,
      fecha_facturacion,
      total,
      estado,
      id_cliente,
      id_dependiente,
      cliente:id_cliente (nombre),
      dependiente:id_dependiente (correo)
    `)
    .eq('estado', 'Pendiente')
    .order('fecha_facturacion', { ascending: true }); // Las más viejas primero para despachar en orden

  if (error) {
    console.error("Error Supabase:", error);
    throw error;
  }
  return data;
}

async actualizarEstadoVenta(idVenta: string, datosPago: any) {
  const { data, error } = await this.supabase.client
    .from('factura')
    .update({
      estado: datosPago.estado,
      metodo_pago: datosPago.metodo_pago,
      monto_recibido: datosPago.monto_recibido,
      cambio: datosPago.cambio,
      fecha_facturacion: datosPago.fecha_pago,
      id_cajero: datosPago.id_cajero // Asegúrate de enviarlo desde el componente
    })
    .eq('id', idVenta)
    .select();

  if (error) throw error;
  return data;
 }

 // En VentasHttpServices

// 1. Crear factura (Sirve para Pendiente o Pagada)
  crearFactura(datos: any, estado: 'Pendiente' | 'Pagada' = 'Pendiente', origenId: number | null = null) {
  return from(
    this.supabase.client.rpc('crear_factura1', {
      p_id_cliente: datos.id_cliente,
      p_id_moneda: datos.id_moneda,
      p_id_usuario: datos.id_usuario, // Este lo usa el RPC
      p_tipo_pago: datos.tipo_pago,
      p_tipo_cambio: datos.tipo_cambio,
      p_subtotal: datos.subtotal,
      p_iva: datos.iva,
      p_descuento: datos.descuento,
      p_total: datos.total,
      p_items: datos.p_items,
      p_id_sucursal: datos.id_sucursal,
    }),
  ).pipe(
    switchMap((res: any) => {
      if (res.error) throw res.error;
      
      // Manejo seguro del ID que devuelve el RPC
      const facturaId = typeof res.data === 'object' ? res.data.id : res.data;

      // IMPORTANTE: Aquí es donde actualizamos los campos adicionales
      return from(this.supabase.client
        .from('factura')
        .update({ 
          estado: estado, 
          factura_origen_id: origenId,
          id_dependiente: datos.id_dependiente // <--- AGREGAMOS ESTO PARA ASEGURAR EL VÍNCULO
        })
        .eq('id', facturaId)
        .select()
      );
    }),
    map(res => {
      if (res.error) throw res.error;
      return res.data;
    })
   );
  }

// 2. Anular factura (Devolver Stock)
// IMPORTANTE: Deberías crear una función RPC 'anular_factura' que devuelva el stock 
//no e seste sino el que esta en servicxe ventas
// automáticamente para que sea atómico.
/*
 anularFactura(idFactura: number, idUsuario: number) {
  return from(
    this.supabase.client.rpc('anular_factura_stock', { //crear funcion para anular factura que sume los productos
      p_id_factura: idFactura,
      p_id_usuario: idUsuario 
    })
  );
 }
*/
  /*
  generarTicketPro(factura: any) {
  const altoDinamico = 100 + (factura.items.length * 5); 
      const doc = new jsPDF('p', 'mm', [80, altoDinamico]);
      //const doc = new jsPDF('p', 'mm', [80, 150]); // 80mm de ancho
  
      // 1. Encabezado
      doc.setFontSize(14);
      doc.text('INTIMIDADES JAZMIN', 40, 10, { align: 'center' });
      doc.setFontSize(8);
      doc.text('RUC: 0012605900001X', 40, 14, { align: 'center' });
      doc.text('Chinandega, Nicaragua', 40, 18, { align: 'center' });
  
      // 2. Info de Factura
      doc.text(`Factura: # ${factura.id}`, 5, 25);
      doc.text(`Fecha: ${new Date().toLocaleString()}`, 5, 29);
      doc.text(`Cliente: ${factura.cliente.nombre}`, 5, 33);
      doc.text('-'.repeat(45), 5, 37);
  
      // 3. Detalle de Productos
      let y = 42;
      factura.items.forEach((item: any) => {
        //doc.text(`${item.cantidad} x ${item.nombre.substring(0, 20)}`, 5, y);
        //doc.text(`C$ ${(item.precio * item.cantidad).toFixed(2)}`, 75, y, { align: 'right' });
        doc.text(`${item.producto.substring(0, 15)}`, 5, y);
        doc.text(`x${item.cantidad}`, 50, y);
        doc.text(`${item.precio_unitario}`, 65, y, { align: 'right' });
        y += 5;
      });
  
      // 4. Totales
      y += 5;
      doc.text('-'.repeat(45), 5, y);
      y += 5;
      doc.text('SUBTOTAL:', 45, y);
      doc.text(`C$ ${factura.subtotal.toFixed(2)}`, 75, y, { align: 'right' });
  
      y += 5;
      doc.setFont('helvetica', 'bold');
      doc.text('TOTAL A PAGAR:', 45, y);
      doc.text(`C$ ${factura.total.toFixed(2)}`, 75, y, { align: 'right' });
  
      // 5. Pie de página
      y += 10;
      doc.setFontSize(7);
      doc.text('¡Gracias por su compra!', 40, y, { align: 'center' });
  
      // Abrir en ventana independiente
      //const url = URL.createObjectURL(doc.output('blob'));
      //window.open(url, '_blank', 'width=450,height=600');
      const pdfBlob = doc.output('blob');
      const url = URL.createObjectURL(pdfBlob);
      const width = 400;
      const height = 600;
      const left = window.screen.width - width; // Aparece a la derecha
      const top = 0;
      const windowFeatures = `
      width=${width},
      height=${height},
      left=${left},
      top=${top},
      menubar=no,
      toolbar=no,
      location=no,
      status=no,
      resizable=yes,
      scrollbars=yes
    `;
      const nuevaVentana = window.open(url, 'TicketVenta', windowFeatures);
      if (nuevaVentana) {
        nuevaVentana.focus();
      } else {
        // Si el navegador lo bloquea, cae de espaldas al método del link que ya tenías
        const link = document.createElement('a');
        link.href = url;
        link.target = '_blank';
        link.click();
      }
  }
  */
  /*
  generarTicketPro(factura: any) {
      const altoDinamico = 100 + (factura.items.length * 5); 
      const doc = new jsPDF('p', 'mm', [80, altoDinamico]);
      //const doc = new jsPDF('p', 'mm', [80, 150]); // 80mm de ancho
  
      // 1. Encabezado
      doc.setFontSize(14);
      doc.text('INTIMIDADES JAZMIN', 40, 10, { align: 'center' });
      doc.setFontSize(8);
      doc.text('RUC: 0012605900001X', 40, 14, { align: 'center' });
      doc.text('Chinandega, Nicaragua', 40, 18, { align: 'center' });
  
      // 2. Info de Factura
      doc.text(`Factura: # ${factura.id}`, 5, 25);
      doc.text(`Fecha: ${new Date().toLocaleString()}`, 5, 29);
      doc.text(`Cliente: ${factura.cliente.nombre}`, 5, 33);
      doc.text('-'.repeat(45), 5, 37);
  
      // 3. Detalle de Productos
      let y = 42;
      factura.items.forEach((item: any) => {
        //doc.text(`${item.cantidad} x ${item.nombre.substring(0, 20)}`, 5, y);
        //doc.text(`C$ ${(item.precio * item.cantidad).toFixed(2)}`, 75, y, { align: 'right' });
        doc.text(`${item.producto.substring(0, 15)}`, 5, y);
        doc.text(`x${item.cantidad}`, 50, y);
        doc.text(`${item.precio_unitario}`, 65, y, { align: 'right' });
        y += 5;
      });
  
      // 4. Totales
      y += 5;
      doc.text('-'.repeat(45), 5, y);
      y += 5;
      doc.text('SUBTOTAL:', 45, y);
      doc.text(`C$ ${factura.subtotal.toFixed(2)}`, 75, y, { align: 'right' });
  
      y += 5;
      doc.setFont('helvetica', 'bold');
      doc.text('TOTAL A PAGAR:', 45, y);
      doc.text(`C$ ${factura.total.toFixed(2)}`, 75, y, { align: 'right' });
  
      // 5. Pie de página
      y += 10;
      doc.setFontSize(7);
      doc.text('¡Gracias por su compra!', 40, y, { align: 'center' });
  
      // Abrir en ventana independiente
      //const url = URL.createObjectURL(doc.output('blob'));
      //window.open(url, '_blank', 'width=450,height=600');
      const pdfBlob = doc.output('blob');
      const url = URL.createObjectURL(pdfBlob);
      const width = 400;
      const height = 600;
      const left = window.screen.width - width; // Aparece a la derecha
      const top = 0;
      const windowFeatures = `
      width=${width},
      height=${height},
      left=${left},
      top=${top},
      menubar=no,
      toolbar=no,
      location=no,
      status=no,
      resizable=yes,
      scrollbars=yes
    `;
      const nuevaVentana = window.open(url, 'TicketVenta', windowFeatures);
      if (nuevaVentana) {
        nuevaVentana.focus();
      } else {
        // Si el navegador lo bloquea, cae de espaldas al método del link que ya tenías
        const link = document.createElement('a');
        link.href = url;
        link.target = '_blank';
        link.click();
      }
    }
    */
  // Crear factura y actualizar stock (equivalente a tu /facturar) otras forma
  /*
   crearFactura(datos: any): Observable<any> {
     return from( (async () => {
       // 1. Insertar la factura principal
         const { data: factura, error: errorFactura } = await this.supabase.client
        .from('facturas') .insert([{ cliente: datos.cliente, total: datos.total }])
        .select()
        .single();
         if (errorFactura) throw errorFactura;
          const facturaId = factura.id;
           // 2. Insertar detalles
            const detalles = datos.items.map((item: any) => ({
              factura_id: facturaId,
              producto_id: item.id,
              cantidad: item.cantidad,
              precio_unitario: item.precio
             }));
             const { error: errorDetalles } = await this.supabase.client
             .from('detalles_factura')
             .insert(detalles);
             if (errorDetalles) throw errorDetalles;
              // 3. Actualizar stock vía RPC
             for (const item of datos.items) {
              await this.supabase.client.rpc('descontar_stock', {
                 p_id: item.id,
                  p_cantidad: item.cantidad 
                });
               }
                return { success: true, id: facturaId };
               })()
               );
               }
*/
  logout() {
    return from(this.supabase.signOut());
  }

  //esto es para que se peuda realizar las acciones de el cajero
  // ventas.service.ts
/*
// 1. Crear la factura inicial (Dependiente)
async crearPreventa(venta: any, productos: any[]) {
  const { data: factura, error } = await this.supabase.client
    .from('ventas')
    .insert([{ ...venta, estado: 'Pendiente' }])
    .select()
    .single();

  if (error) throw error;

  // Insertar detalles y RESTAR inventario (ya se aparta el producto)
  await this.insertarDetallesYRestarStock(factura.id, productos);
  return factura;
}

// 2. Anular factura (Cajero o edición) - DEVUELVE al inventario
async anularFactura(idFactura: string, idUsuario: string) {
  // Obtenemos los productos de esa factura para devolverlos al stock
  const { data: detalles } = await this.supabase.client
    .from('ventas_detalle')
    .select('id_producto, cantidad')
    .eq('id_venta', idFactura);

  if (detalles) {
    for (const item of detalles) {
      await this.sumarStock(item.id_producto, item.cantidad);
    }
  }

  return await this.supabase.client
    .from('ventas')
    .update({ estado: 'Cancelada', id_cajero: idUsuario })
    .eq('id', idFactura);
}
*/
// 3. Confirmar Pago (Cajero)
async confirmarPago(idFactura: string, datosPago: any) {
  return await this.supabase.client
    .from('ventas')
    .update({ 
      estado: 'Pagada', 
      ...datosPago 
    })
    .eq('id', idFactura);
 } 





}