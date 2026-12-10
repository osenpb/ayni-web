import { ChangeDetectionStrategy, Component, inject, signal } from '@angular/core';
import { AbstractControl, FormBuilder, ReactiveFormsModule, ValidationErrors, Validators } from '@angular/forms';
import { AuthService } from '../../../../core/services/auth.service';
import { NotificationService } from '../../../../core/services/notification.service';

function clavesIguales(control: AbstractControl): ValidationErrors | null {
  const nueva = control.get('nueva')?.value;
  const confirmar = control.get('confirmar')?.value;
  return nueva && confirmar && nueva !== confirmar ? { noCoinciden: true } : null;
}

/** Mi cuenta: datos del perfil y cambio de contraseña. El correo y el DNI no se editan desde aquí. */
@Component({
  standalone: true,
  selector: 'app-cuenta-page',
  imports: [ReactiveFormsModule],
  templateUrl: './cuenta-page.component.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class CuentaPageComponent {
  private fb = inject(FormBuilder);
  private auth = inject(AuthService);
  private notification = inject(NotificationService);

  usuario = this.auth.user;

  perfilForm = this.fb.nonNullable.group({
    nombre: [this.usuario()?.nombre ?? '', [Validators.required, Validators.pattern(/^[a-zA-ZáéíóúÁÉÍÓÚñÑ ]+$/)]],
    apellido: [this.usuario()?.apellido ?? '', [Validators.pattern(/^[a-zA-ZáéíóúÁÉÍÓÚñÑ ]*$/)]],
    telefono: [this.usuario()?.telefono ?? '', [Validators.pattern(/^(9\d{8})?$/)]],
  });

  claveForm = this.fb.nonNullable.group(
    {
      actual: ['', Validators.required],
      nueva: ['', [Validators.required, Validators.minLength(8), Validators.maxLength(100)]],
      confirmar: ['', Validators.required],
    },
    { validators: clavesIguales },
  );

  guardandoPerfil = signal(false);
  guardandoClave = signal(false);
  errorPerfil = signal<string | null>(null);
  errorClave = signal<string | null>(null);

  iniciales(): string {
    return (this.usuario()?.username ?? '?').substring(0, 2).toUpperCase();
  }

  guardarPerfil(): void {
    if (this.perfilForm.invalid) {
      this.perfilForm.markAllAsTouched();
      this.errorPerfil.set('Revisa los datos: nombre y apellido solo letras, teléfono de 9 dígitos que empiece con 9.');
      return;
    }
    this.errorPerfil.set(null);
    this.guardandoPerfil.set(true);
    this.auth.updateProfile(this.perfilForm.getRawValue()).subscribe({
      next: () => {
        this.guardandoPerfil.set(false);
        this.perfilForm.markAsPristine();
        this.notification.success('Perfil actualizado');
      },
      error: (err) => {
        this.guardandoPerfil.set(false);
        this.errorPerfil.set(err?.error?.message || 'No se pudo actualizar el perfil. Inténtalo de nuevo.');
      },
    });
  }

  cambiarClave(): void {
    if (this.claveForm.invalid) {
      this.claveForm.markAllAsTouched();
      this.errorClave.set(
        this.claveForm.hasError('noCoinciden')
          ? 'Las contraseñas nuevas no coinciden.'
          : 'Completa los tres campos; la nueva contraseña debe tener al menos 8 caracteres.',
      );
      return;
    }
    this.errorClave.set(null);
    this.guardandoClave.set(true);
    const { actual, nueva } = this.claveForm.getRawValue();
    this.auth.changePassword(actual, nueva).subscribe({
      next: () => {
        this.guardandoClave.set(false);
        this.claveForm.reset({ actual: '', nueva: '', confirmar: '' });
        this.notification.success('Contraseña actualizada');
      },
      error: (err) => {
        this.guardandoClave.set(false);
        this.errorClave.set(err?.error?.message || 'No se pudo cambiar la contraseña. Inténtalo de nuevo.');
      },
    });
  }
}
