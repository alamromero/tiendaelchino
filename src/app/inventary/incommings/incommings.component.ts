import { Component, OnInit, HostListener, ElementRef, ChangeDetectorRef, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute, Router, RouterModule, NavigationEnd } from '@angular/router';
import { filter } from 'rxjs/operators';
import { firstValueFrom } from 'rxjs';
import { NotifyService } from '../../services/notify.service';

import { InventaryHttpsService } from '../incommings/services/incommings-https.service';
import { InventaryCreateComponent } from "../components/inventary-create/inventary-create.component";


import { lastValueFrom } from 'rxjs';
// Importa tus servicios (ajusta las rutas)
import { SupabaseService } from '../../services/supabase.service';
import { AuthService } from '../../login/services/auth.service';
import { IconComponent } from '../../components/Icon/icon.component';

interface Producto {
  id: number;
  costo: number;
  codigo: string;
  descripcion: string;
  marca: { nombre: string; icono: string };
  sub_categoria: {
    nombre: string;
    icono: string;
    categoria: { nombre: string; icono: string };
  };
  inventario: { stock: number }[];
  articulo_variante_atr_val?: any[];
}

@Component({
  selector: 'incommings-page',
  templateUrl: 'incommings.component.html',
  styleUrl: 'incommings.component.scss',
  standalone: true,
  imports: [CommonModule, FormsModule, RouterModule, InventaryCreateComponent,IconComponent]
})

export class IncommingsComponent implements OnInit {
  searchTerm: string = '';
  products: Producto[] = [];
  filteredProducts: Producto[] = [];

  showModal: boolean = false;
  isCreateModalActive: boolean = false;
  isSaving: boolean = false;

  selectedProductsList: any[] = [];
  currentProductEditing: Producto | null = null;


  atributosDinamicos: { id_atributo?: number, nombre: string, valor: string }[] = [];
  listaAtributosMaestra: any[] = [];
  details: any = {
    category: '', subCategory: '', brand: '',
    cost: 0, code: '', attributes: '',
    stockActual: 0, cantidadSumar: 1
  };

  // Estado de carga y datos maestros
  //isSaving = false;
  proveedores: any[] = [];
  sucursales: any[] = [];
  articulos: any[] = []; // Para el buscador
  
  // Modelo de la entrada (Cabecera)
  nuevaEntrada = {
    id_proveedor: null,
    id_sucursal: null,
    evidencia: '',
    costo_neto: 0,
    costo_final: 0
  };

  // Carrito de productos (Detalle)
  listaDetalles: any[] = [];
  // Texto que el usuario escribe en el buscador
  textoBusqueda = '';
  // Lista de artículos que coinciden con la búsqueda
  articulosFiltrados: any[] = [];
  // El producto que el usuario seleccionó de la lista
  productoSeleccionado: any = null;

  constructor(
    private inventoryService: InventaryHttpsService,
    private notify: NotifyService,
    private router: Router,
    private route: ActivatedRoute,
    private eRef: ElementRef,
    private cdr: ChangeDetectorRef,
    private supabase: SupabaseService,
    private auth: AuthService
  ) {
    this.router.events.pipe(filter(event => event instanceof NavigationEnd)).subscribe(() => {
      this.isCreateModalActive = this.router.url.includes('modal:create');
    });
  }

  ngOnInit(): void { 
    this.loadProducts(); 
    this.initAtributosMaestros();
    this.cargarDatosMaestros();

    const modalElement = document.getElementById('modal-entrada');
  modalElement?.addEventListener('hidden.bs.modal', () => {
    this.limpiarFormulario();
  });
  }

  loadProducts(): void {
    this.inventoryService.getInventary().subscribe({
      next: (res: any) => this.products = res.data || [],
      error: (err) => console.error('Error al cargar productos:', err)
    });
  }


