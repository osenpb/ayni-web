import {
  AfterViewInit,
  ChangeDetectionStrategy,
  Component,
  ElementRef,
  OnDestroy,
  computed,
  effect,
  inject,
  input,
  signal,
  untracked,
  viewChild,
} from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { RouterLink } from '@angular/router';

import { HotelResponse } from '../../../../interfaces';
import { ROTULOS, VECINOS, areaYCentroide, nombreEnMapa, nombreLegible, normalizarNombre } from '../../../../shared/utils/map-geo';
import { HotelMapModalComponent } from '../hotel-map-modal/hotel-map-modal.component';

interface Pin {
  hotel: HotelResponse;
  x: number;
  y: number;
  delay: number;
}

interface Departamento {
  nombre: string;
  etiqueta: string;
  cx: number;
  cy: number;
  grande: boolean;
  hoteles: number;
  d: string;
  tono: number;
  conHoteles: boolean;
}

type Ring = [number, number][];

/** Escala de la proyección: solo define el tamaño interno del viewBox. */
const ESCALA = 100;
/** Latitud de referencia para corregir la distorsión horizontal (Perú está cerca del ecuador). */
const COS_LAT = Math.cos((-9.5 * Math.PI) / 180);

/**
 * Pantalla principal: mapa ilustrado del Perú, dibujado en vector a partir de los límites departamentales.
 * Es plano y de pocos colores a propósito: se ve cuidado, carga al instante y no depende de imágenes externas.
 */
