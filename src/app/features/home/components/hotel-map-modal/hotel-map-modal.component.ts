import {
  AfterViewInit,
  ChangeDetectionStrategy,
  Component,
  ElementRef,
  HostListener,
  OnDestroy,
  inject,
  input,
  output,
  viewChild,
} from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Router } from '@angular/router';
import * as L from 'leaflet';

import { HotelResponse } from '../../../../interfaces';

const PERU_BOUNDS = L.latLngBounds([-18.45, -81.45], [0.1, -68.5]);
const TILE_URL =
  'https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}';

/**
 * Modal con el mapa interactivo: se puede arrastrar y acercar para separar los hoteles que quedan
 * juntos; al tocar un punto se abre su ficha con el enlace a los hoteles del destino.
 */
@Component({
  standalone: true,
  selector: 'app-hotel-map-modal',
  templateUrl: './hotel-map-modal.component.html',
  styleUrl: './hotel-map-modal.component.css',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class HotelMapModalComponent implements AfterViewInit, OnDestroy {
  private http = inject(HttpClient);
  private router = inject(Router);

  hoteles = input<HotelResponse[]>([]);
  cerrar = output<void>();

  private mapEl = viewChild.required<ElementRef<HTMLDivElement>>('mapEl');
  private map?: L.Map;
  private capa = L.layerGroup();

  @HostListener('document:keydown.escape')
  onEscape(): void {
    this.cerrar.emit();
  }

  ngAfterViewInit(): void {
    this.map = L.map(this.mapEl().nativeElement, {
      zoomControl: false,
      attributionControl: true,
      maxZoom: 14,
      // Límite holgado: uno ajustado al Perú forzaba el regreso al arrastrar con la vista completa.
      maxBounds: L.latLngBounds([-45, -105], [25, -40]),
      maxBoundsViscosity: 0.5,
      wheelPxPerZoomLevel: 90,
      zoomSnap: 0.25,
    });
    this.map.attributionControl.setPrefix(false);
    L.control.zoom({ position: 'bottomright', zoomInTitle: 'Acercar', zoomOutTitle: 'Alejar' }).addTo(this.map);
    L.tileLayer(TILE_URL, {
      attribution: 'Imágenes © Esri, Maxar, Earthstar Geographics',
      maxZoom: 14,
    }).addTo(this.map);
    this.encuadrar();

    this.http.get<GeoJSON.FeatureCollection>('/geo/peru-departamentos.geojson').subscribe({
      next: (geo) =>
        L.geoJSON(geo, {
          interactive: false,
          style: { color: '#fff4e6', weight: 0.8, opacity: 0.45, fill: false },
        }).addTo(this.map!),
      error: () => undefined, // sin contorno igual se ven mapa y puntos
    });

    this.capa.addTo(this.map);
    this.pintarMarcadores();
    this.map.on('zoomend', () => this.pintarMarcadores());
    // El modal aparece con animación: se recalcula el tamaño cuando termina.
    setTimeout(() => this.encuadrar(), 280);
  }

  /** Vista completa del territorio peruano; es también el máximo alejamiento permitido. */
  private encuadrar(): void {
    const map = this.map;
    if (!map) return;
    map.invalidateSize(false);
    map.setMinZoom(0);
    const zoom = map.getBoundsZoom(PERU_BOUNDS, false, L.point(24, 24));
    map.setMinZoom(zoom);
    map.fitBounds(PERU_BOUNDS, { animate: false, padding: [24, 24] });
    this.pintarMarcadores();
  }

  ngOnDestroy(): void {
    this.map?.remove();
  }

  /** Agrupa los hoteles que quedan a menos de ~30 px; al tocar un grupo el mapa se acerca a él. */
  private pintarMarcadores(): void {
    const map = this.map;
    if (!map) return;
    this.capa.clearLayers();
    const grupos: { x: number; y: number; hoteles: HotelResponse[] }[] = [];
    for (const h of this.hoteles()) {
      const p = map.latLngToContainerPoint([h.latitud!, h.longitud!]);
      const g = grupos.find((x) => Math.hypot(x.x - p.x, x.y - p.y) < 30);
      if (g) g.hoteles.push(h);
      else grupos.push({ x: p.x, y: p.y, hoteles: [h] });
    }
    for (const g of grupos) {
      if (g.hoteles.length === 1) {
        this.marcadorHotel(g.hoteles[0]).addTo(this.capa);
        continue;
      }
      const lat = g.hoteles.reduce((a, h) => a + h.latitud!, 0) / g.hoteles.length;
      const lng = g.hoteles.reduce((a, h) => a + h.longitud!, 0) / g.hoteles.length;
      const maxZoom = 12;
      const m = L.marker([lat, lng], {
        icon: L.divIcon({
          className: 'ayni-pin',
          html: `<span class="ayni-cluster">${g.hoteles.length}</span>`,
          iconSize: [34, 34],
          iconAnchor: [17, 17],
        }),
        title: `${g.hoteles.length} hoteles`,
      });
      m.on('click', () => {
        const limites = L.latLngBounds(g.hoteles.map((h) => [h.latitud!, h.longitud!] as [number, number]));
        map.fitBounds(limites.pad(0.6), { maxZoom, animate: true });
      });
      m.addTo(this.capa);
    }
  }

  private marcadorHotel(hotel: HotelResponse): L.Marker {
    const marcador = L.marker([hotel.latitud!, hotel.longitud!], {
      icon: L.divIcon({
        className: 'ayni-pin',
        html: '<span class="ayni-pin-dot"></span>',
        iconSize: [18, 18],
        iconAnchor: [9, 9],
      }),
      title: hotel.nombre,
      keyboard: true,
    });
    marcador.bindTooltip(this.tooltip(hotel), { direction: 'top', offset: [0, -10], className: 'ayni-tip' });
    marcador.bindPopup(this.ficha(hotel), { className: 'ayni-popup', closeButton: false, minWidth: 220 });
    return marcador;
  }

  private tooltip(h: HotelResponse): HTMLElement {
    const el = document.createElement('div');
    const t = document.createElement('strong');
    t.textContent = h.nombre;
    const d = document.createElement('span');
    d.textContent = h.departamento.nombre;
    el.append(t, d);
    return el;
  }

  private ficha(h: HotelResponse): HTMLElement {
    const el = document.createElement('div');
    el.className = 'ayni-ficha';
    if (h.imagenUrl) {
      const img = document.createElement('img');
      img.src = h.imagenUrl;
      img.alt = '';
      el.append(img);
    }
    const t = document.createElement('strong');
    t.textContent = h.nombre;
    const d = document.createElement('span');
    d.textContent = `${h.departamento.nombre} · ${h.direccion}`;
    const b = document.createElement('button');
    b.type = 'button';
    b.textContent = `Ver hoteles en ${h.departamento.nombre}`;
    b.addEventListener('click', () => {
      this.cerrar.emit();
      this.router.navigate(['/home/hoteles', h.departamento.id]);
    });
    el.append(t, d, b);
    return el;
  }
}
