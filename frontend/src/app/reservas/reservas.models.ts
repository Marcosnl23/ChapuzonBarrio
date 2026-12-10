export type OrigenReserva = 'VECINO' | 'TAQUILLA';

export type ModalidadPago = 'BONO' | 'PAGADO_TAQUILLA';

export type EstadoReserva = 'ACTIVA' | 'VALIDADA' | 'CANCELADA';

import type { FranjaTurno } from '../turnos/turnos.models';

export interface ReservaResponse {
  id: number;
  turnoId: number;
  usuarioId: number | null;
  bonoId: number | null;
  origen: OrigenReserva;
  modalidadPago: ModalidadPago;
  plazas: number;
  estado: EstadoReserva;
  tokenQr: string;
  creadoEn: string;
  fecha?: string | null;
  franja?: FranjaTurno | null;
  horaInicio?: string | null;
  horaFin?: string | null;
  emailVecino?: string | null;
}

export interface CrearReservaVecinoRequest {
  turnoId: number;
  plazas: number;
  bonoId?: number | null;
  usarBonoAutomatico?: boolean;
}

export interface CancelacionReservaResponse {
  reservaId: number;
  estado: EstadoReserva;
  reembolsado: boolean;
}

export interface CrearVentaTaquillaRequest {
  turnoId: number;
  plazas: number;
}

export interface ValidarQrRequest {
  tokenQr: string;
}

export interface ValidacionQrResponse {
  reservaId: number;
  turnoId: number;
  plazas: number;
  estado: EstadoReserva;
  validadaEn: string;
  fecha?: string | null;
  franja?: FranjaTurno | null;
  horaInicio?: string | null;
  horaFin?: string | null;
  emailVecino?: string | null;
}

export interface AsistenteReservaItem {
  reservaId: number;
  plazas: number;
  estado: EstadoReserva;
  origen: OrigenReserva;
  modalidadPago: ModalidadPago;
  nombreVecino?: string | null;
  emailVecino?: string | null;
}

export interface AsistentesTurnoResponse {
  turnoId: number;
  aforoMaximo: number;
  plazasOcupadas: number;
  plazasLibres: number;
  plazasYaValidadas: number;
  plazasPendientesLlegar: number;
  plazasVentaTaquilla: number;
  reservas: AsistenteReservaItem[];
}

export const PREFIJO_CACHE_PASES_ACTIVOS = 'chapuzonbarrio.pases_activos.';

export function claveCachePasesActivos(usuarioId: number): string {
  return `${PREFIJO_CACHE_PASES_ACTIVOS}${usuarioId}`;
}

export function guardarPasesActivosCache(usuarioId: number, reservas: ReservaResponse[]): void {
  if (typeof localStorage === 'undefined') {
    return;
  }
  const activas = reservas.filter((r) => r.estado === 'ACTIVA');
  localStorage.setItem(claveCachePasesActivos(usuarioId), JSON.stringify(activas));
}

export function leerPasesActivosCache(usuarioId: number): ReservaResponse[] {
  if (typeof localStorage === 'undefined') {
    return [];
  }
  const raw = localStorage.getItem(claveCachePasesActivos(usuarioId));
  if (!raw) {
    return [];
  }
  try {
    const parsed = JSON.parse(raw) as unknown;
    if (!Array.isArray(parsed)) {
      return [];
    }
    return parsed.filter(
      (item): item is ReservaResponse =>
        typeof item === 'object' &&
        item !== null &&
        (item as ReservaResponse).estado === 'ACTIVA' &&
        typeof (item as ReservaResponse).id === 'number',
    );
  } catch {
    return [];
  }
}

export function limpiarPasesActivosCache(): void {
  if (typeof localStorage === 'undefined') {
    return;
  }
  const claves: string[] = [];
  for (let i = 0; i < localStorage.length; i++) {
    const clave = localStorage.key(i);
    if (clave?.startsWith(PREFIJO_CACHE_PASES_ACTIVOS)) {
      claves.push(clave);
    }
  }
  for (const clave of claves) {
    localStorage.removeItem(clave);
  }
}

const PATRON_FECHA_ISO = /^\d{4}-\d{2}-\d{2}$/;

/**
 * Extrae la fecha del payload `v1:<reservaId>:<turnoId>:<fechaISO>:<plazas>`
 * codificado en base64url en el primer segmento del token QR.
 *
 * Solo sirve para mostrar información en la interfaz: nunca valida la firma,
 * que es competencia exclusiva del backend.
 */
export function parsearFechaDesdeTokenQr(tokenQr: string): string | null {
  if (!tokenQr) {
    return null;
  }

  const [payloadBase64Url] = tokenQr.split('.');
  if (!payloadBase64Url) {
    return null;
  }

  const payload = decodificarBase64Url(payloadBase64Url);
  if (payload === null) {
    return null;
  }

  const campos = payload.split(':');
  if (campos.length !== 5 || campos[0] !== 'v1') {
    return null;
  }

  const fecha = campos[3];
  return PATRON_FECHA_ISO.test(fecha) ? fecha : null;
}

function decodificarBase64Url(valor: string): string | null {
  const normalizado = valor.replace(/-/g, '+').replace(/_/g, '/');
  const relleno = '='.repeat((4 - (normalizado.length % 4)) % 4);
  try {
    return atob(normalizado + relleno);
  } catch {
    return null;
  }
}
