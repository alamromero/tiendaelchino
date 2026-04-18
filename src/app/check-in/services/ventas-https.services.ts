import { Injectable } from '@angular/core';
import { SupabaseService } from '../../services/supabase.service';
//import { from } from 'rxjs';
import { Producto } from '../interfaces/producto.interface';
import { Cliente } from '../interfaces/cliente.interface';
import { HttpClient } from '@angular/common/http';
import { environment } from '../../../environments/environment';
import { createClient } from '@supabase/supabase-js';
import { Observable, from } from 'rxjs';
import { map,switchMap } from 'rxjs/operators';
import jsPDF from 'jspdf';

@Injectable({ providedIn: 'root' })
export class VentasHttpServices {
  constructor(
    private http: HttpClient,
    private supabase: SupabaseService,
  ) {}
  productos: Producto[] = []; // inicializado
  /*
  //para lo deproducto se extrae del rpc que dee estar en supabase
  getProductos(): Observable<Producto[]> {
  // Convertimos la promesa de Supabase en un Observable de Angular
  return from(this.supabase.rpc('obtener_articulos')).pipe(
    map(response => {
      if (response.error) throw response.error;
      return response.data as Producto[];
    })
    );
  }
*/
  getProductos(): Observable<Producto[]> {
    return from(this.supabase.rpc('get_articulo_empaque')).pipe(
      map((res) => {
        if (res.error) throw res.error;

        return (res.data as any[]).map((item) => {
          return {
            id: item.id,
            nombre: item.nombre,
            stock: item.stock,
            categoria: item.categoria,
            codigo: item.codigo,
            empaques: item.empaques, // El array de empaques que viene del RPC
            // Inicializamos el empaque por defecto y el precio
            empaqueSeleccionado: item.empaques[0],
            precio: item.empaques[0]?.precio || 0,
            cantidad: 1,
          } as Producto;
        });
      }),
    );
  }
  /* otras manera de traer los datos
    getProductos(): Observable<Producto[]> { return from(this.client.rpc('obtiene_articulo')).pipe( map(res => res.data as Producto[]), catchError(err => { console.error('Error en RPC obtiene_articulo:', err); return throwError(() => err); }) ); }

  */

  //getProductos() { return this.http.get<Producto[]>(`${environment.apiUrl}/inventary`); }//revisar como se llama, sino es producto, creo es inventary
  //esto puede cambiarse por getproductos, apra qu se llame en el componente desde una consulta y no desde un rpc
  buscarProducto(valor: string) {
    return from(
      this.supabase.client
        .from('articulo')
        .select('*')
        .or(`nombre.ilike.%${valor}%,codigo.eq.${valor}`),
    ).pipe(
      map((res) => {
        if (res.error) throw res.error;
        return res.data as Producto[];
      }),
    );
  }
  /*
  getSugerencias(valor: string): Producto[] {
   const termino = valor.toLowerCase();
   return this.productos.filter(p =>
    p.nombre.toLowerCase().includes(termino) ||
    p.codigo?.toString().includes(termino)
   ).slice(0, 5); // máximo 5 sugerencias
  }
  */

  async obteneratributos() {
    const { data, error } = await this.supabase.client
    .from('vw_atributos')
    .select('nombre_atributo');
    if (error) {
      console.error('Error consulta obtener_atributo: ', error);
      return [];
    }
    return data; // Retorna array de strings: ['Color', 'Talla', 'Marca']
  }