@Component({
  standalone: true,
  selector: 'app-hotel-map-hero',
  imports: [RouterLink, HotelMapModalComponent],
  templateUrl: './hotel-map-hero.component.html',
  styleUrl: './hotel-map-hero.component.css',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class HotelMapHeroComponent implements AfterViewInit, OnDestroy {
  private http = inject(HttpClient);

  hoteles = input<HotelResponse[]>([]);

  private wrapEl = viewChild.required<ElementRef<HTMLDivElement>>('wrapEl');
  private resizeObserver?: ResizeObserver;

  /** Contornos proyectados (unidades del viewBox) y sus extremos en grados. */
  private anillos: { nombre: string; rings: Ring[] }[] = [];
  private limites = { oeste: 0, norte: 0, ancho: 1, alto: 1 };
  private tam = signal({ w: 0, h: 0 });

  departamentos = signal<Departamento[]>([]);
  viewBox = signal('0 0 100 140');
  aspecto = signal(0.72);
  pins = signal<Pin[]>([]);
  modalAbierto = signal(false);
  hover = signal<string | null>(null);
  vecinos = signal('');
  rotulos = signal<{ texto: string; x: number; y: number; agua: boolean }[]>([]);

  conUbicacion = computed(() =>
    this.hoteles().filter((h) => h.latitud != null && h.longitud != null),
  );
  totalHoteles = computed(() => this.hoteles().length);
  totalDestinos = computed(
    () => new Set(this.hoteles().map((h) => h.departamento?.id).filter((id) => id != null)).size,
  );

  constructor() {
    effect(() => {
      this.hoteles();
      this.tam();
      const con = new Set(this.hoteles().map((h) => nombreEnMapa(h.departamento?.nombre ?? '')));
      untracked(() => this.departamentos.update((ds) => ds.map((d) => ({ ...d, conHoteles: con.has(d.nombre) }))));
      this.calcularPuntos();
    });
  }

  ngAfterViewInit(): void {
    this.resizeObserver = new ResizeObserver(() => {
      const el = this.wrapEl().nativeElement;
      this.tam.set({ w: el.clientWidth, h: el.clientHeight });
    });
    this.resizeObserver.observe(this.wrapEl().nativeElement);

    this.http.get<GeoJSON.FeatureCollection>('/geo/peru-departamentos.geojson').subscribe({
      next: (geo) => this.construir(geo),
      error: () => undefined, // sin contorno igual se ven los puntos
    });
  }

  ngOnDestroy(): void {
    this.resizeObserver?.disconnect();
  }

  private construir(geo: GeoJSON.FeatureCollection): void {
    const crudos = geo.features.map((f) => ({
      nombre: normalizarNombre(String((f.properties as { nombre?: string })?.nombre ?? '')),
      rings: this.leerAnillos(f.geometry),
    }));

    let oeste = Infinity, este = -Infinity, sur = Infinity, norte = -Infinity;
    for (const c of crudos) {
      for (const ring of c.rings) {
        for (const [lng, lat] of ring) {
          oeste = Math.min(oeste, lng); este = Math.max(este, lng);
          sur = Math.min(sur, lat); norte = Math.max(norte, lat);
        }
      }
    }
    const ancho = (este - oeste) * COS_LAT * ESCALA;
    const alto = (norte - sur) * ESCALA;
    this.limites = { oeste, norte, ancho, alto };
    this.anillos = crudos;

    const conHoteles = new Set(
      this.hoteles().map((h) => nombreEnMapa(h.departamento?.nombre ?? '')),
    );

    // Centroide del anillo más grande de cada departamento (sirve para colocar su nombre).
    const medidas = crudos.map((c) => {
      const proyectados = c.rings.map((r) => r.map(([lng, lat]) => this.proyectar(lng, lat)));
      return proyectados.map((r) => areaYCentroide(r)).sort((a, b) => b.area - a.area)[0] ?? { area: 0, cx: 0, cy: 0 };
    });
    const areaMax = Math.max(...medidas.map((m) => m.area));
    const porDep = new Map<string, number>();
    for (const h of this.hoteles()) {
      const n = nombreEnMapa(h.departamento?.nombre ?? '');
      porDep.set(n, (porDep.get(n) ?? 0) + 1);
    }

    this.vecinos.set(VECINOS.map(([lng, lat], k) => {
      const [x, y] = this.proyectar(lng, lat);
      return `${k === 0 ? 'M' : 'L'}${x.toFixed(2)},${y.toFixed(2)}`;
    }).join('') + 'Z');
    this.rotulos.set(ROTULOS.map((r) => {
      const [x, y] = this.proyectar(r.lng, r.lat);
      return { texto: r.texto, x, y, agua: !!r.agua };
    }));

    this.viewBox.set(`0 0 ${ancho.toFixed(2)} ${alto.toFixed(2)}`);
    this.aspecto.set(ancho / alto);
    this.departamentos.set(
      crudos.map((c, i) => ({
        nombre: c.nombre,
        etiqueta: nombreLegible(c.nombre),
        cx: medidas[i].cx,
        cy: medidas[i].cy,
        grande: medidas[i].area >= areaMax * 0.1,
        hoteles: porDep.get(c.nombre) ?? 0,
        tono: i % 4,
        conHoteles: conHoteles.has(c.nombre),
        d: c.rings
          .map((ring) =>
            ring
              .map(([lng, lat], k) => {
                const [x, y] = this.proyectar(lng, lat);
                return `${k === 0 ? 'M' : 'L'}${x.toFixed(2)},${y.toFixed(2)}`;
              })
              .join('') + 'Z',
          )
          .join(''),
      })),
    );
    this.calcularPuntos();
  }

  private proyectar(lng: number, lat: number): [number, number] {
    const { oeste, norte } = this.limites;
    return [(lng - oeste) * COS_LAT * ESCALA, (norte - lat) * ESCALA];
  }

  /** Posición en píxeles dentro del contenedor y separación de los hoteles que quedan casi juntos. */
  private calcularPuntos(): void {
    const { w, h } = this.tam();
    const { ancho, alto } = this.limites;
    if (!w || !h || this.anillos.length === 0) {
      this.pins.set([]);
      return;
    }
    const grupos: { x: number; y: number; hoteles: HotelResponse[] }[] = [];
    for (const hotel of this.conUbicacion()) {
      const [px, py] = this.proyectar(hotel.longitud!, hotel.latitud!);
      const x = (px / ancho) * w;
      const y = (py / alto) * h;
      const grupo = grupos.find((g) => Math.hypot(g.x - x, g.y - y) < 14);
      if (grupo) grupo.hoteles.push(hotel);
      else grupos.push({ x, y, hoteles: [hotel] });
    }

    const pins: Pin[] = [];
    for (const g of grupos) {
      g.hoteles.forEach((hotel, i) => {
        const angulo = i * 2.399963; // ángulo áureo: reparte en espiral sin solaparse
        const radio = g.hoteles.length === 1 ? 0 : 7 * Math.sqrt(i + 0.6);
        pins.push({ hotel, x: g.x + Math.cos(angulo) * radio, y: g.y + Math.sin(angulo) * radio, delay: 0 });
      });
    }
    pins.sort((a, b) => a.y - b.y).forEach((p, i) => (p.delay = 350 + i * 35));
    this.pins.set(pins);
  }

  private leerAnillos(geometry: GeoJSON.Geometry): Ring[] {
    if (geometry.type === 'Polygon') return [geometry.coordinates[0] as Ring];
    if (geometry.type === 'MultiPolygon') return geometry.coordinates.map((p) => p[0] as Ring);
    return [];
  }
}
