/**
 * Bugs conocidos del front. Cada test describe el comportamiento correcto,
 * así que falla hasta que el bug se arregle. El código (F01, F02...) es el de docs/bugs.md.
 */
import { provideHttpClient } from '@angular/common/http';
import { provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { ActivatedRoute, convertToParamMap, provideRouter } from '@angular/router';
import { of, throwError } from 'rxjs';

import { UpdateHotelComponent } from './features/admin/hotel/pages/update-page/update-page.component';
import { ConfirmacionPageComponent } from './features/home/pages/confirmacion-page/confirmacion-page.component';
import { MisReservasPageComponent } from './features/home/pages/mis-reservas-page/mis-reservas-page.component';
import { PagoPageComponent } from './features/home/pages/pago-page/pago-page.component';
import { ReservaPageComponent } from './features/home/pages/reserva-page/reserva-page.component';
import { ConfirmationUtils } from './features/home/utils/confirmation-utils';
import { DepartamentoService } from './services/departamento.service';
import { HotelService } from './services/hotel.service';
import { ReservaPublicService } from './services/reserva-public.service';
import { TipoHabitacionService } from './services/tipo-habitacion.service';

function setup(providers: unknown[] = [], params: object = {}, query: object = {}): void {
  TestBed.configureTestingModule({
    providers: [
      provideRouter([]),
      provideHttpClient(),
      provideHttpClientTesting(),
      {
        provide: ActivatedRoute,
        useValue: {
          snapshot: {
            paramMap: convertToParamMap(params),
            queryParamMap: convertToParamMap(query),
          },
        },
      },
      ...(providers as []),
    ],
  });
}

const room = (id: number) => ({
  id,
  numero: `10${id}`,
  estado: 'DISPONIBLE',
  precio: 100,
  tipoHabitacion: { id: 1, nombre: 'Simple' },
  hotelId: 1,
});

function bookingService() {
  return {
    getHotelDetalle: () =>
      of({
        hotel: { id: 1, nombre: 'H', direccion: 'D' },
        departamento: { id: 1, nombre: 'Lima' },
        habitaciones: [],
      }),
    getHabitacionesDisponibles: () =>
      of({ habitacionesDisponibles: [room(1), room(2), room(3)] }),
  };
}

const reservation = {
  id: 7,
  fechaReserva: '2030-01-01',
  fechaInicio: '2030-01-15',
  fechaFin: '2030-01-17',
  total: 200,
  estado: 'PENDIENTE',
  hotel: { id: 1, nombre: 'H', direccion: 'D', habitaciones: [] },
  detalles: [],
};

describe('Bugs conocidos', () => {
  afterEach(() => localStorage.clear());

  describe('fechas', () => {
    afterEach(() => jasmine.clock().uninstall());

    function bookingPage(now: Date): ReservaPageComponent {
      jasmine.clock().install();
      jasmine.clock().mockDate(now);
      setup([{ provide: ReservaPublicService, useValue: bookingService() }], { hotelId: '1' });
      const fixture = TestBed.createComponent(ReservaPageComponent);
      fixture.detectChanges();
      return fixture.componentInstance;
    }

    it('F01: la entrada por defecto respeta las 24 horas de anticipación', () => {
      const page = bookingPage(new Date(2030, 0, 10, 10, 0));
      expect(page.fechaInicioSignal() >= '2030-01-11').toBeTrue();
    });

    // Solo detecta el fallo en zonas horarias detrás de UTC, como la de Perú.
    it('F02: de noche, la fecha mínima sigue siendo mañana', () => {
      const page = bookingPage(new Date(2030, 0, 10, 20, 0));
      expect(page.minDate).toBe('2030-01-11');
    });

    it('F03: la confirmación muestra el mismo día que se reservó', () => {
      expect(ConfirmationUtils.formatDate('2030-01-15')).toContain('15');
    });
  });

  it('F04: con 3 habitaciones libres y 2 filas, se puede añadir la tercera', () => {
    setup([{ provide: ReservaPublicService, useValue: bookingService() }], { hotelId: '1' });
    const fixture = TestBed.createComponent(ReservaPageComponent);
    fixture.detectChanges();
    const page = fixture.componentInstance;
    page.habitacionesSeleccionadas.set([
      { index: 1, habitacionId: 1 },
      { index: 2, habitacionId: 2 },
    ]);
    fixture.detectChanges();
    expect(fixture.nativeElement.textContent).toContain('Añadir habitación');
  });

  describe('Mis Reservas', () => {
    function page(getMisReservas: () => unknown) {
      setup([{ provide: ReservaPublicService, useValue: { getMisReservas } }]);
      const fixture = TestBed.createComponent(MisReservasPageComponent);
      fixture.detectChanges();
      return fixture;
    }

    it('F05: al pulsar "Cancelar reserva" aparece la confirmación', () => {
      const fixture = page(() => of([reservation]));
      const element: HTMLElement = fixture.nativeElement;
      const buttons = () => element.querySelectorAll('button').length;
      const before = buttons();

      element.querySelector<HTMLButtonElement>('button[title="Cancelar reserva"]')!.click();
      fixture.detectChanges();

      expect(buttons()).toBeGreaterThan(before);
    });

    it('F06: si falla la carga, se muestra el error', () => {
      const fixture = page(() => throwError(() => ({ status: 500 })));
      expect(fixture.nativeElement.textContent).toContain('Error al cargar sus reservas');
    });
  });

  it('F07: abrir la confirmación con ?mpStatus=approved no marca la reserva como pagada', () => {
    const service = {
      confirmarPago: jasmine.createSpy('confirmarPago').and.returnValue(of({})),
      getReservaDetalle: () => of({ ...reservation, estado: 'CONFIRMADA' }),
    };
    setup(
      [{ provide: ReservaPublicService, useValue: service }],
      { reservaId: '7' },
      { mpStatus: 'approved' },
    );
    TestBed.createComponent(ConfirmacionPageComponent).componentInstance.ngOnInit();
    expect(service.confirmarPago).not.toHaveBeenCalled();
  });

  it('F08: un rechazo por fondos insuficientes lo explica', () => {
    setup();
    const page = TestBed.createComponent(PagoPageComponent).componentInstance;
    const message: string = (page as any).construirMensajePagoNoConfirmado(
      'rejected',
      'cc_rejected_insufficient_amount',
    );
    expect(message).toContain('insuficiente');
  });

  it('F09: editar un hotel no borra su imagen', () => {
    const update = jasmine.createSpy('updateHotel').and.returnValue(of({}));
    const hotel = {
      id: 1,
      nombre: 'H',
      direccion: 'D',
      departamento: { id: 1 },
      habitaciones: [],
      imagenUrl: 'https://example.com/hotel.jpg',
    };
    setup(
      [
        { provide: HotelService, useValue: { getById: () => of(hotel), updateHotel: update } },
        { provide: TipoHabitacionService, useValue: { getAll: () => of([]) } },
        { provide: DepartamentoService, useValue: { getAll: () => of([]) } },
      ],
      { id: '1' },
    );
    const page = TestBed.createComponent(UpdateHotelComponent).componentInstance;
    page.ngOnInit();
    page.onSubmit();
    expect(update.calls.mostRecent().args[1].imagenUrl).not.toBe('');
  });
});