  async buscarProductosFiltrados(filtros: {
    texto: string;
    atributo: string;
    valorAtributo: string;
    categoria: string;
  }) {
    let query = this.supabase.client
      .from('vw_var_articulo_empaque') // Recomendado usar una Vista
      .select('*');

    // 1. Filtro de Texto Libre (Nombre o Código)
    if (filtros.texto) {
      query = query.or(`nombre.ilike.%${filtros.texto}%,codigo.ilike.%${filtros.texto}%`);
    }

    // 2. Filtro de Atributo Dinámico (Talla, Color, etc.)
    // 2. FILTRO POR ATRIBUTO DINÁMICO (Usando la nueva columna JSONB)
   if (filtros.atributo && filtros.valorAtributo) {
    // Sintaxis de Supabase para filtrar dentro de JSONB: columna->>clave
    query = query.ilike(`atributos_json->>${filtros.atributo}`, `%${filtros.valorAtributo}%`);
   }

    // 3. Filtro de Categoría
    if (filtros.categoria && filtros.categoria !== 'Todos') {
      query = query.eq('categoria', filtros.categoria);
    }

    // Ordenamos y limitamos para rendimiento
    const { data, error } = await query.order('nombre', { ascending: true }).limit(100);

    if (error) {
      console.error('Error en búsqueda:', error);
      return [];
    }

    return data;
  }

async obtenerSugerenciasRapidas(texto: string, atributo: string, valorAttr: string) {
  if (!texto && !valorAttr) return [];

  let query = this.supabase.client
    .from('vw_var_articulo_empaque')
    .select('id, nombre, codigo, empaques, stock, categoria');

  if (texto) {
    query = query.or(`nombre.ilike.%${texto}%,codigo.ilike.%${texto}%`);
  }

  if (atributo && valorAttr) {
    query = query.ilike(`atributos_json->>${atributo}`, `%${valorAttr}%`);
  }

  const { data } = await query.limit(5); // Solo las primeras 5 sugerencias
  return data || [];
}
  /*
  //para crear la factura
  //crearFactura(datos: any) { return this.http.post(`${environment.apiUrl}/check-in`, datos); }
  crearFactura(datos: any) {
    return from(
      this.supabase.client.rpc('crear_factura1', {
        p_id_cliente: datos.id_cliente,
        p_id_moneda: datos.id_moneda,
        p_id_usuario: datos.id_usuario,
        p_tipo_pago: datos.tipo_pago,
        p_tipo_cambio: datos.tipo_cambio,
        p_subtotal: datos.subtotal,
        p_iva: datos.iva,
        p_descuento: datos.descuento,
        p_total: datos.total,
        p_items: datos.p_items,
        p_id_sucursal: datos.id_sucursal, // Tu JSONB con los productos
      }),
    ).pipe(
      map((res) => {
        if (res.error) throw res.error;
        return res.data; // { success: true, id: ... }
      }),
    );
  }
  */
  obtenerTodos(): Observable<Cliente[]> {
    return from(this.supabase.client.rpc('obtener_clientes')).pipe(
      map((res) => {
        if (res.error) {
          console.error('Error en RPC:', res.error);
          throw res.error;
        }
        return (res.data as any[]).map((item) => {
          return {
            id: item.id,
            nombre: item.nombre,
            identificacion: item.identificacion,
          } as Cliente;
        });
      }),
    );
  }

