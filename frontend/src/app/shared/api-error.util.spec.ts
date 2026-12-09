import { HttpErrorResponse } from '@angular/common/http';
import { extraerMensajeError } from './api-error.util';

const FALLBACK = 'No se ha podido completar la operación.';

function errorHttp(status: number, body: unknown = null): HttpErrorResponse {
  return new HttpErrorResponse({ status, error: body, url: '/api/prueba' });
}

describe('extraerMensajeError', () => {
  it('deberia_preferir_el_campo_error_del_backend', () => {
    expect(extraerMensajeError(errorHttp(409, { error: 'No quedan plazas libres' }), FALLBACK)).toBe(
      'No quedan plazas libres',
    );
  });

  it('deberia_usar_el_campo_message_cuando_no_hay_campo_error', () => {
    expect(extraerMensajeError(errorHttp(400, { message: 'Datos inválidos' }), FALLBACK)).toBe(
      'Datos inválidos',
    );
  });

  it('deberia_ignorar_mensajes_vacios_o_no_textuales_y_usar_el_fallback', () => {
    expect(extraerMensajeError(errorHttp(500, { error: '   ' }), FALLBACK)).toBe(FALLBACK);
    expect(extraerMensajeError(errorHttp(500, { error: { traza: 'x' } }), FALLBACK)).toBe(FALLBACK);
  });

  it('deberia_devolver_mensaje_de_sesion_caducada_para_401', () => {
    expect(extraerMensajeError(errorHttp(401), FALLBACK)).toBe(
      'Tu sesión ha caducado. Vuelve a entrar.',
    );
  });

  it('deberia_devolver_mensaje_de_permisos_para_403', () => {
    expect(extraerMensajeError(errorHttp(403), FALLBACK)).toBe(
      'No tienes permisos para realizar esta acción.',
    );
  });

  it('deberia_devolver_mensaje_de_recurso_no_encontrado_para_404', () => {
    expect(extraerMensajeError(errorHttp(404), FALLBACK)).toBe(
      'No se ha encontrado el recurso solicitado.',
    );
  });

  it('deberia_devolver_mensaje_de_conflicto_para_409_sin_cuerpo', () => {
    expect(extraerMensajeError(errorHttp(409), FALLBACK)).toBe(
      'La operación no se ha podido completar por un conflicto con los datos actuales.',
    );
  });

  it('deberia_devolver_mensaje_de_conexion_para_errores_de_red', () => {
    expect(extraerMensajeError(errorHttp(0), FALLBACK)).toBe(
      'No se ha podido conectar con el servidor. Revisa tu conexión e inténtalo de nuevo.',
    );
  });

  it('deberia_devolver_el_fallback_para_errores_desconocidos_sin_exponer_trazas', () => {
    expect(extraerMensajeError(errorHttp(500), FALLBACK)).toBe(FALLBACK);
    expect(extraerMensajeError(new Error('stack trace interno'), FALLBACK)).toBe(FALLBACK);
    expect(extraerMensajeError('texto suelto', FALLBACK)).toBe(FALLBACK);
  });
});
