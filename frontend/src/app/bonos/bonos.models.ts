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
  precioCentimos: number;
}

export interface ComprarBonoRequest {
  tipo: TipoBono;
}

export interface EmitirBonoTaquillaRequest {
  emailVecino: string;
  tipo: TipoBono;
}

export interface PreciosResponse {
  entradaEntreSemanaCentimos: number;
  entradaFinSemanaCentimos: number;
  bonoDiezCentimos: number;
  bonoVeinteCentimos: number;
}

export function formatearEuros(centimos: number): string {
  return new Intl.NumberFormat('es-ES', { style: 'currency', currency: 'EUR' }).format(centimos / 100);
}

export function precioBono(tipo: TipoBono, precios: PreciosResponse | null): number | null {
  if (!precios) return null;
  return tipo === 'DIEZ_BANOS' ? precios.bonoDiezCentimos : precios.bonoVeinteCentimos;
}
