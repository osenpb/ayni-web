import { LucideAngularModule } from 'lucide-angular';
import { PROVEEDOR_ICONOS } from '../../../../shared/icons';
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
import { ROTULOS, VECINOS, nombreEnMapa, nombreLegible, normalizarNombre } from '../../../../shared/utils/map-geo';

const PERU_BOUNDS = L.latLngBounds([-18.45, -81.45], [0.1, -68.5]);

/**
 * Modal con el mapa interactivo: se puede arrastrar y acercar para separar los hoteles que quedan
 * juntos; al tocar un punto se abre su ficha con el enlace a los hoteles del destino.
 */
@Component({
  standalone: true,
  selector: 'app-hotel-map-modal',
  templateUrl: './hotel-map-modal.component.html',
  imports: [LucideAngularModule],
  providers: [PROVEEDOR_ICONOS],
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
      attributionControl: false,
      maxZoom: 8,
      wheelPxPerZoomLevel: 90,
      zoomSnap: 0.25,
    });
    L.control.zoom({ position: 'bottomright', zoomInTitle: 'Acercar', zoomOutTitle: 'Alejar' }).addTo(this.map);
    this.encuadrar();

    this.http.get<GeoJSON.FeatureCollection>('/geo/peru-departamentos.geojson').subscribe({
      next: (geo) => {
        const tierra = L.polygon(VECINOS.map(([lng, lat]) => [lat, lng] as L.LatLngTuple), {
          interactive: false, className: 'ayni-tierra', fillColor: '#e9eef6', fillOpacity: 1, stroke: false,
        }).addTo(this.map!);
        for (const r of ROTULOS) {
          L.marker([r.lat, r.lng], {
            interactive: false,
            icon: L.divIcon({ className: r.agua ? 'ayni-rotulo ayni-agua' : 'ayni-rotulo', html: r.texto, iconSize: [0, 0] }),
          }).addTo(this.map!);
        }
        const conHoteles = new Set(this.hoteles().map((h) => nombreEnMapa(h.departamento?.nombre ?? '')));
        const nombre = (f?: GeoJSON.Feature) => normalizarNombre(String((f?.properties as { nombre?: string })?.nombre ?? ''));
        L.geoJSON(geo, {
          onEachFeature: (f, layer) => {
            const nombreDep = nombreLegible(nombre(f));
            const lb = (layer as L.Polygon).getBounds();
            // Permanente solo si la zona es grande; las chicas muestran el nombre al pasar el mouse.
            const grande = (lb.getEast() - lb.getWest()) * (lb.getNorth() - lb.getSouth()) >= 6;
            layer.bindTooltip(nombreDep, {
              permanent: grande, direction: 'center', sticky: !grande, className: grande ? 'ayni-dep-label' : 'ayni-dep-hover',
            });
            layer.on('mouseover', () => (layer as L.Path).setStyle({ fillColor: '#f5c030' }));
            layer.on('mouseout', () => (layer as L.GeoJSON).resetStyle?.());
          },
          style: (f) => {
            const i = geo.features.indexOf(f as GeoJSON.Feature) % 4;
            const on = conHoteles.has(nombre(f));
            return {
              color: '#ffffff', weight: 1.2, fillOpacity: 1,
              fillColor: on ? (i % 2 ? '#ffe08a' : '#ffd766') : (i % 2 ? '#f0f4fa' : '#e6edf8'),
            };
          },
        }).addTo(this.map!);
        tierra.bringToBack();
      },
      error: () => undefined, // sin contorno igual se ven los puntos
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
    // Se permite alejar hasta 2 niveles más que la vista completa del Perú.
    map.setMinZoom(Math.max(3, zoom - 1.5));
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
    const enMaximo = map.getZoom() >= map.getMaxZoom() - 0.01;
    for (const g of grupos) {
      if (enMaximo && g.hoteles.length > 1) {
        // Ya no se puede acercar más: se abren en espiral para poder elegir cada hotel.
        g.hoteles.forEach((hotel, i) => {
          const ang = i * 2.399963;
          const radio = 20 * Math.sqrt(i + 0.6);
          const ll = map.containerPointToLatLng(L.point(g.x + Math.cos(ang) * radio, g.y + Math.sin(ang) * radio));
          this.marcadorHotel(hotel, ll).addTo(this.capa);
        });
        continue;
      }
      if (g.hoteles.length === 1) {
        this.marcadorHotel(g.hoteles[0]).addTo(this.capa);
        continue;
      }
      const lat = g.hoteles.reduce((a, h) => a + h.latitud!, 0) / g.hoteles.length;
      const lng = g.hoteles.reduce((a, h) => a + h.longitud!, 0) / g.hoteles.length;
      const maxZoom = map.getMaxZoom();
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

  private marcadorHotel(hotel: HotelResponse, posicion?: L.LatLng): L.Marker {
    const marcador = L.marker(posicion ?? [hotel.latitud!, hotel.longitud!], {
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
