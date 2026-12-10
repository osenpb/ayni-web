import { LucideAngularModule } from 'lucide-angular';
import { PROVEEDOR_ICONOS } from '../../icons';
import { ChangeDetectionStrategy, Component, computed, input, model, signal } from '@angular/core';
import { addDaysIso, formatoCorto, nightsBetween, parseIsoDate, toLocalIsoDate } from '../../utils/local-date';

interface Celda {
  iso: string;
  dia: number;
  deshabilitado: boolean;
  bloqueado: boolean;
  seleccionable: boolean;
  esInicio: boolean;
  esFin: boolean;
  enRango: boolean;
  mediaDer: boolean;
  mediaIzq: boolean;
  esHoy: boolean;
}

interface Mes {
  titulo: string;
  celdas: (Celda | null)[];
}

const DIAS = ['Lu', 'Ma', 'Mi', 'Ju', 'Vi', 'Sá', 'Do'];

/**
 * Calendario de un solo rango (llegada → salida), como el de Booking o Airbnb.
 * - Una noche "bloqueada" no tiene ninguna habitación libre: se tacha y no puede ser llegada.
 * - Un día bloqueado sí puede ser de salida, siempre que haya al menos una habitación libre en todo el rango.
 */
@Component({
  standalone: true,
  selector: 'app-date-range-picker',
  templateUrl: './date-range-picker.component.html',
  imports: [LucideAngularModule],
  providers: [PROVEEDOR_ICONOS],
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class DateRangePickerComponent {
  /** Primer día reservable (llegada) y último día de salida permitido. */
  minDate = input.required<string>();
  maxDate = input.required<string>();

  inicio = model<string | null>(null);
  fin = model<string | null>(null);

  /** true si esa noche no tiene ninguna habitación libre. */
  nocheBloqueada = input<(iso: string) => boolean>(() => false);
  /** true si existe al menos una habitación libre durante todo [inicio, fin). */
  rangoValido = input<(inicio: string, fin: string) => boolean>(() => true);

  readonly dias = DIAS;
  private hover = signal<string | null>(null);
  private desplazamiento = signal(0);

  private hoy = toLocalIsoDate(new Date());

  noches = computed(() => {
    const i = this.inicio();
    const f = this.fin();
    return i && f ? nightsBetween(i, f) : 0;
  });

  private mesBase = computed(() => {
    const min = parseIsoDate(this.minDate());
    return new Date(min.getFullYear(), min.getMonth() + this.desplazamiento(), 1);
  });

  puedeRetroceder = computed(() => this.desplazamiento() > 0);
  puedeAvanzar = computed(() => {
    const siguiente = new Date(this.mesBase().getFullYear(), this.mesBase().getMonth() + 2, 1);
    return toLocalIsoDate(siguiente) <= this.maxDate();
  });

  meses = computed<Mes[]>(() => {
    const base = this.mesBase();
    return [0, 1].map((n) => this.construirMes(new Date(base.getFullYear(), base.getMonth() + n, 1)));
  });

  anterior(): void {
    if (this.puedeRetroceder()) this.desplazamiento.update((n) => n - 1);
  }

  siguiente(): void {
    if (this.puedeAvanzar()) this.desplazamiento.update((n) => n + 1);
  }

  limpiar(): void {
    this.inicio.set(null);
    this.fin.set(null);
    this.hover.set(null);
  }

  entrar(celda: Celda): void {
    if (this.inicio() && !this.fin() && celda.seleccionable) this.hover.set(celda.iso);
  }

  salir(): void {
    this.hover.set(null);
  }

  elegir(celda: Celda): void {
    if (!celda.seleccionable) return;
    const i = this.inicio();
    if (i && !this.fin() && celda.iso > i && this.rangoValido()(i, celda.iso)) {
      this.fin.set(celda.iso);
      this.hover.set(null);
      return;
    }
    this.inicio.set(celda.iso);
    this.fin.set(null);
  }

  etiqueta(iso: string | null): string {
    if (!iso) return 'Añade fecha';
    return formatoCorto(parseIsoDate(iso).toLocaleDateString('es-PE', { weekday: 'short', day: 'numeric', month: 'short' }));
  }

  ariaDia(c: Celda): string {
    const base = parseIsoDate(c.iso).toLocaleDateString('es-PE', { weekday: 'long', day: 'numeric', month: 'long' });
    return c.bloqueado ? `${base}, sin disponibilidad` : base;
  }

  private puedeSerLlegada(iso: string): boolean {
    return iso >= this.minDate() && iso < this.maxDate() && !this.nocheBloqueada()(iso);
  }

  private construirMes(primero: Date): Mes {
    const titulo = formatoCorto(primero.toLocaleDateString('es-PE', { month: 'long', year: 'numeric' }));
    const ultimo = new Date(primero.getFullYear(), primero.getMonth() + 1, 0).getDate();
    const relleno = (primero.getDay() + 6) % 7; // semana desde el lunes
    const i = this.inicio();
    const f = this.fin();
    const h = this.hover();
    const finVista = f ?? (i && h && h > i && this.rangoValido()(i, h) ? h : null);
    const celdas: (Celda | null)[] = Array(relleno).fill(null);

    for (let d = 1; d <= ultimo; d++) {
      const iso = toLocalIsoDate(new Date(primero.getFullYear(), primero.getMonth(), d));
      const fuera = iso < this.minDate() || iso > this.maxDate();
      const bloqueado = !fuera && this.nocheBloqueada()(iso);
      const comoSalida = !!i && !f && iso > i && !fuera && this.rangoValido()(i, iso);
      celdas.push({
        iso,
        dia: d,
        deshabilitado: fuera,
        bloqueado,
        seleccionable: !fuera && (this.puedeSerLlegada(iso) || comoSalida),
        esInicio: iso === i,
        esFin: iso === finVista,
        enRango: !!i && !!finVista && iso > i && iso < finVista,
        mediaDer: iso === i && !!finVista,
        mediaIzq: iso === finVista && !!i && iso > i,
        esHoy: iso === this.hoy,
      });
    }
    return { titulo, celdas };
  }

  /** Útil para pruebas y para quien necesite el día siguiente a una fecha. */
  diaSiguiente(iso: string): string {
    return addDaysIso(iso, 1);
  }
}
