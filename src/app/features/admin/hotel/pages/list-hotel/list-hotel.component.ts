import { LucideAngularModule } from 'lucide-angular';
import { PROVEEDOR_ICONOS } from '../../../../../shared/icons';
import { ChangeDetectionStrategy, Component, inject, OnInit, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { FormsModule } from '@angular/forms';
import { HotelService } from '../../../../../services/hotel.service';
import { DepartamentoService } from '../../../../../services/departamento.service';
import { DepartamentoResponse, HotelResponse } from '../../../../../interfaces';
import { LoggerService } from '../../../../../core/services/logger.service';
import { NotificationService } from '../../../../../core/services/notification.service';

@Component({
  standalone: true,
  selector: 'app-list-hotel',
  imports: [LucideAngularModule, CommonModule, RouterLink, FormsModule],
  providers: [PROVEEDOR_ICONOS],
  templateUrl: './list-hotel.component.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class ListHotelPageComponent implements OnInit {
  private hotelService = inject(HotelService);
  private departamentoService = inject(DepartamentoService);
  private route = inject(ActivatedRoute);
  private router = inject(Router);
  private logger = inject(LoggerService);
  private notification = inject(NotificationService);

  departamentoId = signal<number | null>(null);
  departamento = signal<DepartamentoResponse | null>(null);
  hoteles = signal<HotelResponse[]>([]);
  loading = signal<boolean>(true);

  // Filtros de fecha
  fechaInicio = signal<string>('');
  fechaFin = signal<string>('');

  // Modal eliminar
  showModalEliminar = signal<boolean>(false);
  hotelSeleccionado = signal<HotelResponse | null>(null);
  procesando = signal<boolean>(false);
  successMessage = signal<string | null>(null);

  ngOnInit(): void {
    const depId = this.route.snapshot.paramMap.get('departamentoId');

    if (depId) {
      this.departamentoId.set(Number(depId));
      this.loadDepartamento(Number(depId));
      this.loadHoteles(Number(depId));
    } else {
      this.router.navigate(['/admin/hotel/list']);
    }
  }

  loadDepartamento(id: number): void {
    this.departamentoService.getById(id).subscribe({
      next: (dep) => this.departamento.set(dep),
      error: (err) => this.logger.error('Error cargando departamento:', err),
    });
  }

  loadHoteles(departamentoId: number): void {
    this.loading.set(true);
    this.hotelService.getByDepartamento(departamentoId).subscribe({
      next: (data) => {
        this.hoteles.set(data);
        this.loading.set(false);
      },
      error: (err) => {
        this.logger.error('Error cargando hoteles:', err);
        this.notification.error('No se pudieron cargar los hoteles. Intente nuevamente.');
        this.loading.set(false);
      },
    });
  }

  // Modal eliminar
  abrirModalEliminar(hotel: HotelResponse): void {
    this.hotelSeleccionado.set(hotel);
    this.showModalEliminar.set(true);
  }

  cerrarModalEliminar(): void {
    this.showModalEliminar.set(false);
    this.hotelSeleccionado.set(null);
  }

  confirmarEliminar(): void {
    const hotel = this.hotelSeleccionado();
    if (!hotel?.id) return;

    this.procesando.set(true);
    this.hotelService.delete(hotel.id).subscribe({
      next: () => {
        this.successMessage.set(`Hotel "${hotel.nombre}" eliminado exitosamente`);
        this.cerrarModalEliminar();
        this.procesando.set(false);

        // Recargar lista
        const depId = this.departamentoId();
        if (depId) {
          this.loadHoteles(depId);
        }

        // Ocultar mensaje después de 5 segundos
        setTimeout(() => this.successMessage.set(null), 5000);
      },
      error: (err) => {
        this.logger.error('Error eliminando hotel:', err);
        this.notification.error(err?.error?.message || 'Error al eliminar el hotel');
        this.procesando.set(false);
      },
    });
  }

  getCantidadHabitaciones(hotel: HotelResponse): number {
    return hotel.habitaciones?.length || 0;
  }
}




