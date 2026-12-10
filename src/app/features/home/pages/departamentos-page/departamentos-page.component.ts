import { LucideAngularModule } from 'lucide-angular';
import { PROVEEDOR_ICONOS } from '../../../../shared/icons';
import { ChangeDetectionStrategy, Component, inject, signal, computed } from '@angular/core';
import { CommonModule } from '@angular/common';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { FormsModule } from '@angular/forms';
import { HttpClient } from '@angular/common/http';
import { forkJoin } from 'rxjs';
import { ReservaPublicService } from '../../../../services/reserva-public.service';
import { DepartamentoResponse, HotelResponse } from '../../interfaces';
import { HotelMapModalComponent } from '../../components/hotel-map-modal/hotel-map-modal.component';
import { nombreEnMapa, normalizarNombre } from '../../../../shared/utils/map-geo';
import { LoggerService } from '../../../../core/services/logger.service';

@Component({
  standalone: true,
  selector: 'app-departamentos-page',
  imports: [LucideAngularModule, CommonModule, RouterLink, FormsModule, HotelMapModalComponent],
  providers: [PROVEEDOR_ICONOS],
  templateUrl: './departamentos-page.component.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class DepartamentosPageComponent {

  private reservaPublicService = inject(ReservaPublicService);
  private logger = inject(LoggerService);
  private http = inject(HttpClient);
  private route = inject(ActivatedRoute);

  /** Silueta de cada departamento (para los que aún no tienen foto propia). */
  siluetas = signal<Map<string, string>>(new Map());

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
    const q = this.route.snapshot.queryParamMap.get('q');
    if (q) this.busqueda.set(q);
    this.loadDepartamentos();
    this.http.get<GeoJSON.FeatureCollection>('/geo/peru-departamentos.geojson').subscribe({
      next: (geo) => this.siluetas.set(this.construirSiluetas(geo)),
      error: () => undefined,
    });
  }

  private construirSiluetas(geo: GeoJSON.FeatureCollection): Map<string, string> {
    const cos = Math.cos((-9.5 * Math.PI) / 180);
    const mapa = new Map<string, string>();
    for (const f of geo.features) {
      const g = f.geometry;
      const anillos: [number, number][][] =
        g.type === 'Polygon' ? [g.coordinates[0] as [number, number][]]
        : g.type === 'MultiPolygon' ? g.coordinates.map((p) => p[0] as [number, number][]) : [];
      let x0 = Infinity, x1 = -Infinity, y0 = Infinity, y1 = -Infinity;
      for (const r of anillos) for (const [lng, lat] of r) {
        x0 = Math.min(x0, lng * cos); x1 = Math.max(x1, lng * cos); y0 = Math.min(y0, -lat); y1 = Math.max(y1, -lat);
      }
      const k = 80 / Math.max(x1 - x0, y1 - y0);
      const ox = (100 - (x1 - x0) * k) / 2, oy = (100 - (y1 - y0) * k) / 2;
      const d = anillos.map((r) => r.map(([lng, lat], i) => `${i ? 'L' : 'M'}${((lng * cos - x0) * k + ox).toFixed(1)},${((-lat - y0) * k + oy).toFixed(1)}`).join('') + 'Z').join('');
      mapa.set(normalizarNombre(String((f.properties as { nombre?: string })?.nombre ?? '')), d);
    }
    return mapa;
  }

  tieneFoto(nombre: string): boolean {
    return !!this.imagenesDepartamentos[nombre];
  }

  silueta(nombre: string): string | undefined {
    return this.siluetas().get(nombreEnMapa(nombre));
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
    return this.imagenesDepartamentos[nombre] ?? '';
  }

  getRegion(nombre: string): 'Costa' | 'Sierra' | 'Selva' | null {
    return this.regiones_por_dep[nombre] ?? null;
  }

  getDescripcion(nombre: string): string {
    return this.descripcionesDepartamentos[nombre] || 'Descubre este hermoso destino';
  }
}


