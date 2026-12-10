/**
 * Archivo índice de interfaces - Exporta todos los DTOs del frontend
 * Estos DTOs coinciden exactamente con los del backend Spring Boot
 */

// Departamento
export * from './departamento/departamento-response.interface';

// Tipo Habitación
export * from './tipo-habitacion/tipo-habitacion-response.interface';

// Habitación
export * from './habitacion/habitacion-response.interface';
export * from './habitacion/habitacion-request.interface';
export * from './habitacion/ocupacion.interface';

// Hotel
export * from './hotel/hotel-response.interface';
export * from './hotel/hotel-request.interface';

// Reserva
export * from './reserva/reserva.interface';

// Dashboard
export * from './dashboard/dashboard.interface';

// Auth
export type { LoginRequest, RegisterRequest, AuthResponse } from './auth/auth.interface';
export type { UserResponse } from './auth/userResponse.interface';
export type { Role } from './auth/role.interface';
