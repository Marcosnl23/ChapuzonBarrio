export type FranjaTurno = 'MANANA' | 'TARDE';

export type EstadoTurno = 'ABIERTO' | 'CERRADO';

export interface TurnoResponse {
  id: number;
  fecha: string;
  franja: FranjaTurno;
  horaInicio: string;
  horaFin: string;
  aforoMaximo: number;
  plazasOcupadas: number;
  plazasLibres: number;
  estado: EstadoTurno;
}

export interface CrearTurnoRequest {
  fecha: string;
  franja: FranjaTurno;
  aforoMaximo: number;
  horaInicio?: string | null;
  horaFin?: string | null;
}

export interface ActualizarAforoRequest {
  aforoMaximo: number;
}

export interface ActualizarEstadoRequest {
  estado: EstadoTurno;
}

export interface CrearTurnosLoteRequest {
  fechaDesde: string;
  fechaHasta: string;
  aforoManana: number;
  aforoTarde: number;
  horaInicioManana?: string | null;
  horaFinManana?: string | null;
  horaInicioTarde?: string | null;
  horaFinTarde?: string | null;
}

export interface TurnosLoteResponse {
  creados: TurnoResponse[];
  totalCreados: number;
  totalOmitidos: number;
}

/**
 * Formatea una fecha como YYYY-MM-DD usando los componentes locales.
 * No usa `toISOString()` para evitar el desplazamiento de día en zonas UTC positivas.
 */
export function formatearFechaIso(fecha: Date): string {
  const anio = fecha.getFullYear();
  const mes = String(fecha.getMonth() + 1).padStart(2, '0');
  const dia = String(fecha.getDate()).padStart(2, '0');
  return `${anio}-${mes}-${dia}`;
}

/** Suma (o resta, con valores negativos) días a una fecha ISO YYYY-MM-DD. */
export function sumarDias(fechaIso: string, dias: number): string {
  const [anio, mes, dia] = fechaIso.split('-').map(Number);
  const fecha = new Date(anio, mes - 1, dia);
  fecha.setDate(fecha.getDate() + dias);
  return formatearFechaIso(fecha);
}
