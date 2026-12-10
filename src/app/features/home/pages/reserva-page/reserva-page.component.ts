import { LucideAngularModule } from 'lucide-angular';
import { PROVEEDOR_ICONOS } from '../../../../shared/icons';
import { ChangeDetectionStrategy, Component, OnInit, computed, inject, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { forkJoin } from 'rxjs';
import {
  HabitacionOcupacion,
  HabitacionResponse,
  HotelDetalleResponse,
  ReservaRequest,
} from '../../../../interfaces';
import { ReservaPublicService } from '../../../../services/reserva-public.service';
import { AuthService } from '../../../../core/services/auth.service';
import { LoggerService } from '../../../../core/services/logger.service';
import { CurrencySolPipe } from '../../../../shared/pipes/currency-sol.pipe';
import { DateRangePickerComponent } from '../../../../shared/components/date-range-picker/date-range-picker.component';
import { addDaysIso, formatoCorto, isoDateFromToday, nightsBetween, parseIsoDate } from '../../../../shared/utils/local-date';

/** Días hacia adelante que se pueden reservar (y que consulta el calendario). */
const VENTANA_DIAS = 365;

@Component({
  standalone: true,
  selector: 'app-reserva-page',
  imports: [LucideAngularModule, CommonModule, RouterLink, CurrencySolPipe, DateRangePickerComponent],
  providers: [PROVEEDOR_ICONOS],
  templateUrl: './reserva-page.component.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class ReservaPageComponent implements OnInit {
  private route = inject(ActivatedRoute);
  private router = inject(Router);
  private reservaService = inject(ReservaPublicService);
  private authService = inject(AuthService);
  private logger = inject(LoggerService);

  hotelId = signal<number | null>(null);
  hotelData = signal<HotelDetalleResponse | null>(null);
  ocupacion = signal<HabitacionOcupacion[]>([]);
  loading = signal<boolean>(true);
  submitting = signal<boolean>(false);
  errorMessage = signal<string | null>(null);

  // Fechas elegidas en el calendario (ISO yyyy-MM-dd). La salida es el día de check-out.
  fechaInicioSignal = signal<string | null>(null);
  fechaFinSignal = signal<string | null>(null);

  /** Ids de las habitaciones que el cliente fue marcando. */
  habitacionesSeleccionadas = signal<number[]>([]);

  usuario = this.authService.user;

  // 24 horas de anticipación: la primera llegada posible es mañana.
  minDate = isoDateFromToday(1);
  maxDate = isoDateFromToday(VENTANA_DIAS);

  noches = computed(() => {
    const i = this.fechaInicioSignal();
    const f = this.fechaFinSignal();
    return i && f ? Math.max(0, nightsBetween(i, f)) : 0;
  });

  /** Habitaciones reservables del hotel (las que están en mantenimiento u ocupadas por el hotel no cuentan). */
  private reservables = computed(() =>
    (this.hotelData()?.habitaciones ?? []).filter((h) => h.estado === 'DISPONIBLE'),
  );

  /** Callback para el calendario: la noche que empieza en `iso` no tiene ninguna habitación libre. */
  nocheBloqueada = (iso: string): boolean => {
    const fin = addDaysIso(iso, 1);
    return !this.reservables().some((h) => this.estaLibre(h.id, iso, fin));
  };

  /** Callback para el calendario: hay al menos una habitación libre durante todo el rango. */
  rangoValido = (inicio: string, fin: string): boolean =>
    this.reservables().some((h) => this.estaLibre(h.id, inicio, fin));

  /** Habitaciones libres para las fechas elegidas, de la más barata a la más cara. */
  habitacionesDisponibles = computed<HabitacionResponse[]>(() => {
    const i = this.fechaInicioSignal();
    const f = this.fechaFinSignal();
    if (!i || !f) return [];
    return this.reservables()
      .filter((h) => this.estaLibre(h.id, i, f))
      .sort((a, b) => a.precio - b.precio);
  });

  seleccionadas = computed(() => {
    const ids = new Set(this.habitacionesSeleccionadas());
    return this.habitacionesDisponibles().filter((h) => ids.has(h.id));
  });

  subtotalPorNoche = computed(() => this.seleccionadas().reduce((suma, h) => suma + h.precio, 0));
  total = computed(() => this.subtotalPorNoche() * this.noches());
  puedeReservar = computed(() => this.seleccionadas().length > 0 && this.noches() > 0 && !this.submitting());

  desdePrecio = computed(() => {
    const precios = this.reservables().map((h) => h.precio);
    return precios.length ? Math.min(...precios) : null;
  });

  ngOnInit(): void {
    const id = this.route.snapshot.paramMap.get('hotelId');
    if (id) {
      this.hotelId.set(Number(id));
      this.cargar(Number(id));
    } else {
      this.router.navigate(['/home/departamentos']);
    }
  }

  private cargar(hotelId: number): void {
    this.loading.set(true);
    forkJoin({
      hotel: this.reservaService.getHotelDetalle(hotelId),
      ocupacion: this.reservaService.getOcupacion(hotelId, isoDateFromToday(0), isoDateFromToday(VENTANA_DIAS + 1)),
    }).subscribe({
      next: ({ hotel, ocupacion }) => {
        this.hotelData.set(hotel);
        this.ocupacion.set(ocupacion.habitaciones);
        this.loading.set(false);
      },
      error: (err) => {
        this.logger.error('Error cargando hotel:', err);
        this.errorMessage.set('No se pudo cargar la información del hotel');
        this.loading.set(false);
      },
    });
  }

  private estaLibre(habitacionId: number, inicio: string, fin: string): boolean {
    const rangos = this.ocupacion().find((o) => o.habitacionId === habitacionId)?.ocupado ?? [];
    return !rangos.some((r) => r.inicio < fin && r.fin > inicio);
  }

  onInicio(valor: string | null): void {
    this.fechaInicioSignal.set(valor);
    this.fechaFinSignal.set(null);
    this.habitacionesSeleccionadas.set([]);
    this.errorMessage.set(null);
  }

  onFin(valor: string | null): void {
    this.fechaFinSignal.set(valor);
    // Al cambiar el rango se conservan solo las habitaciones que siguen libres.
    const libres = new Set(this.habitacionesDisponibles().map((h) => h.id));
    this.habitacionesSeleccionadas.update((ids) => ids.filter((id) => libres.has(id)));
    this.errorMessage.set(null);
  }

  estaSeleccionada(id: number): boolean {
    return this.habitacionesSeleccionadas().includes(id);
  }

  alternarHabitacion(id: number): void {
    this.habitacionesSeleccionadas.update((ids) =>
      ids.includes(id) ? ids.filter((x) => x !== id) : [...ids, id],
    );
  }

  fechaLarga(iso: string | null): string {
    return iso
      ? formatoCorto(parseIsoDate(iso).toLocaleDateString('es-PE', { weekday: 'short', day: 'numeric', month: 'short', year: 'numeric' }))
      : '—';
  }

  onSubmit(): void {
    const inicio = this.fechaInicioSignal();
    const fin = this.fechaFinSignal();
    const hotelId = this.hotelId();
    const ids = this.seleccionadas().map((h) => h.id);

    if (!inicio || !fin) {
      this.errorMessage.set('Elige tus fechas de llegada y salida');
      return;
    }
    if (ids.length === 0) {
      this.errorMessage.set('Selecciona al menos una habitación');
      return;
    }
    if (!hotelId) return;

    const reservaRequest: ReservaRequest = { fechaInicio: inicio, fechaFin: fin, habitacionesIds: ids };

    this.submitting.set(true);
    this.errorMessage.set(null);

    this.reservaService.crearReserva(hotelId, reservaRequest).subscribe({
      next: (response) => this.router.navigate(['/home/reserva', response.id, 'pago']),
      error: (err) => {
        this.logger.error('Error creando reserva:', err);
        this.submitting.set(false);
        this.errorMessage.set(err.error?.message || err.error?.error || 'Error al crear la reserva. Intente nuevamente.');
        if (err.status === 409 || err.status === 400) {
          // Alguien pudo reservar mientras elegías: se refresca el calendario y se limpia la selección.
          this.habitacionesSeleccionadas.set([]);
          this.reservaService
            .getOcupacion(hotelId, isoDateFromToday(0), isoDateFromToday(VENTANA_DIAS + 1))
            .subscribe({ next: (o) => this.ocupacion.set(o.habitaciones) });
        }
      },
    });
  }
}