  /*
  buscarClientes(termino: string): Observable<any[]> {
  return from(
    this.supabase.client
      .from('cliente')
      .select('id, nombre, numero_ruc')
      .ilike('nombre', `%${termino}%`) // Busca coincidencias parciales
  ).pipe( map(res => {
        if (res.error) throw res.error;
          return res.data as Cliente[];
        }) );
  }
        */
  //generar pdf
  //descargarPDF(facturaId: number) { return this.http.get(`${environment.apiUrl}/factura/${facturaId}/pdf`, { responseType: 'blob' }); }
  /*
  getFacturaCompleta(facturaId: number) {
     return from( this.supabase.client
      .from('facturas')
      .select('id, cliente, total, detalles_factura(producto_id, cantidad, precio_unitario)')
      .eq('id', facturaId)
      .single()
     ).pipe( map(res => {
       if (res.error) throw res.error;
        return res.data;
       }) );
  }
  */
  getFacturaCompleta(facturaId: number) {
    return from(
      this.supabase.client.rpc('obtener_detalle_factura_co', { p_factura_id: facturaId }),
    ).pipe(map((res) => res.data));
  }
  generarTicketPro(factura: any) {
  // Ajuste de alto dinámico
  const altoDinamico = 130 + (factura.items.length * 15); 
  const doc = new jsPDF('p', 'mm', [80, altoDinamico]);
  const margin = 5;
  const valueX = 75; // Alineación derecha para montos
  const labelX = 35; // Alineación izquierda para etiquetas de totales

  // 1. Encabezado
  doc.setFontSize(14);
  doc.setFont('helvetica', 'bold');
  doc.text('Cosmeticos Moises Velasquez', 40, 10, { align: 'center' });
  
  doc.setFontSize(8);
  doc.setFont('helvetica', 'normal');
  doc.text('RUC: 0012605900001X', 40, 14, { align: 'center' });
  doc.text('Chinandega, Nicaragua', 40, 18, { align: 'center' });

  // 2. Info de Factura
  doc.text(`Factura: # ${factura.id}`, margin, 25);
  doc.text(`Fecha: ${new Date().toLocaleString()}`, margin, 29);
  doc.text(`Cliente: ${factura.cliente?.nombre || 'Cosmeticos Moises'}`, margin, 33);
  doc.text('-'.repeat(45), margin, 37);

  // 3. Detalle de Productos
  let y = 42;
  factura.items.forEach((item: any) => {
      // Línea 1: Nombre
      doc.setFont('helvetica', 'bold');
      doc.setFontSize(8);
      // Si el nombre es 'undefined', ponemos un texto por defecto
      const nombreProd = item.nombre || 'Producto';
      doc.text(nombreProd.substring(0, 35), margin, y);
      
      // Línea 2: Detalles
      y += 4;
      doc.setFont('helvetica', 'normal');
      doc.setFontSize(7);
      //const detalles = `${item.producto || ''} | ${item.color || ''} | Talla: ${item.talla || 'N/A'}`;
      const detalles = `${item.producto || 'N/A'}`;
      doc.text(detalles, margin, y);

      // Línea 3: Cantidad y Precios
      y += 4;
      doc.setFontSize(8);
      const subtotalLinea = (item.cantidad || 0) * (item.precio_unitario || 0);
      doc.text(`${item.cantidad} x C$ ${item.precio_unitario?.toFixed(2)}`, margin, y);
      doc.text(`C$ ${subtotalLinea.toFixed(2)}`, valueX, y, { align: 'right' });
      
      y += 7; // Espacio mayor entre productos para evitar choques
  });

  // 4. Sección de Totales (REDISEÑADA PARA EVITAR ENTRELAZADO)
y += 4;
doc.setFont('helvetica', 'normal');
doc.text('-'.repeat(45), margin, y);

doc.setFontSize(9);
const colEtiqueta = 5;  // Volvemos a la izquierda para tener más espacio
const colMonto = 75;    // El monto se queda a la derecha

y += 6; 
doc.text('SUBTOTAL:', colEtiqueta, y);
doc.text(`C$ ${factura.subtotal.toFixed(2)}`, colMonto, y, { align: 'right' });

y += 5;
doc.text('IVA (15%):', colEtiqueta, y);
doc.text(`C$ ${(factura.iva || 0).toFixed(2)}`, colMonto, y, { align: 'right' });

if (factura.descuento > 0) {
    y += 5;
    doc.text('DESCUENTO:', colEtiqueta, y);
    doc.text(`- C$ ${factura.descuento.toFixed(2)}`, colMonto, y, { align: 'right' });
}

// SECCIÓN DEL TOTAL (Con mucho más aire)
y += 10; // Espacio extra antes del Total
doc.setFont('helvetica', 'bold');
doc.setFontSize(12); // Un poco más grande para que destaque
doc.text('TOTAL A PAGAR:', colEtiqueta, y);
doc.text(`C$ ${factura.total.toFixed(2)}`, colMonto, y, { align: 'right' });

// 5. Pago y Cambio
y += 10; // Espacio extra después del Total
doc.setFont('helvetica', 'normal');
doc.setFontSize(9);
doc.text('RECIBIDO:', colEtiqueta, y);
doc.text(`C$ ${(factura.monto_recibido || 0).toFixed(2)}`, colMonto, y, { align: 'right' });

y += 6; 
doc.setFont('helvetica', 'bold');
doc.text('CAMBIO:', colEtiqueta, y);
doc.text(`C$ ${(factura.cambio || 0).toFixed(2)}`, colMonto, y, { align: 'right' });

  // 6. Pie de página
  y += 15;
  doc.setFontSize(8);
  doc.setFont('helvetica', 'italic');
  doc.text('¡Gracias por su compra!', 40, y, { align: 'center' });
  doc.text('No se aceptan devoluciones después de 24h', 40, y + 4, { align: 'center' });

  // --- LÓGICA DE VENTANA CENTRADA ---
  const pdfBlob = doc.output('blob');
  const url = URL.createObjectURL(pdfBlob);
  
  const w = 450;
  const h = 700;
  const left = (window.screen.width / 2) - (w / 2);
  const top = (window.screen.height / 2) - (h / 2);
  
  const windowFeatures = `width=${w},height=${h},left=${left},top=${top},menubar=no,toolbar=no,location=no,status=no`;
  
  const nuevaVentana = window.open(url, 'TicketVenta', windowFeatures) as Window;
  
  if (nuevaVentana) {
    // Escribimos un pequeño HTML para envolver el PDF y ponerle título
    nuevaVentana.document.write(`
        <html>
            <head>
                <title>Factura # ${factura.id}</title>
                <style>
                    body { margin: 0; padding: 0; overflow: hidden; }
                    iframe { border: none; width: 100%; height: 100%; }
                </style>
            </head>
            <body>
                <iframe src="${url}"></iframe>
            </body>
        </html>
    `);
    nuevaVentana.document.close();
} else {
    alert("Por favor, permite las ventanas emergentes.");
}
}

