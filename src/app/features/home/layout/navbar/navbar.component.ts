import { LucideAngularModule } from 'lucide-angular';
import { PROVEEDOR_ICONOS } from '../../../../shared/icons';
import { ChangeDetectionStrategy, Component, signal, inject, effect } from '@angular/core';
import { CommonModule } from '@angular/common';
import { RouterModule, Router, RouterLink, RouterLinkActive } from '@angular/router';
import { AuthService } from '../../../../core/services/auth.service';
import { LoggerService } from '../../../../core/services/logger.service';
import { NotificationService } from '../../../../core/services/notification.service';


@Component({
  selector: 'app-navbar',
  standalone: true,
  imports: [LucideAngularModule, CommonModule, RouterModule, RouterLink, RouterLinkActive],
  providers: [PROVEEDOR_ICONOS],
  templateUrl: './navbar.component.html',
  styleUrls: ['./navbar.component.css'],
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class NavbarComponent {

  authService = inject(AuthService);
  private router = inject(Router);
  private logger = inject(LoggerService);
  private notification = inject(NotificationService);

  // Signals derivados del AuthService, para no tener que duplicar
  usuario = this.authService.user;
  isAuthenticated = this.authService.isAuthenticated;

  // Signals locales para UI
  userMenuOpen = signal(false);
  mobileMenuOpen = signal(false);
  showLogoutModal = signal(false);

  constructor() {
    effect(() => {
      const currentUser = this.usuario();
      const authStatus = this.isAuthenticated();

      this.logger.log('Navbar - Estado de autenticación:', {
        usuario: currentUser,
        autenticado: authStatus
      });
    });
  }

  openLogoutModal() {
    this.showLogoutModal.set(true);
    this.mobileMenuOpen.set(false);
  }

  toggleUserMenu() {
    this.userMenuOpen.update(value => !value);
  }

  toggleMobileMenu() {
    this.mobileMenuOpen.update(value => !value);
  }

  cancelLogout() {
    this.showLogoutModal.set(false);
  }

  confirmLogout() {
    this.authService.logout();
    this.showLogoutModal.set(false);
    this.userMenuOpen.set(false);
    this.router.navigate(['/auth/login']);
  }
}
