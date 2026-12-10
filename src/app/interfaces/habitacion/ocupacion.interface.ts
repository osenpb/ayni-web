/** Coincide con backend OcupacionHotelResponse.java. Los rangos son semiabiertos: [inicio, fin). */
export interface RangoOcupado {
  inicio: string;
  fin: string;
}

export interface HabitacionOcupacion {
  habitacionId: number;
  ocupado: RangoOcupado[];
}

export interface OcupacionHotelResponse {
  hotelId: number;
  desde: string;
  hasta: string;
  habitaciones: HabitacionOcupacion[];
}
