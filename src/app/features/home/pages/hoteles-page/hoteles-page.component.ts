import { LucideAngularModule } from 'lucide-angular';
import { PROVEEDOR_ICONOS } from '../../../../shared/icons';
import { ChangeDetectionStrategy, Component, inject, OnInit, signal, computed } from '@angular/core';
import { CommonModule } from '@angular/common';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { FormsModule } from '@angular/forms';
import { ReservaPublicService } from '../../../../services/reserva-public.service';
import { DepartamentoResponse, HotelResponse } from '../../interfaces';
import { LoggerService } from '../../../../core/services/logger.service';


@Component({
  standalone: true,
  selector: 'app-hoteles-page',
  imports: [LucideAngularModule, CommonModule, RouterLink, FormsModule],
  providers: [PROVEEDOR_ICONOS],
  templateUrl: './hoteles-page.component.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class HotelesPageComponent implements OnInit {

  private route = inject(ActivatedRoute);
  private reservaPublicService = inject(ReservaPublicService);
  private logger = inject(LoggerService);

  hoteles = signal<HotelResponse[]>([]);
  departamento = signal<DepartamentoResponse | null>(null);
  loading = signal(true);
  busqueda = signal<string>('');
  depId = signal<number | null>(null);

  // Computed para filtrar hoteles por búsqueda
  hotelesFiltrados = computed(() => {
    const termino = this.busqueda().toLowerCase().trim();
    if (!termino) {
      return this.hoteles();
    }
    return this.hoteles().filter(hotel =>
      hotel.nombre.toLowerCase().includes(termino) ||
      hotel.direccion?.toLowerCase().includes(termino)
    );
  });

  ngOnInit() {
    // Obtener el ID del departamento de la URL
    this.route.params.subscribe(params => {
      const id = params['depId'];
      if (id) {
        this.depId.set(+id);
        this.loadDepartamento(+id);
        this.loadHotelesByDepartamento(+id);
      } else {
        this.loadAllHoteles();
      }
    });
  }

  loadDepartamento(id: number) {
    this.reservaPublicService.getDepartamentoById(id).subscribe({
      next: (data) => {
        this.departamento.set(data);
      },
      error: (error) => {
        this.logger.error('Error al cargar departamento:', error);
      }
    });
  }

  loadHotelesByDepartamento(depId: number) {
    this.loading.set(true);
    this.reservaPublicService.getHotelesPorDepartamento(depId).subscribe({
      next: (data) => {
        this.hoteles.set(data.hoteles);
        this.loading.set(false);
      },
      error: (error) => {
        this.logger.error('Error al cargar hoteles:', error);
        this.loading.set(false);
      }
    });
  }

  loadAllHoteles() {
    this.loading.set(true);
    this.reservaPublicService.getHotelesList().subscribe({
      next: (data) => {
        this.hoteles.set(data);
        this.loading.set(false);
      },
      error: (error) => {
        this.logger.error('Error al cargar hoteles:', error);
        this.loading.set(false);
      }
    });
  }

  limpiarBusqueda(): void {
    this.busqueda.set('');
  }

  precioDesde(hotel: HotelResponse): number | null {
    const precios = (hotel.habitaciones ?? []).map((h) => h.precio).filter((p) => p > 0);
    return precios.length ? Math.min(...precios) : null;
  }

  // Imagen por defecto para hoteles sin imagen
  getImagenHotel(hotel: HotelResponse): string {
    if (hotel.imagenUrl) {
      return hotel.imagenUrl;
    }
    // Imágenes de hoteles de respaldo
    const imagenes = [
      'https://images.unsplash.com/photo-1566073771259-6a8506099945?w=500',
      'https://images.unsplash.com/photo-1582719508461-905c673771fd?w=500',
      'https://images.unsplash.com/photo-1542314831-068cd1dbfeeb?w=500',
      'https://images.unsplash.com/photo-1520250497591-112f2f40a3f4?w=500',
    ];
    return imagenes[hotel.id % imagenes.length];
  }
}


