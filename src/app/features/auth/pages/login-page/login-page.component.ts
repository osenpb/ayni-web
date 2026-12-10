import { LucideAngularModule } from 'lucide-angular';
import { PROVEEDOR_ICONOS } from '../../../../shared/icons';
import { AuthResponse, LoginRequest } from '../../../../interfaces/auth/auth.interface';
import { AuthService } from '../../../../core/services/auth.service';
import { ChangeDetectionStrategy, Component, inject, signal } from '@angular/core';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { LoggerService } from '../../../../core/services/logger.service';
import { environment } from '../../../../../environments/environments';

@Component({
  selector: 'app-login-page',
  imports: [LucideAngularModule, RouterLink, ReactiveFormsModule],
  providers: [PROVEEDOR_ICONOS],
  templateUrl: './login-page.component.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class LoginPageComponent {
  fb = inject(FormBuilder);
  readonly esProduccion = environment.production;
  hasError = signal(false);
  isPosting = signal(false);

  router = inject(Router);
  private route = inject(ActivatedRoute);

  loginForm = this.fb.group({
    email: ['', [Validators.required, Validators.email]],
    password: ['', [Validators.required, Validators.minLength(8)]],
  });

  authService = inject(AuthService);
  private logger = inject(LoggerService);

  onSubmit() {
    if (this.loginForm.invalid) {
      this.hasError.set(true);
      setTimeout(() => {
        this.hasError.set(false);
      }, 2000);
      return;
    }

    const { email = '', password = '' } = this.loginForm.value;

    const loginRequest: LoginRequest = {
      email: email,
      password: password,
    };

    this.isPosting.set(true);

    this.authService.login(loginRequest).subscribe({
      next: (authResp: AuthResponse) => {
        this.logger.log('AuthResponse:', authResp);
        this.isPosting.set(false);

        const user = authResp.user;

        if (!user) {
          this.logger.error('User está undefined');
          this.hasError.set(true);
          return;
        }

        // Redirigir según el rol
        if (user.role.rolename === 'SUPERADMIN' || user.role.rolename === 'VISITANTE') {
          this.router.navigate(['/admin']);
        } else {
          // Solo se acepta una ruta interna como retorno (evita redirecciones abiertas)
          const returnUrl = this.route.snapshot.queryParamMap.get('returnUrl');
          this.router.navigateByUrl(returnUrl && returnUrl.startsWith('/') && !returnUrl.startsWith('//') ? returnUrl : '/home');
        }
      },
      error: (err) => {
        this.logger.error('Login failed', err);
        this.isPosting.set(false);
        this.hasError.set(true);
        setTimeout(() => this.hasError.set(false), 3000);
      },
    });
  }
}