  initAtributosMaestros() {
    this.inventoryService.getAtributosMaestros().subscribe({
      next: (data) => {
        this.listaAtributosMaestra = data;
      },
      error: (err) => {
        console.error('Error cargando atributos maestros:', err);
        this.notify.error('No se pudieron cargar los tipos de atributos.');
      }
    });
  }

  formatAttributes(item: Producto): string {
    if (!item?.articulo_variante_atr_val || !Array.isArray(item.articulo_variante_atr_val)) return '';
    return item.articulo_variante_atr_val
      .map(rel => {
        const nombreAtr = rel?.atr_val?.atributo?.nombre || '';
        const valorAtr = rel?.atr_val?.valor || '';
        return (nombreAtr && valorAtr) ? `${nombreAtr}: ${valorAtr}` : '';
      })
      .filter(str => str !== '').join(', ');
  }

  onSearch(event: any): void {
    const value = (event.target as HTMLInputElement).value.toLowerCase().trim();
    this.searchTerm = value;

    if (!value) {
      this.filteredProducts = [];
      return;
    }

    const selectedIds = this.selectedProductsList.map(item => item.id_variante);

    this.filteredProducts = this.products.filter(p => {
      if (selectedIds.includes(p.id)) return false;

      const desc = (p.descripcion || '').toLowerCase();
      const cod = (p.codigo || '').toLowerCase();
      const marc = (p.marca?.nombre || '').toLowerCase();
      const cat = (p.sub_categoria?.nombre || '').toLowerCase();
      // const attrs = this.formatAttributes(p).toLowerCase();
      // || attrs.includes(value)
      return desc.includes(value) || cod.includes(value) || marc.includes(value) || cat.includes(value);
    });
  }

  selectItem(item: any): void {
    this.currentProductEditing = item;
    this.searchTerm = item.descripcion;
    this.filteredProducts = [];

    this.atributosDinamicos = item.articulo_variante_atr_val?.map((rel: any) => ({
      id_atributo: rel.atr_val?.atributo?.id,
      nombre: rel.atr_val?.atributo?.nombre,
      valor: rel.atr_val?.valor || ''
    })) || [];
    
    if (this.atributosDinamicos.length === 0) {
      this.agregarAtributoVacio();
    }

    const stockBase = item.inventario?.[0]?.stock || 0;
    this.details = {
      sub: item.sub_categoria?.nombre || '',
      brand: item.marca?.nombre || '',
      cost: item.costo || 0,
      code: item.codigo || '',
      stockActual: stockBase,
      cantidadSumar: 1
    };
  }

  
  openModal(): void { this.filteredProducts = []; if (this.currentProductEditing) this.showModal = true; }
  closeModal(): void { this.showModal = false; this.isCreateModalActive = false; }

  confirmAdd(): void {
    if (this.currentProductEditing) {
      const atributosValidos = this.atributosDinamicos.filter(a => a.id_atributo && a.valor.trim() !== '');  

      const itemParaLista = {
        id_variante: this.currentProductEditing.id,
        descripcion: this.currentProductEditing.descripcion,
        sub: this.currentProductEditing?.sub_categoria?.nombre,
        marca: this.details.brand,
        codigo: this.details.code,
        costo: this.details.cost,
        stockPrevio: this.details.stockActual,
        cantidadIngreso: this.details.cantidadSumar,
        stockFinal: this.details.stockActual + this.details.cantidadSumar,

        atributosArray: atributosValidos,
        atributosFinales: atributosValidos.map(a => {
          const nombreAtr = this.listaAtributosMaestra.find(m => m.id === a.id_atributo)?.nombre;
          return `${nombreAtr}: ${a.valor}`;
        }).join(' | ')
      };

      this.selectedProductsList.push(itemParaLista);
      this.closeModal();
      this.currentProductEditing = null;
      this.cdr.detectChanges();
    }
  }

  removeItem(index: number): void { this.selectedProductsList.splice(index, 1); }

