import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable } from 'rxjs';
import {
  AsistentesTurnoResponse,
  CancelacionReservaResponse,
  CrearReservaVecinoRequest,
  CrearVentaTaquillaRequest,
  ReservaResponse,
  ValidacionQrResponse,
  ValidarQrRequest,
} from './reservas.models';

@Injectable({ providedIn: 'root' })
export class ReservasService {
  private readonly http = inject(HttpClient);

  listarPropias(): Observable<ReservaResponse[]> {
    return this.http.get<ReservaResponse[]>('/api/vecino/reservas');
  }

  reservar(payload: CrearReservaVecinoRequest): Observable<ReservaResponse> {
    return this.http.post<ReservaResponse>('/api/vecino/reservas', payload);
  }

  cancelar(reservaId: number): Observable<CancelacionReservaResponse> {
    return this.http.post<CancelacionReservaResponse>(
      `/api/vecino/reservas/${reservaId}/cancelar`,
      {},
    );
  }

  venderEnTaquilla(payload: CrearVentaTaquillaRequest): Observable<ReservaResponse> {
    return this.http.post<ReservaResponse>('/api/taquillero/ventas', payload);
  }

  validarQr(tokenQr: string): Observable<ValidacionQrResponse> {
    const payload: ValidarQrRequest = { tokenQr };
    return this.http.post<ValidacionQrResponse>('/api/taquillero/accesos/validar', payload);
  }

  listarAsistentesTurno(turnoId: number): Observable<AsistentesTurnoResponse> {
    return this.http.get<AsistentesTurnoResponse>(`/api/taquillero/turnos/${turnoId}/asistentes`);
  }

  validarContingencia(reservaId: number): Observable<ValidacionQrResponse> {
    return this.http.post<ValidacionQrResponse>(
      `/api/taquillero/reservas/${reservaId}/validar-contingencia`,
      {},
    );
  }
}
