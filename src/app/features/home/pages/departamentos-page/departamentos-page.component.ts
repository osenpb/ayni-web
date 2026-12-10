import { ChangeDetectionStrategy, Component, inject, signal, computed } from '@angular/core';
import { CommonModule } from '@angular/common';
import { RouterLink } from '@angular/router';
import { FormsModule } from '@angular/forms';
import { forkJoin } from 'rxjs';
import { ReservaPublicService } from '../../../../services/reserva-public.service';
import { DepartamentoResponse, HotelResponse } from '../../interfaces';
import { HotelMapModalComponent } from '../../components/hotel-map-modal/hotel-map-modal.component';
import { LoggerService } from '../../../../core/services/logger.service';

@Component({
  standalone: true,
  selector: 'app-departamentos-page',
  imports: [CommonModule, RouterLink, FormsModule, HotelMapModalComponent],
  templateUrl: './departamentos-page.component.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class DepartamentosPageComponent {

  private reservaPublicService = inject(ReservaPublicService);
  private logger = inject(LoggerService);

  departamentos = signal<DepartamentoResponse[]>([]);
  hoteles = signal<HotelResponse[]>([]);
  region = signal<'todas' | 'Costa' | 'Sierra' | 'Selva'>('todas');
  readonly regiones = ['todas', 'Costa', 'Sierra', 'Selva'] as const;
  mapaAbierto = signal(false);
  hotelesConUbicacion = computed(() => this.hoteles().filter((h) => h.latitud != null && h.longitud != null));

  /** Cantidad de hoteles y precio mínimo por departamento, calculados con los hoteles ya cargados. */
  resumen = computed(() => {
    const mapa = new Map<number, { hoteles: number; desde: number | null }>();
    for (const h of this.hoteles()) {
      const id = h.departamento?.id;
      if (id == null) continue;
      const r = mapa.get(id) ?? { hoteles: 0, desde: null };
      r.hoteles++;
      for (const hab of h.habitaciones ?? []) {
        if (hab.precio > 0 && (r.desde === null || hab.precio < r.desde)) r.desde = hab.precio;
      }
      mapa.set(id, r);
    }
    return mapa;
  });
  loading = signal<boolean>(true);
  busqueda = signal<string>('');

  // Computed para filtrar departamentos
  departamentosFiltrados = computed(() => {
    const termino = this.busqueda().toLowerCase().trim();
    const region = this.region();
    return this.departamentos().filter(
      (dep) =>
        (!termino || dep.nombre.toLowerCase().includes(termino)) &&
        (region === 'todas' || this.getRegion(dep.nombre) === region),
    );
  });

  /** Con la lista completa se destacan los dos primeros destinos (Lima y Cusco, si existen). */
  destacados = computed(() => this.departamentosFiltrados().length >= 6 && this.region() === 'todas' && !this.busqueda().trim());
  listaOrdenada = computed(() => {
    const lista = [...this.departamentosFiltrados()];
    if (!this.destacados()) return lista;
    const prioridad = (n: string) => (['Lima', 'Cusco', 'Cuzco'].indexOf(n) + 1 || 99);
    return lista.sort((a, b) => prioridad(a.nombre) - prioridad(b.nombre));
  });

  private regiones_por_dep: Record<string, 'Costa' | 'Sierra' | 'Selva'> = {
    Lima: 'Costa', Piura: 'Costa', Trujillo: 'Costa', 'La Libertad': 'Costa', Ica: 'Costa',
    Lambayeque: 'Costa', Tumbes: 'Costa', Tacna: 'Costa',
    Cusco: 'Sierra', Cuzco: 'Sierra', Arequipa: 'Sierra', Ancash: 'Sierra', Puno: 'Sierra', Cajamarca: 'Sierra',
    Loreto: 'Selva', 'Madre de Dios': 'Selva',
  };

  // Imágenes por departamento
  private imagenesDepartamentos: Record<string, string> = {
    'Lima': 'https://images.unsplash.com/photo-1531968455001-5c5272a41129?w=600',
    'Cusco': 'https://images.unsplash.com/photo-1526392060635-9d6019884377?w=600',
    'Cuzco': 'https://images.unsplash.com/photo-1526392060635-9d6019884377?w=600',
    'Arequipa': 'https://images.unsplash.com/photo-1580619305218-8423a7ef79b4?w=600',
    'Piura': 'https://images.unsplash.com/photo-1559827260-dc66d52bef19?w=600',
    'La Libertad': 'https://images.unsplash.com/photo-1583417319070-4a69db38a482?w=600',
    'Lambayeque': 'https://images.unsplash.com/photo-1599930113854-d6d7fd521f10?w=600',
    'Loreto': '/img/destinos/loreto.jpg',
    'Ancash': '/img/destinos/ancash.jpg',
    'Cajamarca': '/img/destinos/cajamarca.jpg',
    'Ica': '/img/destinos/ica.jpg',
    'Puno': 'https://freewalkingtoursperu.com/wp-content/uploads/2024/06/10-lugares-turisticos-en-puno_8.webp',
    'Tacna': 'https://images.unsplash.com/photo-1506905925346-21bda4d32df4?w=600',
    'Madre de Dios': 'https://images.unsplash.com/photo-1516026672322-bc52d61a55d5?w=600',
    'Tumbes': 'https://images.unsplash.com/photo-1507525428034-b723cf961d3e?w=600',
  };

  // Descripciones por departamento
  private descripcionesDepartamentos: Record<string, string> = {
    'Lima': 'La capital del Perú',
    'Cusco': 'La ciudad del Sol',
    'Cuzco': 'La ciudad del Sol',
    'Arequipa': 'La ciudad blanca',
    'Piura': 'Ciudad del eterno calor',
    'La Libertad': 'Cuna de la libertad',
    'Lambayeque': 'Tierra de los Mochicas',
    'Loreto': 'Puerta de la Amazonía',
    'Ica': 'Tierra del sol y vino',
    'Puno': 'Capital del folklore',
    'Tacna': 'Ciudad heroica',
    'Madre de Dios': 'Capital de la biodiversidad',
    'Tumbes': 'Playas del norte',
  };

  constructor() {
    this.loadDepartamentos();
  }

  loadDepartamentos() {
    this.loading.set(true);
    forkJoin({
      departamentos: this.reservaPublicService.getDepartamentosList(),
      hoteles: this.reservaPublicService.getHotelesList(),
    }).subscribe({
      next: ({ departamentos, hoteles }) => {
        this.departamentos.set(departamentos);
        this.hoteles.set(hoteles);
        this.loading.set(false);
      },
      error: (err) => {
        this.logger.error('Error cargando departamentos', err);
        this.loading.set(false);
      },
    });
  }

  buscar(): void {
    // El filtrado es reactivo con computed, no necesita hacer nada extra
  }

  limpiarBusqueda(): void {
    this.busqueda.set('');
  }

  getImagenDepartamento(nombre: string): string {
    return this.imagenesDepartamentos[nombre] ||
      `https://images.unsplash.com/photo-1506905925346-21bda4d32df4?w=600`;
  }

  getRegion(nombre: string): 'Costa' | 'Sierra' | 'Selva' | null {
    return this.regiones_por_dep[nombre] ?? null;
  }

  getDescripcion(nombre: string): string {
    return this.descripcionesDepartamentos[nombre] || 'Descubre este hermoso destino';
  }
}


