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
  viewChild,
} from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { RouterLink } from '@angular/router';
import * as L from 'leaflet';

import { HotelResponse } from '../../../../interfaces';
import { HotelMapModalComponent } from '../hotel-map-modal/hotel-map-modal.component';

interface Pin {
  hotel: HotelResponse;
  x: number;
  y: number;
  delay: number;
}

type Ring = [number, number][];

/** Límites del Perú (sur-oeste, nor-este) con un pequeño margen. */
const PERU_BOUNDS = L.latLngBounds([-18.45, -81.45], [0.1, -68.5]);

/**
 * Imagen satelital de Esri. Para producción conviene revisar los términos de uso del proveedor
 * o cambiar esta URL por otro (MapTiler, Mapbox, Stadia...).
 */
const TILE_URL =
  'https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}';
const TILE_ATTRIBUTION = 'Imágenes © Esri, Maxar, Earthstar Geographics';

/**
 * Pantalla principal: mapa decorativo del Perú con un punto por hotel.
 * Leaflet solo aporta las imágenes y la proyección (el mapa es estático); el velo oscuro fuera del
 * país y los puntos se dibujan encima para controlar el estilo.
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

  private mapEl = viewChild.required<ElementRef<HTMLDivElement>>('mapEl');
  private maskEl = viewChild.required<ElementRef<HTMLCanvasElement>>('maskEl');

  private map?: L.Map;
  private resizeObserver?: ResizeObserver;
  private departamentos: Ring[][] = [];
  private listo = signal(false);

  pins = signal<Pin[]>([]);
  modalAbierto = signal(false);

  conUbicacion = computed(() =>
    this.hoteles().filter((h) => h.latitud != null && h.longitud != null),
  );
  totalHoteles = computed(() => this.hoteles().length);
  totalDestinos = computed(
    () => new Set(this.hoteles().map((h) => h.departamento?.id).filter((id) => id != null)).size,
  );

  constructor() {
    // Recalcula los puntos cuando llegan (o cambian) los hoteles y el mapa ya está listo.
    effect(() => {
      this.hoteles();
      if (this.listo()) {
        this.redibujar();
      }
    });
  }

  ngAfterViewInit(): void {
    this.map = L.map(this.mapEl().nativeElement, {
      zoomControl: false,
      dragging: false,
      scrollWheelZoom: false,
      doubleClickZoom: false,
      boxZoom: false,
      keyboard: false,
      touchZoom: false,
      zoomSnap: 0,
      attributionControl: true,
    });
    this.map.attributionControl.setPrefix(false);
    L.tileLayer(TILE_URL, { attribution: TILE_ATTRIBUTION, maxZoom: 9 }).addTo(this.map);
    this.ajustar();

    this.http.get<GeoJSON.FeatureCollection>('/geo/peru-departamentos.geojson').subscribe({
      next: (geo) => {
        this.departamentos = geo.features.map((f) => this.anillos(f.geometry));
        this.redibujar();
      },
      error: () => this.redibujar(), // sin contorno igual se ven mapa y puntos
    });

    this.resizeObserver = new ResizeObserver(() => {
      this.ajustar();
      this.redibujar();
    });
    this.resizeObserver.observe(this.mapEl().nativeElement);
    this.listo.set(true);
  }

  ngOnDestroy(): void {
    this.resizeObserver?.disconnect();
    this.map?.remove();
  }

  private ajustar(): void {
    if (!this.map) return;
    this.map.invalidateSize(false);
    const { clientWidth: w, clientHeight: h } = this.mapEl().nativeElement;
    if (w === 0 || h === 0) return;
    // En pantallas anchas se deja aire a la izquierda para que el título no tape la costa.
    const izquierda = w >= 1024 ? 130 : 16;
    this.map.fitBounds(PERU_BOUNDS, {
      animate: false,
      paddingTopLeft: [izquierda, 16],
      paddingBottomRight: [16, 16],
    });
  }

  private redibujar(): void {
    if (!this.map) return;
    this.dibujarVelo();
    this.calcularPuntos();
  }

  /** Oscurece todo lo que está fuera del Perú y dibuja la división por departamentos. */
  private dibujarVelo(): void {
    const canvas = this.maskEl().nativeElement;
    const { clientWidth: w, clientHeight: h } = this.mapEl().nativeElement;
    const dpr = window.devicePixelRatio || 1;
    canvas.width = w * dpr;
    canvas.height = h * dpr;
    const ctx = canvas.getContext('2d');
    if (!ctx || !this.map) return;
    ctx.scale(dpr, dpr);
    ctx.clearRect(0, 0, w, h);

    ctx.fillStyle = 'rgba(9, 16, 21, 0.9)';
    ctx.fillRect(0, 0, w, h);

    const trazar = (anillo: Ring) => {
      anillo.forEach(([lng, lat], i) => {
        const p = this.map!.latLngToContainerPoint([lat, lng]);
        if (i === 0) ctx.moveTo(p.x, p.y);
        else ctx.lineTo(p.x, p.y);
      });
      ctx.closePath();
    };

    // Cada departamento se recorta por separado, así los traslapes no dejan huecos ni islas.
    ctx.globalCompositeOperation = 'destination-out';
    for (const dep of this.departamentos) {
      for (const anillo of dep) {
        ctx.beginPath();
        trazar(anillo);
        ctx.fill();
      }
    }

    ctx.globalCompositeOperation = 'source-over';
    ctx.lineJoin = 'round';
    ctx.strokeStyle = 'rgba(255, 244, 230, 0.28)';
    ctx.lineWidth = 0.7;
    for (const dep of this.departamentos) {
      for (const anillo of dep) {
        ctx.beginPath();
        trazar(anillo);
        ctx.stroke();
      }
    }
  }

  /** Proyecta los hoteles y separa un poco los que quedan casi en el mismo lugar. */
  private calcularPuntos(): void {
    if (!this.map) return;
    const grupos: { x: number; y: number; hoteles: HotelResponse[] }[] = [];

    for (const hotel of this.conUbicacion()) {
      const p = this.map.latLngToContainerPoint([hotel.latitud!, hotel.longitud!]);
      const grupo = grupos.find((g) => Math.hypot(g.x - p.x, g.y - p.y) < 14);
      if (grupo) {
        grupo.hoteles.push(hotel);
      } else {
        grupos.push({ x: p.x, y: p.y, hoteles: [hotel] });
      }
    }

    const pins: Pin[] = [];
    for (const g of grupos) {
      g.hoteles.forEach((hotel, i) => {
        const angulo = i * 2.399963; // ángulo áureo: reparte en espiral sin solaparse
        const radio = g.hoteles.length === 1 ? 0 : 7 * Math.sqrt(i + 0.6);
        pins.push({
          hotel,
          x: g.x + Math.cos(angulo) * radio,
          y: g.y + Math.sin(angulo) * radio,
          delay: 0,
        });
      });
    }
    // Aparición escalonada de norte a sur
    pins.sort((a, b) => a.y - b.y).forEach((p, i) => (p.delay = 350 + i * 35));
    this.pins.set(pins);
  }

  private anillos(geometry: GeoJSON.Geometry): Ring[] {
    if (geometry.type === 'Polygon') {
      return [geometry.coordinates[0] as Ring];
    }
    if (geometry.type === 'MultiPolygon') {
      return geometry.coordinates.map((poligono) => poligono[0] as Ring);
    }
    return [];
  }
}