    // En tu archivo de servicio de ventas:
// se puede agreagr esto al final  sino siurve se quita
//detalles:factura_detalle(cantidad, subtotal, producto:id_producto(nombre))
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
      detalles:factura_detalle(cantidad, subtotal, producto:id_producto(nombre))
    `)
    .eq('estado', 'Pendiente')
    .order('fecha_facturacion', { ascending: true }); // Las más viejas primero para despachar en orden

  if (error) {
    console.error("Error Supabase:", error);
    throw error;
  }
  return data;
}

async actualizarEstadoVenta(idFactura: number, datosPago: any) {
  const { data, error } = await this.supabase.client
    .from('factura')
    .update({
      estado: datosPago.estado,
      tipo_pago: datosPago.metodo_pago,
      tipo_cambio: datosPago.tasaCambio, // Mapeamos 'metodo_pago' a la columna 'tipo_pago'
      // IMPORTANTE: Solo deja las siguientes dos líneas si agregaste 
      // estas columnas a tu tabla 'factura' en SQL. 
      // Si no las has agregado, coméntalas con // para que no den error.
      monto_recibido: datosPago.monto_recibido, 
      cambio: datosPago.cambio,
      
      id_cajero: datosPago.id_cajero 
    })
    .eq('id', idFactura)
    .select();

  if (error) {
    console.error("Error en Supabase:", error.message);
    throw error;
  }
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
// automáticamente para que sea atómico.
 // ventas-http.service.ts
async anularFactura(idFactura: number, idUsuario: number) {
  const { data, error } = await this.supabase.client.rpc('anular_factura_stock', {
    p_id_factura: idFactura,
    p_id_usuario: idUsuario 
  });

  if (error) throw error;
  return data;
}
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
//import { createClient } from '@supabase/supabase-js';
/*
export default {
  async fetch(request: Request, env: any): Promise<Response> {
    //constructor(private supabase: SupabaseService) {}
    //const supabase = createClient(env.SUPABASE_URL, env.SUPABASE_KEY);
    const url = new URL(request.url);
    
    

    // 1. Inicializar cliente de Supabase
    //const supabase = createClient(env.SUPABASE_URL, env.SUPABASE_KEY);
    
    const corsHeaders = {
      "Content-Type": "application/json",
      "Access-Control-Allow-Origin": "*",
      "Access-Control-Allow-Methods": "POST, OPTIONS",
      "Access-Control-Allow-Headers": "Content-Type",
    };

    // Manejar Preflight
    if (request.method === "OPTIONS") {
      return new Response(null, { headers: corsHeaders });
    }

    // --------------------------------------------------------
    // POST: Obtener productos con stock
    // --------------------------------------------------------
    if (url.pathname === "/productos" && request.method === "POST") {
      const { data, error } = await supabase
        .from('productos')
        .select('*')
        .gt('stock', 0);

      if (error) return new Response(JSON.stringify({ error: error.message }), { status: 500, headers: corsHeaders });

      return new Response(JSON.stringify(data), { headers: corsHeaders });
    }

    // --------------------------------------------------------
    // POST: Crear factura y actualizar stock
    // --------------------------------------------------------
    if (url.pathname === "/facturar" && request.method === "POST") {
      const { cliente, items, total } = await request.json() as any;

      // 1. Insertar la factura principal
      const { data: factura, error: errorFactura } = await supabase
        .from('facturas')
        .insert([{ cliente, total }])
        .select()
        .single();

      if (errorFactura) return new Response(JSON.stringify({ error: errorFactura.message }), { status: 500, headers: corsHeaders });

      const facturaId = factura.id;

      // 2. Preparar los detalles para una inserción masiva (más eficiente que un loop)
      const detalles = items.map((item: any) => ({
        factura_id: facturaId,
        producto_id: item.id,
        cantidad: item.cantidad,
        precio_unitario: item.precio
      }));

      const { error: errorDetalles } = await supabase
        .from('detalles_factura')
        .insert(detalles);

      if (errorDetalles) return new Response(JSON.stringify({ error: errorDetalles.message }), { status: 500, headers: corsHeaders });

      // 3. Actualizar el stock
      // Nota: Supabase no tiene un "UPDATE SET stock = stock - X" masivo directo vía API. 
      // Lo ideal es hacerlo mediante una función RPC o uno por uno como hacías en D1:
      for (const item of items) {
        // Obtenemos el stock actual primero para restar (o usamos una RPC en Supabase)
        await supabase.rpc('descontar_stock', { 
          p_id: item.id, 
          p_cantidad: item.cantidad 
        });
      }

      return new Response(JSON.stringify({ success: true, id: facturaId }), { headers: corsHeaders });
    }

    return new Response("Not Found", { status: 404, headers: corsHeaders });
  }
  
}
  */
