import { HttpClient } from '@angular/common/http';
import { inject, Injectable } from '@angular/core';
import { Observable } from 'rxjs';
import { environment } from '../../environments/environments';

export interface MensajeContacto {
  id: number;
  nombre: string;
  email: string;
  telefono: string | null;
  asunto: string | null;
  mensaje: string;
  fechaCreacion: string;
  leido: boolean;
}

@Injectable({ providedIn: 'root' })
export class ContactoService {
  private http = inject(HttpClient);
  private baseUrl = `${environment.apiUrl}/admin/contactos`;

  getAll(): Observable<MensajeContacto[]> {
    return this.http.get<MensajeContacto[]>(this.baseUrl);
  }

  marcarLeido(id: number, leido: boolean): Observable<{ message: string }> {
    return this.http.patch<{ message: string }>(`${this.baseUrl}/${id}/leido`, null, {
      params: { leido },
    });
  }
}
