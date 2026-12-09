export type OrigenReserva = 'VECINO' | 'TAQUILLA';

export type ModalidadPago = 'BONO' | 'PAGADO_TAQUILLA';

export type EstadoReserva = 'ACTIVA' | 'VALIDADA' | 'CANCELADA';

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
}

export interface CrearReservaVecinoRequest {
  turnoId: number;
  plazas: number;
  bonoId?: number | null;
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
