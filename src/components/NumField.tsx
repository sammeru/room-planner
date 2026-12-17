import { useEffect, useState } from 'react';
import type { Unit } from '../types';
import { fromUnit, toUnit } from '../units';

interface Props {
  /** Value in cm. */
  cm: number;
  unit: Unit;
  onChange: (cm: number) => void;
  min?: number;
  max?: number;
  label: string;
}

/** A length input shown in the chosen unit. Keeps what the person types until it is a valid number. */
export function NumField({ cm, unit, onChange, min = 0, max = 1e5, label }: Props) {
  const [text, setText] = useState(String(toUnit(cm, unit)));
  const [focused, setFocused] = useState(false);
  useEffect(() => { if (!focused) setText(String(toUnit(cm, unit))); }, [cm, unit, focused]);
  return (
    <input type="number" step="any" inputMode="decimal" aria-label={label} value={text}
      onFocus={() => setFocused(true)} onBlur={() => setFocused(false)}
      onChange={e => {
        setText(e.target.value);
        const v = fromUnit(parseFloat(e.target.value), unit);
        if (v >= min && v <= max) onChange(v);
      }} />
  );
}
