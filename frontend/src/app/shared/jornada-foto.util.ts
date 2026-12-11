export interface FotoJornada {
  src: string;
  alt: string;
}

const FOTOS: readonly FotoJornada[] = [
  { src: '/images/pool-turno-manana.jpg', alt: 'Piscina municipal iluminada al sol' },
  { src: '/images/pool-turno-tarde.jpg', alt: 'Piscina municipal con luz cálida de verano' },
  {
    src: '/images/pool-gallery-1.jpg',
    alt: 'Vaso principal de la piscina municipal al aire libre',
  },
  { src: '/images/pool-gallery-2.jpg', alt: 'Zona de descanso y solárium junto al agua' },
  { src: '/images/pool-gallery-3.jpg', alt: 'Calles de nado con agua limpia y despejada' },
];

function indiceFoto(fecha: string): number {
  const [anio, mes, dia] = fecha.split('-').map(Number);
  if (!Number.isFinite(anio) || !Number.isFinite(mes) || !Number.isFinite(dia)) {
    return 0;
  }
  return ((anio + mes + dia) % FOTOS.length + FOTOS.length) % FOTOS.length;
}

/** Foto determinista por fecha: la misma jornada muestra siempre la misma imagen. */
export function fotoPrincipalJornada(fecha: string): FotoJornada {
  return FOTOS[indiceFoto(fecha)] ?? FOTOS[0];
}

/** Galería del detalle: foto principal de la fecha seguida de 3 miniaturas adicionales. */
export function galeriaJornada(fecha: string): FotoJornada[] {
  const indice = indiceFoto(fecha);
  return [0, 1, 2, 3].map((desplazamiento) => FOTOS[(indice + desplazamiento) % FOTOS.length]);
}
