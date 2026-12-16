export type EstadoJornada = 'ABIERTO' | 'CERRADO';

export interface JornadaResponse {
  id: number;
  fecha: string;
  horaInicio: string;
  horaFin: string;
  aforoMaximo: number;
  plazasOcupadas: number;
  plazasLibres: number;
  estado: EstadoJornada;
  /** Precio por plaza calculado por el backend según la fecha. */
  precioEntradaCentimos: number;
}

export interface CrearJornadaRequest {
  fecha: string;
  aforoMaximo: number;
  horaInicio?: string | null;
  horaFin?: string | null;
}

export interface ActualizarAforoRequest {
  aforoMaximo: number;
}

export interface ActualizarEstadoRequest {
  estado: EstadoJornada;
}

export interface CrearJornadasLoteRequest {
  fechaDesde: string;
  fechaHasta: string;
  aforoMaximo: number;
  horaInicio?: string | null;
  horaFin?: string | null;
}

export interface JornadasLoteResponse {
  creadas: JornadaResponse[];
  totalCreados: number;
  totalOmitidas: number;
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
