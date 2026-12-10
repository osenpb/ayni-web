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

  @HostListener('document:keydown.escape')
  onEscape(): void {
    this.cerrar.emit();
  }

  ngAfterViewInit(): void {
    this.map = L.map(this.mapEl().nativeElement, {
      zoomControl: false,
      attributionControl: true,
      minZoom: 5,
      maxZoom: 11,
      maxBounds: PERU_BOUNDS.pad(0.25),
      zoomSnap: 0.25,
    });
    this.map.attributionControl.setPrefix(false);
    L.control.zoom({ position: 'bottomright', zoomInTitle: 'Acercar', zoomOutTitle: 'Alejar' }).addTo(this.map);
    L.tileLayer(TILE_URL, {
      attribution: 'Imágenes © Esri, Maxar, Earthstar Geographics',
      maxZoom: 11,
    }).addTo(this.map);
    this.map.fitBounds(PERU_BOUNDS, { animate: false });

    this.http.get<GeoJSON.FeatureCollection>('/geo/peru-departamentos.geojson').subscribe({
      next: (geo) =>
        L.geoJSON(geo, {
          interactive: false,
          style: { color: '#fff4e6', weight: 0.8, opacity: 0.45, fill: false },
        }).addTo(this.map!),
      error: () => undefined, // sin contorno igual se ven mapa y puntos
    });

    for (const hotel of this.hoteles()) {
      const marcador = L.marker([hotel.latitud!, hotel.longitud!], {
        icon: L.divIcon({
          className: 'ayni-pin',
          html: '<span class="ayni-pin-dot"></span>',
          iconSize: [18, 18],
          iconAnchor: [9, 9],
        }),
        title: hotel.nombre,
        keyboard: true,
      }).addTo(this.map);
      marcador.bindTooltip(this.tooltip(hotel), {
        direction: 'top',
        offset: [0, -10],
        className: 'ayni-tip',
      });
      marcador.bindPopup(this.ficha(hotel), { className: 'ayni-popup', closeButton: false, minWidth: 220 });
    }
    // El modal aparece con animación: se recalcula el tamaño cuando termina.
    setTimeout(() => this.map?.invalidateSize(), 260);
  }

  ngOnDestroy(): void {
    this.map?.remove();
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
