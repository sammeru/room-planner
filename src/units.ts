import type { Unit } from './types';

export const toUnit = (cm: number, u: Unit) => (u === 'in' ? +(cm / 2.54).toFixed(1) : Math.round(cm));
export const fromUnit = (v: number, u: Unit) => (u === 'in' ? v * 2.54 : v);

/** Human-readable length: "1.6 m", "45 cm", "5′ 3″". */
export function fmt(cm: number, u: Unit): string {
  if (u === 'in') {
    const i = Math.round(cm / 2.54), f = Math.floor(i / 12);
    return f ? `${f}′${i % 12 ? ` ${i % 12}″` : ''}` : `${i}″`;
  }
  return cm >= 100 ? `${(cm / 100).toFixed(1)} m` : `${Math.round(cm)} cm`;
}
