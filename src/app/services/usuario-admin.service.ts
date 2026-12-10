import { HttpClient } from '@angular/common/http';
import { inject, Injectable } from '@angular/core';
import { Observable } from 'rxjs';
import { environment } from '../../environments/environments';

export type RolUsuario = 'SUPERADMIN' | 'VISITANTE' | 'USER';

/** Lo que el backend devuelve de un usuario: nunca incluye contraseña. */
export interface UsuarioAdmin {
  id: number;
  nombre: string;
  apellido: string | null;
  email: string;
  rol: RolUsuario;
  activo: boolean;
  fechaCreacion: string;
}

export interface NuevoUsuario {
  nombre: string;
  apellido: string;
  email: string;
  password: string;
  rol: RolUsuario;
}

@Injectable({ providedIn: 'root' })
export class UsuarioAdminService {
  private http = inject(HttpClient);
  private baseUrl = `${environment.apiUrl}/admin/usuarios`;

  getAll(): Observable<UsuarioAdmin[]> {
    return this.http.get<UsuarioAdmin[]>(this.baseUrl);
  }

  crear(u: NuevoUsuario): Observable<UsuarioAdmin> {
    return this.http.post<UsuarioAdmin>(this.baseUrl, u);
  }

  cambiarRol(id: number, rol: RolUsuario): Observable<UsuarioAdmin> {
    return this.http.patch<UsuarioAdmin>(`${this.baseUrl}/${id}/rol`, { rol });
  }

  cambiarEstado(id: number, activo: boolean): Observable<UsuarioAdmin> {
    return this.http.patch<UsuarioAdmin>(`${this.baseUrl}/${id}/activo`, { activo });
  }
}
