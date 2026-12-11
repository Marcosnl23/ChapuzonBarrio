import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable } from 'rxjs';
import {
  ActualizarAforoRequest,
  ActualizarEstadoRequest,
  CrearJornadaRequest,
  CrearJornadasLoteRequest,
  EstadoJornada,
  JornadaResponse,
  JornadasLoteResponse,
} from './jornadas.models';

@Injectable({ providedIn: 'root' })
export class JornadasService {
  private readonly http = inject(HttpClient);

  listarPorFecha(fecha: string): Observable<JornadaResponse[]> {
    return this.http.get<JornadaResponse[]>('/api/jornadas', { params: { fecha } });
  }

  listarPorRango(fechaDesde: string, fechaHasta: string): Observable<JornadaResponse[]> {
    return this.http.get<JornadaResponse[]>('/api/jornadas', {
      params: { fechaDesde, fechaHasta },
    });
  }

  obtenerPorId(id: number): Observable<JornadaResponse> {
    return this.http.get<JornadaResponse>(`/api/jornadas/${id}`);
  }

  crear(payload: CrearJornadaRequest): Observable<JornadaResponse> {
    return this.http.post<JornadaResponse>('/api/taquillero/jornadas', payload);
  }

  crearLote(payload: CrearJornadasLoteRequest): Observable<JornadasLoteResponse> {
    return this.http.post<JornadasLoteResponse>('/api/taquillero/jornadas/lote', payload);
  }

  actualizarAforo(jornadaId: number, aforoMaximo: number): Observable<JornadaResponse> {
    const payload: ActualizarAforoRequest = { aforoMaximo };
    return this.http.patch<JornadaResponse>(`/api/taquillero/jornadas/${jornadaId}/aforo`, payload);
  }

  cambiarEstado(jornadaId: number, estado: EstadoJornada): Observable<JornadaResponse> {
    const payload: ActualizarEstadoRequest = { estado };
    return this.http.patch<JornadaResponse>(`/api/taquillero/jornadas/${jornadaId}/estado`, payload);
  }
}
