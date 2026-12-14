import { LucideAngularModule } from 'lucide-angular';
import { PROVEEDOR_ICONOS } from '../../../../shared/icons';
import { ChangeDetectionStrategy, Component, computed, inject, signal, OnInit } from '@angular/core';
import { CommonModule } from '@angular/common';
import { Router, RouterLink } from '@angular/router';

import { ExperiencesGalleryComponent } from "../../components/experiences-gallery/experiences-gallery.component";
import { ReservaPublicService } from '../../../../services/reserva-public.service';
import { DepartamentoResponse } from '../../interfaces';
import { HotelResponse } from '../../../../interfaces';
import { HotelMapHeroComponent } from '../../components/hotel-map-hero/hotel-map-hero.component';
import { LoggerService } from '../../../../core/services/logger.service';

@Component({
  standalone: true,
  selector: 'app-home-page',
  imports: [LucideAngularModule, CommonModule, RouterLink, ExperiencesGalleryComponent, HotelMapHeroComponent],
  providers: [PROVEEDOR_ICONOS],
  templateUrl: './home-page.component.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class HomePageComponent implements OnInit {
  private reservaService = inject(ReservaPublicService);
  private logger = inject(LoggerService);
  private router = inject(Router);

  buscarDestino(texto: string): void {
    const q = texto.trim();
    this.router.navigate(['/home/departamentos'], q ? { queryParams: { q } } : {});
  }

  departamentosDestacados = signal<DepartamentoResponse[]>([]);
  loading = signal<boolean>(true);

  hoteles = signal<HotelResponse[]>([]);

  /** Lugares de la portada: foto propia y enlace al destino (si ya está cargado). */
  lugares = computed(() => {
    const idDe = (nombre: string) => this.hoteles().find((h) => h.departamento?.nombre === nombre)?.departamento?.id;
    return [
      { nombre: 'Ancash', frase: 'Lagunas de la Cordillera Blanca', img: '/img/destinos/ancash.jpg' },
      { nombre: 'Ica', frase: 'Dunas y oasis de Huacachina', img: '/img/destinos/ica.jpg' },
      { nombre: 'Loreto', frase: 'La selva amazónica', img: '/img/destinos/loreto.jpg' },
      { nombre: 'Cajamarca', frase: 'Calles coloniales y campiña', img: '/img/destinos/cajamarca.jpg' },
    ].map((l) => {
      const id = idDe(l.nombre);
      return { ...l, enlace: id != null ? ['/home/hoteles', id] : ['/home/departamentos'] };
    });
  });
  totalHoteles = computed(() => this.hoteles().length);
  totalDestinos = computed(
    () => new Set(this.hoteles().flatMap((h) => h.departamento?.id ?? [])).size,
  );

  ngOnInit(): void {
    this.loadDepartamentosDestacados();
    this.loadHoteles();
  }

  private loadHoteles(): void {
    this.reservaService.getHotelesList().subscribe({
      next: (data) => this.hoteles.set(data),
      error: (err) => this.logger.error('Error cargando hoteles para el mapa:', err),
    });
  }

  loadDepartamentosDestacados(): void {
    this.reservaService.getDepartamentos().subscribe({
      next: (data) => {
        this.departamentosDestacados.set(data.slice(0, 4));
        this.loading.set(false);
      },
      error: (err) => {
        this.logger.error('Error cargando departamentos:', err);
        this.loading.set(false);
      },
    });
  }
}
