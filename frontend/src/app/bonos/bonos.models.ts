export type TipoBono = 'DIEZ_BANOS' | 'VEINTE_BANOS';

export type EstadoBono = 'ACTIVO' | 'AGOTADO' | 'CADUCADO';

export interface BonoResponse {
  id: number;
  usuarioId: number;
  tipo: TipoBono;
  usosTotales: number;
  usosRestantes: number;
  fechaCompra: string;
  fechaCaducidad: string;
  estado: EstadoBono;
}

export interface ComprarBonoRequest {
  tipo: TipoBono;
}

export interface EmitirBonoTaquillaRequest {
  emailVecino: string;
  tipo: TipoBono;
}