  @HostListener('document:click', ['$event'])
  clickout(event: any) {
    if (!this.eRef.nativeElement.contains(event.target)) this.filteredProducts = [];
  }

  async registrarEntradaCompleta() {
    if (this.selectedProductsList.length === 0 || this.isSaving) return;

    this.isSaving = true;
    this.cdr.detectChanges();

    let exitosos = 0;
    let fallidos = 0;

    try {
      for (const item of this.selectedProductsList) {
        try {
          await firstValueFrom(this.inventoryService.updateStock(item.id_variante, item.stockFinal));

          await firstValueFrom(this.inventoryService.updateVariante(item.id_variante, { costo: item.costo, codigo: item.codigo }));

          if (item.atributosArray && item.atributosArray.length > 0) {
            await this.inventoryService.linkAttributesToVariant(item.id_variante, item.atributosArray);
          }
          console.log("producto.>  " + JSON.stringify(item));

          exitosos++;
        } catch (err) {
          console.error(`Error procesando ${item.descripcion}:`, err);
          fallidos++;
        }
      }

      if (fallidos === 0) {
        this.notify.success(`✅ ¡Éxito!\n Se procesaron ${exitosos} productos correctamente.`);
      } else {
        this.notify.error(`⚠️ Finalizado con errores: ${exitosos} exitosos, ${fallidos} fallidos.`);
      }

      this.selectedProductsList = [];
      this.loadProducts();

    } catch (err) {
      console.error('Error crítico en el proceso:', err);
      this.notify.info('❌ Ocurrió un error inesperado al procesar la carga.');
    } finally {
      this.isSaving = false;
      this.cdr.detectChanges();
      console.log("Estado isSaving final:", this.isSaving);
    }
  }

  agregarAtributoVacio() {
    this.atributosDinamicos.push({ id_atributo: undefined, nombre: '', valor: '' });
  }

  eliminarAtributo(index: number) {
    this.atributosDinamicos.splice(index, 1);
  }

  redirectToCreate(): void { this.router.navigate(['/inventary/incommings', { outlets: { modal: ['create'] } }]); }
  closeCreateModal(): void { this.router.navigate(['/inventary/incommings', { outlets: { modal: null } }]); }





    ///aqui viene el codigo apra la entrada de productos por factura que se compro
    async cargarDatosMaestros() {
    // Carga proveedores, sucursales y productos para los selects/buscadores
    const { data: prov } = await this.supabase.client.from('proveedor').select('*');
    const { data: sucu } = await this.supabase.client.from('sucursal').select('*');
    // ESTO ES LO CORRECTO (para funciones RPC)
    const { data: arts, error } = await this.supabase.client.rpc('get_articulo_empaque');

    if (error) {
    console.error("Error al cargar artículos:", error);
    } else {
    this.articulos = arts || [];
    }
    
    this.proveedores = prov || [];
    this.sucursales = sucu || [];
    this.articulos = arts || [];
    }

  // --- LÓGICA DEL CARRITO ---

  

  quitarDetalle(index: number) {
    this.listaDetalles.splice(index, 1);
    this.actualizarTotales();
  }

  actualizarTotales() {
    const total = this.listaDetalles.reduce((acc, item) => acc + (item.cantidad * item.costo_neto_detalle), 0);
    this.nuevaEntrada.costo_neto = total;
    this.nuevaEntrada.costo_final = total; // Por defecto igual, el usuario puede editarlo
  }

  // --- ENVÍO AL RPC ---

