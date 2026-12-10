import { inject, Injectable } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable, catchError, map, throwError } from 'rxjs';
import { DashboardStats } from '../interfaces';
import { LoggerService } from '../core/services/logger.service';
import { environment } from '../../environments/environments';

export type { DashboardStats } from '../interfaces';

const baseUrl = `${environment.apiUrl}/admin/dashboard`;

/** Forma real que devuelve el backend: listas de pares en vez de mapas. */
type DashboardStatsApi = Omit<
  DashboardStats,
  'reservasPorEstado' | 'hotelesPorDepartamento' | 'reservasPorMes' | 'ingresosPorMes'
> & {
  reservasPorEstado: { estado: string; cantidad: number }[];
  hotelesPorDepartamento: { departamento: string; cantidad: number }[];
  reservasPorMes: { mes: string; cantidad: number }[];
  ingresosPorMes: { mes: string; monto: number }[];
};

function aMapa<T>(items: T[] | null | undefined, clave: (i: T) => string, valor: (i: T) => number): Record<string, number> {
  const mapa: Record<string, number> = {};
  for (const item of items ?? []) {
    mapa[clave(item)] = valor(item);
  }
  return mapa;
}

@Injectable({
  providedIn: 'root',
})
export class DashboardService {
  private http = inject(HttpClient);
  private logger = inject(LoggerService);

  getStats(): Observable<DashboardStats> {
    return this.http.get<DashboardStatsApi>(`${baseUrl}/stats`).pipe(
      map((api): DashboardStats => ({
        ...api,
        reservasPorEstado: aMapa(api.reservasPorEstado, (i) => i.estado, (i) => i.cantidad),
        hotelesPorDepartamento: aMapa(api.hotelesPorDepartamento, (i) => i.departamento, (i) => i.cantidad),
        reservasPorMes: aMapa(api.reservasPorMes, (i) => i.mes, (i) => i.cantidad),
        ingresosPorMes: aMapa(api.ingresosPorMes, (i) => i.mes, (i) => i.monto),
      })),
      catchError((error: any) => {
        this.logger.error('Error al obtener estadísticas:', error);
        return throwError(() => error);
      })
    );
  }
}
