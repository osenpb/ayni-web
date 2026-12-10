import { ChangeDetectionStrategy, Component, inject, signal, OnInit } from '@angular/core';
import { CommonModule } from '@angular/common';
import { RouterLink } from '@angular/router';

import { ExperiencesGalleryComponent } from "../../components/experiences-gallery/experiences-gallery.component";
import { ReservaPublicService } from '../../../../services/reserva-public.service';
import { DepartamentoResponse } from '../../interfaces';
import { HotelResponse } from '../../../../interfaces';
import { HotelMapHeroComponent } from '../../components/hotel-map-hero/hotel-map-hero.component';
import { LoggerService } from '../../../../core/services/logger.service';

@Component({
  standalone: true,
  selector: 'app-home-page',
  imports: [CommonModule, RouterLink, ExperiencesGalleryComponent, HotelMapHeroComponent],
  templateUrl: './home-page.component.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class HomePageComponent implements OnInit {
  private reservaService = inject(ReservaPublicService);
  private logger = inject(LoggerService);

  departamentosDestacados = signal<DepartamentoResponse[]>([]);
  loading = signal<boolean>(true);

  hoteles = signal<HotelResponse[]>([]);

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
