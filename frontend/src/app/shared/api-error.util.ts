import { HttpErrorResponse } from '@angular/common/http';

const MENSAJE_RED = 'No se ha podido conectar con el servidor. Revisa tu conexión e inténtalo de nuevo.';

/**
 * Traduce un error HTTP a un texto limpio para el usuario.
 * Prefiere el `error` saneado del backend y evita exponer trazas técnicas.
 */
export function extraerMensajeError(error: unknown, fallback: string): string {
  if (!(error instanceof HttpErrorResponse)) {
    return fallback;
  }

  if (error.status === 0) {
    return MENSAJE_RED;
  }

  const mensajeBackend = leerMensajeBackend(error.error);
  if (mensajeBackend !== null) {
    return mensajeBackend;
  }

  switch (error.status) {
    case 401:
      return 'Tu sesión ha caducado. Vuelve a entrar.';
    case 403:
      return 'No tienes permisos para realizar esta acción.';
    case 404:
      return 'No se ha encontrado el recurso solicitado.';
    case 409:
      return 'La operación no se ha podido completar por un conflicto con los datos actuales.';
    default:
      return fallback;
  }
}

function leerMensajeBackend(cuerpo: unknown): string | null {
  if (typeof cuerpo === 'string') {
    return cuerpo.trim().length > 0 ? cuerpo.trim() : null;
  }
  if (cuerpo === null || typeof cuerpo !== 'object') {
    return null;
  }

  const { error, message } = cuerpo as { error?: unknown; message?: unknown };
  const candidato = typeof error === 'string' ? error : typeof message === 'string' ? message : null;
  return candidato !== null && candidato.trim().length > 0 ? candidato.trim() : null;
}
