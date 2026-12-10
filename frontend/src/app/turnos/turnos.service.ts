import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable } from 'rxjs';
import {
  ActualizarAforoRequest,
  ActualizarEstadoRequest,
  CrearTurnoRequest,
  CrearTurnosLoteRequest,
  EstadoTurno,
  TurnoResponse,
  TurnosLoteResponse,
} from './turnos.models';

@Injectable({ providedIn: 'root' })
export class TurnosService {
  private readonly http = inject(HttpClient);

  listarPorFecha(fecha: string): Observable<TurnoResponse[]> {
    return this.http.get<TurnoResponse[]>('/api/turnos', { params: { fecha } });
  }

  obtenerPorId(id: number): Observable<TurnoResponse> {
    return this.http.get<TurnoResponse>(`/api/turnos/${id}`);
  }

  crear(payload: CrearTurnoRequest): Observable<TurnoResponse> {
    return this.http.post<TurnoResponse>('/api/taquillero/turnos', payload);
  }

  crearLote(payload: CrearTurnosLoteRequest): Observable<TurnosLoteResponse> {
    return this.http.post<TurnosLoteResponse>('/api/taquillero/turnos/lote', payload);
  }

  actualizarAforo(turnoId: number, aforoMaximo: number): Observable<TurnoResponse> {
    const payload: ActualizarAforoRequest = { aforoMaximo };
    return this.http.patch<TurnoResponse>(`/api/taquillero/turnos/${turnoId}/aforo`, payload);
  }

  cambiarEstado(turnoId: number, estado: EstadoTurno): Observable<TurnoResponse> {
    const payload: ActualizarEstadoRequest = { estado };
    return this.http.patch<TurnoResponse>(`/api/taquillero/turnos/${turnoId}/estado`, payload);
  }
}
