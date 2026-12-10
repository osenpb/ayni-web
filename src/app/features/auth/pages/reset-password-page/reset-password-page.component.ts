import { ChangeDetectionStrategy, Component, inject, signal } from '@angular/core';
import { AbstractControl, FormBuilder, ReactiveFormsModule, ValidationErrors, Validators } from '@angular/forms';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { AuthService } from '../../../../core/services/auth.service';

function clavesIguales(control: AbstractControl): ValidationErrors | null {
  const password = control.get('password')?.value;
  const confirmar = control.get('confirmar')?.value;
  return password && confirmar && password !== confirmar ? { noCoinciden: true } : null;
}

@Component({
  selector: 'app-reset-password-page',
  imports: [RouterLink, ReactiveFormsModule],
  templateUrl: './reset-password-page.component.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class ResetPasswordPageComponent {
  private fb = inject(FormBuilder);
  private route = inject(ActivatedRoute);
  private authService = inject(AuthService);

  private token = this.route.snapshot.queryParamMap.get('token') ?? '';
  tokenPresente = this.token.length > 0;

  form = this.fb.nonNullable.group(
    {
      password: ['', [Validators.required, Validators.minLength(8), Validators.maxLength(100)]],
      confirmar: ['', [Validators.required]],
    },
    { validators: clavesIguales },
  );

  enviando = signal(false);
  listo = signal(false);
  error = signal<string | null>(null);

  onSubmit(): void {
    if (this.form.invalid) {
      this.form.markAllAsTouched();
      this.error.set(
        this.form.hasError('noCoinciden')
          ? 'Las contraseñas no coinciden.'
          : 'La contraseña debe tener al menos 8 caracteres.',
      );
      return;
    }
    this.error.set(null);
    this.enviando.set(true);

    this.authService.resetPassword(this.token, this.form.controls.password.value).subscribe({
      next: () => {
        this.enviando.set(false);
        this.listo.set(true);
      },
      error: (err) => {
        this.enviando.set(false);
        this.error.set(err?.error?.message || 'No pudimos cambiar la contraseña. Solicita un nuevo enlace.');
      },
    });
  }
}
