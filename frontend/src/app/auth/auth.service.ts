import { HttpClient } from '@angular/common/http';
import { Injectable, computed, inject, signal } from '@angular/core';
import { Observable, tap } from 'rxjs';
import { AuthResponse, LoginRequest, RegisterRequest, UsuarioResponse } from './auth.models';
import { limpiarPasesActivosCache } from '../reservas/reservas.models';

export const TOKEN_STORAGE_KEY = 'chapuzonbarrio.token';

@Injectable({ providedIn: 'root' })
export class AuthService {
  private readonly http = inject(HttpClient);

  private readonly tokenSignal = signal<string | null>(sessionStorage.getItem(TOKEN_STORAGE_KEY));
  private readonly usuarioSignal = signal<UsuarioResponse | null>(null);

  readonly token = this.tokenSignal.asReadonly();
  readonly usuario = this.usuarioSignal.asReadonly();
  readonly estaAutenticado = computed(() => this.tokenSignal() !== null);

  login(request: LoginRequest): Observable<AuthResponse> {
    return this.http
      .post<AuthResponse>('/api/auth/login', request)
      .pipe(tap((respuesta) => this.guardarSesion(respuesta)));
  }

  register(request: RegisterRequest): Observable<AuthResponse> {
    return this.http
      .post<AuthResponse>('/api/auth/register', request)
      .pipe(tap((respuesta) => this.guardarSesion(respuesta)));
  }

  cargarPerfil(): Observable<UsuarioResponse> {
    return this.http
      .get<UsuarioResponse>('/api/auth/me')
      .pipe(tap((usuario) => this.usuarioSignal.set(usuario)));
  }

  logout(): void {
    this.tokenSignal.set(null);
    this.usuarioSignal.set(null);
    sessionStorage.removeItem(TOKEN_STORAGE_KEY);
    limpiarPasesActivosCache();
  }

  private guardarSesion(respuesta: AuthResponse): void {
    this.tokenSignal.set(respuesta.token);
    this.usuarioSignal.set(respuesta.usuario);
    sessionStorage.setItem(TOKEN_STORAGE_KEY, respuesta.token);
  }
}
