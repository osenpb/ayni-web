import {
  ChangeDetectionStrategy,
  Component,
  inject,
  OnInit,
  signal,
  computed,
  effect,
} from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormBuilder, ReactiveFormsModule, Validators, FormsModule } from '@angular/forms';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { HotelDetalleResponse, HabitacionResponse, ReservaRequest } from '../../../../interfaces';
import { ReservaPublicService } from '../../../../services/reserva-public.service';
import { AuthService } from '../../../../core/services/auth.service';
import { LoggerService } from '../../../../core/services/logger.service';
import { CurrencySolPipe } from '../../../../shared/pipes/currency-sol.pipe';
import { isoDateFromToday } from '../../../../shared/utils/local-date';

interface HabitacionSeleccionada {
  index: number;
  habitacionId: number | null;
}

@Component({
  standalone: true,
  selector: 'app-reserva-page',
  imports: [CommonModule, ReactiveFormsModule, FormsModule, RouterLink, CurrencySolPipe],
  templateUrl: './reserva-page.component.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class ReservaPageComponent implements OnInit {
  private fb = inject(FormBuilder);
  private route = inject(ActivatedRoute);
  private router = inject(Router);
  private reservaService = inject(ReservaPublicService);
  private authService = inject(AuthService);
  private logger = inject(LoggerService);

  hotelId = signal<number | null>(null);
  hotelData = signal<HotelDetalleResponse | null>(null);
  habitacionesDisponibles = signal<HabitacionResponse[]>([]);
  loading = signal<boolean>(true);
  loadingHabitaciones = signal<boolean>(false);
  submitting = signal<boolean>(false);
  errorMessage = signal<string | null>(null);

  // Signals para las fechas (para que computed funcione correctamente)
  fechaInicioSignal = signal<string>('');
  fechaFinSignal = signal<string>('');

  // Lista de habitaciones seleccionadas (dinámicas)
  habitacionesSeleccionadas = signal<HabitacionSeleccionada[]>([{ index: 1, habitacionId: null }]);

  private nextIndex = 2;

  // Formulario del cliente
  clienteForm = this.fb.group({
    nombreCompleto: ['', [Validators.required, Validators.minLength(2)]],
    dni: ['', [Validators.required, Validators.pattern(/^\d{8}$/)]],
    correo: ['', [Validators.required, Validators.email]],
    telefono: ['', [Validators.pattern(/^9\d{8}$/)]],
  });

  // Formulario de fechas
  fechasForm = this.fb.group({
    fechaInicio: ['', Validators.required],
    fechaFin: ['', Validators.required],
  });

  // Fecha mínima (mañana - 24 horas de anticipación)
  minDate = isoDateFromToday(1);

  // Computed para calcular las noches (ahora usa signals)
  noches = computed(() => {
    const fechaInicio = this.fechaInicioSignal();
    const fechaFin = this.fechaFinSignal();

    if (!fechaInicio || !fechaFin) return 0;

    const inicio = new Date(fechaInicio);
    const fin = new Date(fechaFin);
    const diff = fin.getTime() - inicio.getTime();
    return Math.max(0, Math.ceil(diff / (1000 * 60 * 60 * 24)));
  });

  // Computed para calcular el total (precio por noche * noches)
  total = computed(() => {
    const habitaciones = this.habitacionesDisponibles();
    const seleccionadas = this.habitacionesSeleccionadas();
    const numNoches = this.noches();

    let sumaPorNoche = 0;
    for (const sel of seleccionadas) {
      if (sel.habitacionId) {
        const hab = habitaciones.find((h) => h.id === sel.habitacionId);
        if (hab) {
          sumaPorNoche += hab.precio;
        }
      }
    }
    return sumaPorNoche * (numNoches > 0 ? numNoches : 1);
  });

  // Computed para el subtotal (precio por noche sin multiplicar)
  subtotalPorNoche = computed(() => {
    const habitaciones = this.habitacionesDisponibles();
    const seleccionadas = this.habitacionesSeleccionadas();

    let suma = 0;
    for (const sel of seleccionadas) {
      if (sel.habitacionId) {
        const hab = habitaciones.find((h) => h.id === sel.habitacionId);
        if (hab) {
          suma += hab.precio;
        }
      }
    }
    return suma;
  });

  // Computed para obtener habitaciones disponibles para seleccionar (excluyendo ya seleccionadas)
  getHabitacionesParaSelect(currentIndex: number) {
    const habitaciones = this.habitacionesDisponibles();
    const seleccionadas = this.habitacionesSeleccionadas();
    const seleccionadasIds = seleccionadas
      .filter((s) => s.index !== currentIndex && s.habitacionId !== null)
      .map((s) => s.habitacionId);

    return habitaciones.filter((h) => !seleccionadasIds.includes(h.id));
  }

  ngOnInit(): void {
    const id = this.route.snapshot.paramMap.get('hotelId');

    if (id) {
      this.hotelId.set(Number(id));
      this.loadHotelData(Number(id));
      this.cargarDatosUsuario();
    } else {
      this.router.navigate(['/home/departamentos']);
    }
  }

  cargarDatosUsuario(): void {
    const user = this.authService.getCurrentUser();
    if (user) {
      this.clienteForm.patchValue({
        nombreCompleto: `${user.nombre ?? ''} ${user.apellido ?? ''}`.trim(),
        dni: user.dni || '',
        correo: user.email || '',
        telefono: user.telefono || '',
      });
      // La reserva se registra a nombre de la cuenta: estos datos son de solo lectura.
      this.clienteForm.disable();
    }
  }

  loadHotelData(hotelId: number): void {
    this.loading.set(true);

    this.reservaService.getHotelDetalle(hotelId).subscribe({
      next: (data) => {
        this.hotelData.set(data);
        this.loading.set(false);
        // Cargar habitaciones disponibles automáticamente
        this.cargarHabitacionesIniciales(hotelId);
      },
      error: (err) => {
        this.logger.error('Error cargando hotel:', err);
        this.errorMessage.set('No se pudo cargar la información del hotel');
        this.loading.set(false);
      },
    });
  }

  cargarHabitacionesIniciales(hotelId: number): void {
    // Fechas por defecto: una noche a partir de mañana (24 horas de anticipación)
    const fechaInicio = isoDateFromToday(1);
    const fechaFin = isoDateFromToday(2);

    this.fechasForm.patchValue({
      fechaInicio: fechaInicio,
      fechaFin: fechaFin,
    });

    // Actualizar signals de fechas
    this.fechaInicioSignal.set(fechaInicio);
    this.fechaFinSignal.set(fechaFin);

    this.buscarHabitaciones();
  }

  buscarHabitaciones(): void {
    const fechas = this.fechasForm.getRawValue();
    const hotelId = this.hotelId();

    if (!fechas.fechaInicio || !fechas.fechaFin || !hotelId) {
      return;
    }

    // Validar fechas
    const inicio = new Date(fechas.fechaInicio);
    const fin = new Date(fechas.fechaFin);

    if (fin <= inicio) {
      this.errorMessage.set('La fecha de salida debe ser posterior a la fecha de entrada');
      return;
    }

    this.errorMessage.set(null);
    this.loadingHabitaciones.set(true);

    this.reservaService
      .getHabitacionesDisponibles(hotelId, fechas.fechaInicio, fechas.fechaFin)
      .subscribe({
        next: (response) => {
          this.habitacionesDisponibles.set(response.habitacionesDisponibles || []);
          this.loadingHabitaciones.set(false);
          // Reset selecciones al cambiar fechas
          this.habitacionesSeleccionadas.set([{ index: 1, habitacionId: null }]);
          this.nextIndex = 2;
        },
        error: (err) => {
          this.logger.error('Error buscando habitaciones:', err);
          this.habitacionesDisponibles.set([]);
          this.loadingHabitaciones.set(false);
          this.errorMessage.set('Error al buscar habitaciones disponibles');
        },
      });
  }

  onFechaChange(): void {
    const fechas = this.fechasForm.getRawValue();

    // Actualizar signals de fechas para que computed se recalcule
    this.fechaInicioSignal.set(fechas.fechaInicio || '');
    this.fechaFinSignal.set(fechas.fechaFin || '');

    if (fechas.fechaInicio && fechas.fechaFin) {
      this.buscarHabitaciones();
    }
  }

  agregarHabitacion(): void {
    const seleccionadas = this.habitacionesSeleccionadas();
    const disponibles = this.habitacionesDisponibles();

    // Verificar si hay más habitaciones disponibles
    const idsSeleccionados = seleccionadas
      .filter((s) => s.habitacionId !== null)
      .map((s) => s.habitacionId);

    const habsRestantes = disponibles.filter((h) => !idsSeleccionados.includes(h.id));

    if (habsRestantes.length > 0) {
      this.habitacionesSeleccionadas.set([
        ...seleccionadas,
        { index: this.nextIndex++, habitacionId: null },
      ]);
    }
  }

  quitarHabitacion(index: number): void {
    const seleccionadas = this.habitacionesSeleccionadas();
    if (seleccionadas.length > 1) {
      this.habitacionesSeleccionadas.set(seleccionadas.filter((s) => s.index !== index));
    }
  }

  onHabitacionChange(index: number, event: Event): void {
    const select = event.target as HTMLSelectElement;
    const habitacionId = select.value ? Number(select.value) : null;

    const seleccionadas = this.habitacionesSeleccionadas();
    this.habitacionesSeleccionadas.set(
      seleccionadas.map((s) => (s.index === index ? { ...s, habitacionId } : s)),
    );
  }

  getHabitacionInfo(habitacionId: number): HabitacionResponse | undefined {
    return this.habitacionesDisponibles().find((h) => h.id === habitacionId);
  }

  onSubmit(): void {
    // Validar formulario de cliente
    if (this.clienteForm.invalid) {
      this.clienteForm.markAllAsTouched();
      this.errorMessage.set('Complete todos los datos del cliente correctamente');
      return;
    }

    // Validar fechas
    if (this.fechasForm.invalid) {
      this.errorMessage.set('Seleccione las fechas de entrada y salida');
      return;
    }

    // Obtener IDs de habitaciones seleccionadas
    const habitacionesIds = this.habitacionesSeleccionadas()
      .filter((s) => s.habitacionId !== null)
      .map((s) => s.habitacionId as number);

    if (habitacionesIds.length === 0) {
      this.errorMessage.set('Seleccione al menos una habitación');
      return;
    }

    const hotelId = this.hotelId();
    if (!hotelId) return;

    const clienteData = this.clienteForm.getRawValue();
    const fechasData = this.fechasForm.getRawValue();

    // Separar nombre completo en nombre y apellido
    const nombreParts = (clienteData.nombreCompleto || '').trim().split(' ');
    const nombre = nombreParts[0] || '';
    const apellido = nombreParts.slice(1).join(' ') || '';

    const reservaRequest: ReservaRequest = {
      fechaInicio: fechasData.fechaInicio!,
      fechaFin: fechasData.fechaFin!,
      habitacionesIds: habitacionesIds,
    };

    this.submitting.set(true);
    this.errorMessage.set(null);

    this.reservaService.crearReserva(hotelId, reservaRequest).subscribe({
      next: (response) => {
        // Redirigir a página de pago
        this.router.navigate(['/home/reserva', response.id, 'pago']);
      },
      error: (err) => {
        this.logger.error('Error creando reserva:', err);
        this.submitting.set(false);
        this.errorMessage.set(err.error?.error || 'Error al crear la reserva. Intente nuevamente.');
      },
    });
  }

  // Getters para validaciones
  get nombreCompletoInvalid(): boolean {
    const control = this.clienteForm.get('nombreCompleto');
    return !!(control?.invalid && control?.touched);
  }

  get dniInvalid(): boolean {
    const control = this.clienteForm.get('dni');
    return !!(control?.invalid && control?.touched);
  }

  get correoInvalid(): boolean {
    const control = this.clienteForm.get('correo');
    return !!(control?.invalid && control?.touched);
  }

  get telefonoInvalid(): boolean {
    const control = this.clienteForm.get('telefono');
    return !!(control?.invalid && control?.touched);
  }
}
