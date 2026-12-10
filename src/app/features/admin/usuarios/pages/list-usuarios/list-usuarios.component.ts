import { ChangeDetectionStrategy, Component, OnInit, computed, inject, signal } from '@angular/core';
import { DatePipe } from '@angular/common';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { LucideAngularModule } from 'lucide-angular';
import { PROVEEDOR_ICONOS } from '../../../../../shared/icons';
import { AuthService } from '../../../../../core/services/auth.service';
import { NotificationService } from '../../../../../core/services/notification.service';
import { LoggerService } from '../../../../../core/services/logger.service';
import { RolUsuario, UsuarioAdmin, UsuarioAdminService } from '../../../../../services/usuario-admin.service';

@Component({
  selector: 'app-list-usuarios',
  imports: [DatePipe, ReactiveFormsModule, LucideAngularModule],
  providers: [PROVEEDOR_ICONOS],
  templateUrl: './list-usuarios.component.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class ListUsuariosComponent implements OnInit {
  private service = inject(UsuarioAdminService);
  private auth = inject(AuthService);
  private notification = inject(NotificationService);
  private logger = inject(LoggerService);
  private fb = inject(FormBuilder);

  readonly roles: { valor: RolUsuario; etiqueta: string; detalle: string }[] = [
    { valor: 'SUPERADMIN', etiqueta: 'Superadmin', detalle: 'Gestiona todo, incluidos usuarios' },
    { valor: 'VISITANTE', etiqueta: 'Visitante', detalle: 'Ve el panel, solo lectura' },
    { valor: 'USER', etiqueta: 'Huésped', detalle: 'Cliente que reserva' },
  ];

  usuarios = signal<UsuarioAdmin[]>([]);
  loading = signal(true);
  busqueda = signal('');
  filtroRol = signal<'TODOS' | RolUsuario>('TODOS');
  modalNuevo = signal(false);
  guardando = signal(false);
  verClave = signal(false);

  miId = computed(() => this.auth.user()?.id ?? null);

  visibles = computed(() => {
    const q = this.busqueda().trim().toLowerCase();
    const rol = this.filtroRol();
    return this.usuarios().filter(
      (u) =>
        (rol === 'TODOS' || u.rol === rol) &&
        (!q || `${u.nombre} ${u.apellido ?? ''} ${u.email}`.toLowerCase().includes(q)),
    );
  });

  form = this.fb.nonNullable.group({
    nombre: ['', [Validators.required, Validators.maxLength(60)]],
    apellido: [''],
    email: ['', [Validators.required, Validators.email]],
    password: ['', [Validators.required, Validators.minLength(10)]],
    rol: ['VISITANTE' as RolUsuario, Validators.required],
  });

  ngOnInit(): void {
    this.cargar();
  }

  etiquetaRol(rol: RolUsuario): string {
    return this.roles.find((r) => r.valor === rol)?.etiqueta ?? rol;
  }

  cargar(): void {
    this.loading.set(true);
    this.service.getAll().subscribe({
      next: (data) => {
        this.usuarios.set(data);
        this.loading.set(false);
      },
      error: (err) => {
        this.logger.error('Error cargando usuarios', err);
        this.notification.error('No se pudieron cargar los usuarios.');
        this.loading.set(false);
      },
    });
  }

  esYo(u: UsuarioAdmin): boolean {
    return u.id === this.miId();
  }

  cambiarRol(u: UsuarioAdmin, rol: string): void {
    if (rol === u.rol) return;
    this.service.cambiarRol(u.id, rol as RolUsuario).subscribe({
      next: (nuevo) => {
        this.reemplazar(nuevo);
        this.notification.success(`${nuevo.nombre} ahora es ${this.etiquetaRol(nuevo.rol)}`);
      },
      error: (err) => {
        this.notification.error(err?.error?.message || 'No se pudo cambiar el rol');
        this.cargar(); // restaura el valor mostrado en el selector
      },
    });
  }

  alternarActivo(u: UsuarioAdmin): void {
    this.service.cambiarEstado(u.id, !u.activo).subscribe({
      next: (nuevo) => {
        this.reemplazar(nuevo);
        this.notification.success(nuevo.activo ? 'Cuenta activada' : 'Cuenta desactivada');
      },
      error: (err) => this.notification.error(err?.error?.message || 'No se pudo cambiar el estado'),
    });
  }

  abrirNuevo(): void {
    this.form.reset({ nombre: '', apellido: '', email: '', password: '', rol: 'VISITANTE' });
    this.verClave.set(false);
    this.modalNuevo.set(true);
  }

  cerrarNuevo(): void {
    this.modalNuevo.set(false);
    this.form.reset(); // la clave no se conserva en memoria del formulario
  }

  crear(): void {
    if (this.form.invalid) {
      this.form.markAllAsTouched();
      return;
    }
    this.guardando.set(true);
    this.service.crear(this.form.getRawValue()).subscribe({
      next: (u) => {
        this.guardando.set(false);
        this.usuarios.update((l) => [...l, u]);
        this.cerrarNuevo();
        this.notification.success(`Cuenta creada para ${u.email}`);
      },
      error: (err) => {
        this.guardando.set(false);
        this.notification.error(err?.error?.message || 'No se pudo crear la cuenta');
      },
    });
  }

  private reemplazar(nuevo: UsuarioAdmin): void {
    this.usuarios.update((l) => l.map((x) => (x.id === nuevo.id ? nuevo : x)));
  }
}
