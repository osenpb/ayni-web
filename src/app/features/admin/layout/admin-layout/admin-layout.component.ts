import { ChangeDetectionStrategy, Component, inject } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { NavigationEnd, Router, RouterModule } from '@angular/router';
import { filter, map, startWith } from 'rxjs';
import { AuthService } from '../../../../core/services/auth.service';
import { LucideAngularModule } from 'lucide-angular';
import { PROVEEDOR_ICONOS } from '../../../../shared/icons';
import { SidebarComponent } from './sidebar/sidebar.component';

const TITULOS: [string, { titulo: string; sub: string }][] = [
  ['/admin/reserva', { titulo: 'Reservas', sub: 'Consulta y gestiona las reservas de los huéspedes' }],
  ['/admin/hotel', { titulo: 'Hoteles', sub: 'Administra los hoteles y sus habitaciones' }],
  ['/admin/departamento', { titulo: 'Departamentos', sub: 'Destinos disponibles en la plataforma' }],
  ['/admin/usuarios', { titulo: 'Usuarios', sub: 'Cuentas y roles de la plataforma' }],
  ['/admin/contacto', { titulo: 'Mensajes', sub: 'Consultas enviadas desde el formulario de contacto' }],
  ['/admin/dashboard', { titulo: 'Resumen', sub: 'Vista general del sistema de reservas' }],
];

@Component({
  standalone: true,
  selector: 'app-admin-layout',
  imports: [SidebarComponent, RouterModule, LucideAngularModule],
  providers: [PROVEEDOR_ICONOS],
  templateUrl: './admin-layout.component.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class AdminLayoutComponent {
  private router = inject(Router);
  esVisitante = inject(AuthService).isVisitante();

  /** Título de la sección según la ruta actual. */
  seccion = toSignal(
    this.router.events.pipe(
      filter((e) => e instanceof NavigationEnd),
      startWith(null),
      map(() => TITULOS.find(([ruta]) => this.router.url.startsWith(ruta))?.[1] ?? { titulo: 'Panel', sub: '' }),
    ),
    { initialValue: { titulo: 'Panel', sub: '' } },
  );
}
