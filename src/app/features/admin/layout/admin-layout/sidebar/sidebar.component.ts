import { LucideAngularModule } from 'lucide-angular';
import { PROVEEDOR_ICONOS } from '../../../../../shared/icons';
import { ChangeDetectionStrategy, Component, inject } from '@angular/core';
import { Router, RouterLink, RouterLinkActive } from '@angular/router';
import { AuthService } from '../../../../../core/services/auth.service';

@Component({
  selector: 'app-sidebar',
  imports: [LucideAngularModule, RouterLink, RouterLinkActive],
  providers: [PROVEEDOR_ICONOS],
  templateUrl: './sidebar.component.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class SidebarComponent {
  private authService = inject(AuthService);
  private router = inject(Router);

  usuario = this.authService.user;
  esVisitante = () => this.authService.isVisitante();
  iniciales = () => {
    const u = this.usuario();
    return ((u?.nombre?.[0] ?? '') + (u?.apellido?.[0] ?? '')).toUpperCase() || 'AD';
  };

  cerrarSesion(): void {
    this.authService.logout();
    this.router.navigate(['/auth/login']);
  }
}

