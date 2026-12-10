import { Routes } from '@angular/router';
import { AuthGuard } from '../../core/guards';
import { HomePageComponent } from './pages/home-page/home-page.component';
import { DepartamentosPageComponent } from './pages/departamentos-page/departamentos-page.component';
import { HotelesPageComponent } from './pages/hoteles-page/hoteles-page.component';
import { ReservaPageComponent } from './pages/reserva-page/reserva-page.component';
import { PagoPageComponent } from './pages/pago-page/pago-page.component';
import { ConfirmacionPageComponent } from './pages/confirmacion-page/confirmacion-page.component';

import { ContactoPageComponent } from './pages/contacto-page/contacto-page.component';
import { ClienteLayoutComponent } from './layout/cliente-layout/cliente-layout.component';
import { CuentaPageComponent } from './pages/cuenta-page/cuenta-page.component';
import { MisReservasPageComponent } from './pages/mis-reservas-page/mis-reservas-page.component';

export const homeRoutes: Routes = [
  {
    path: '',
    component: ClienteLayoutComponent,
    children: [
      {
        path: '',
        component: HomePageComponent,
      },
      {
        path: 'hoteles',
        component: HotelesPageComponent,
      },
      {
        path: 'departamentos',
        component: DepartamentosPageComponent,
      },
      {
        path: 'hoteles/:depId',
        component: HotelesPageComponent,
      },
      {
        path: 'hotel/:hotelId/reservar',
        canActivate: [AuthGuard],
        component: ReservaPageComponent,
      },
      {
        path: 'reserva/:reservaId/pago',
        canActivate: [AuthGuard],
        component: PagoPageComponent,
      },
      {
        path: 'reserva/:reservaId/confirmacion',
        canActivate: [AuthGuard],
        component: ConfirmacionPageComponent,
      },
      {
        path: 'mis-reservas',
        canActivate: [AuthGuard],
        component: MisReservasPageComponent,
      },
      {
        path: 'cuenta',
        canActivate: [AuthGuard],
        component: CuentaPageComponent,
      },
      {
        path: 'contacto',
        component: ContactoPageComponent,
      },
    ],
  },
];

export default homeRoutes;
