import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable } from 'rxjs';
import { BonoResponse, EmitirBonoTaquillaRequest, PreciosResponse, TipoBono } from './bonos.models';

@Injectable({ providedIn: 'root' })
export class BonosService {
  private readonly http = inject(HttpClient);

  listarPrecios(): Observable<PreciosResponse> {
    return this.http.get<PreciosResponse>('/api/precios');
  }

  listarPropios(): Observable<BonoResponse[]> {
    return this.http.get<BonoResponse[]>('/api/vecino/bonos');
  }

  comprar(tipo: TipoBono): Observable<BonoResponse> {
    return this.http.post<BonoResponse>('/api/vecino/bonos', { tipo });
  }

  listarVecino(emailVecino: string): Observable<BonoResponse[]> {
    return this.http.get<BonoResponse[]>('/api/taquillero/bonos', { params: { emailVecino } });
  }

  emitirEnTaquilla(payload: EmitirBonoTaquillaRequest): Observable<BonoResponse> {
    return this.http.post<BonoResponse>('/api/taquillero/bonos', payload);
  }
}
