export type Rol = 'VECINO' | 'TAQUILLERO';

export interface UsuarioResponse {
  id: number;
  email: string;
  nombre: string;
  rol: Rol;
}

export interface AuthResponse {
  token: string;
  usuario: UsuarioResponse;
}

export interface LoginRequest {
  email: string;
  password: string;
}

export interface RegisterRequest {
  nombre: string;
  email: string;
  password: string;
}
