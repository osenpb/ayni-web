import { ChangeDetectionStrategy, Component, OnInit, computed, inject, signal } from '@angular/core';
import { DatePipe } from '@angular/common';
import { ContactoService, MensajeContacto } from '../../../../../services/contacto.service';
import { NotificationService } from '../../../../../core/services/notification.service';
import { LoggerService } from '../../../../../core/services/logger.service';

type Filtro = 'todos' | 'pendientes' | 'leidos';

@Component({
  selector: 'app-list-contacto',
  imports: [DatePipe],
  templateUrl: './list-contacto.component.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class ListContactoComponent implements OnInit {
  private contactoService = inject(ContactoService);
  private notification = inject(NotificationService);
  private logger = inject(LoggerService);

  readonly encodeURIComponent = encodeURIComponent;

  mensajes = signal<MensajeContacto[]>([]);
  loading = signal(true);
  filtro = signal<Filtro>('pendientes');
  abierto = signal<number | null>(null);

  pendientes = computed(() => this.mensajes().filter((m) => !m.leido).length);
  visibles = computed(() => {
    const f = this.filtro();
    return this.mensajes().filter((m) => (f === 'todos' ? true : f === 'leidos' ? m.leido : !m.leido));
  });

  ngOnInit(): void {
    this.cargar();
  }

  cargar(): void {
    this.loading.set(true);
    this.contactoService.getAll().subscribe({
      next: (data) => {
        this.mensajes.set(data);
        this.loading.set(false);
      },
      error: (err) => {
        this.logger.error('Error cargando mensajes de contacto', err);
        this.notification.error('No se pudieron cargar los mensajes. Intente nuevamente.');
        this.loading.set(false);
      },
    });
  }

  toggle(m: MensajeContacto): void {
    const abrir = this.abierto() !== m.id;
    this.abierto.set(abrir ? m.id : null);
    if (abrir && !m.leido) {
      this.cambiarLeido(m, true);
    }
  }

  cambiarLeido(m: MensajeContacto, leido: boolean, evento?: Event): void {
    evento?.stopPropagation();
    this.contactoService.marcarLeido(m.id, leido).subscribe({
      next: () => this.mensajes.update((lista) => lista.map((x) => (x.id === m.id ? { ...x, leido } : x))),
      error: (err) => {
        this.logger.error('Error actualizando mensaje', err);
        this.notification.error('No se pudo actualizar el mensaje.');
      },
    });
  }
}