  async guardarEntrada() {
    if (this.listaDetalles.length === 0) {
      alert("Debes agregar al menos un producto");
      return;
    }

    

    const idUsuario = this.auth.getUsuarioNumerico();
    
    if (!idUsuario) {
      alert("Sesión expirada");
      return;
    }

    this.isSaving = true; // Empieza el spinner

    try {
      const { error } = await this.supabase.client.rpc('registrar_entrada_productos', {
        p_id_usuario: idUsuario,
        p_id_proveedor: this.nuevaEntrada.id_proveedor,
        p_costo_neto: this.nuevaEntrada.costo_neto,
        p_costo_final: this.nuevaEntrada.costo_final,
        p_id_sucursal: this.nuevaEntrada.id_sucursal,
        p_evidencia: this.nuevaEntrada.evidencia,
        p_detalles: this.listaDetalles // Enviamos el array tal cual, Supabase lo entiende como JSONB
      });

      if (error) throw error;

      //aqui va el toast que dice que se guardo
      const modalElement = document.getElementById('modal-entrada');
    const modalInstance = (window as any).bootstrap.Modal.getInstance(modalElement);
    modalInstance?.hide();
      this.limpiarFormulario();
      // Aquí podrías cerrar el modal con JS nativo o una referencia de ViewChild
    } catch (e: any) {
      console.error(e);
      alert("Error: " + e.message);
    } finally {
      this.isSaving = false;
    }
  }

  limpiarFormulario() {
    this.listaDetalles = [];
    this.nuevaEntrada = {
      id_proveedor: null,
      id_sucursal: null,
      evidencia: '',
      costo_neto: 0,
      costo_final: 0
    };
    this.textoBusqueda = '';
    this.articulosFiltrados = [];
    this.productoSeleccionado = null;
    // En tu .ts, cuando abras el modal o en el ngOnInit
    const modal = document.getElementById('modal-entrada');
    if (modal) {
    modal.removeAttribute('aria-hidden');
    }
  }

  // Método para filtrar mientras se escribe
 filtrarProductos() {
  if (!this.textoBusqueda) {
    this.articulosFiltrados = [];
    return;
  }
  
  const busqueda = this.textoBusqueda.toLowerCase();
  this.articulosFiltrados = this.articulos.filter(art => 
    art.nombre.toLowerCase().includes(busqueda) || 
    art.sku?.toLowerCase().includes(busqueda) // Si manejas códigos de barra o SKU
  ).slice(0, 8); // Limitamos a 8 resultados para no tapar la pantalla
 }

 // Al hacer clic en un resultado
 seleccionarProducto(prod: any) {
  this.productoSeleccionado = prod;
  this.textoBusqueda = prod.nombre;
  this.articulosFiltrados = [];
 }

 agregarAlCarrito(cantInput: HTMLInputElement, costoInput: HTMLInputElement) {
  //const costo = Number(costoInput.value);
  //const cantidad = Number(cantInput.value);

  if (!this.productoSeleccionado) {
    alert("Por favor, selecciona un producto de la lista");
    return;
  }

  // EL TRUCO ESTÁ AQUÍ: Convertir el valor a número
  const cantidad = Number(cantInput.value);
  const costo = Number(costoInput.value);

  if (cantidad <= 0 || costo <= 0) {
    alert("Cantidad y costo deben ser mayores a 0");
    return;
  }

  // Agregamos al arreglo que se enviará al RPC
  this.listaDetalles.push({
    id_art_variante: this.productoSeleccionado.id,
    nombre_producto: this.productoSeleccionado.nombre, // Solo para la vista
    cantidad: cantidad,
    costo_neto_detalle: costo,
    precio_venta_detalle: this.productoSeleccionado.precio_venta // Opcional: sugerir el actual
  });

  // Limpiamos los campos para el siguiente producto
  this.textoBusqueda = '';
  this.productoSeleccionado = null;
  //costoInput.value = '';
  //cantInput.value = '1';
  this.actualizarTotales();
}

cerrarModalLimpio() {
  // 1. Quita el foco del botón actual para que Chrome no proteste por el aria-hidden
  if (document.activeElement instanceof HTMLElement) {
    document.activeElement.blur();
  }

  // 2. Resetea tus variables de la entrada
  this.limpiarFormulario();
}

}

