'use client';

import { useRef, useState } from 'react';

const redondo = 'grid h-12 w-12 shrink-0 place-items-center rounded-full border border-white/40 text-2xl leading-none text-white hover:bg-white/20 disabled:opacity-40';

/** REQ-11775 · Cantidad con − y + (guía UX-18 y UX-01: zonas de 48 px a 8 px). También se puede escribir el número. */
export function Contador({ name, label, hint, value, min, max, menos, mas }: { name: string; label: string; hint?: string; value: number; min: number; max: number; menos: string; mas: string }) {
  const campo = useRef<HTMLInputElement>(null);
  const [n, setN] = useState(value);
  const mover = (paso: 1 | -1) => {
    const el = campo.current;
    if (!el) return;
    if (paso > 0) el.stepUp();
    else el.stepDown();
    el.dispatchEvent(new Event('input', { bubbles: true })); // el formulario se entera como si se hubiera escrito
  };
  return (
    <div className="flex items-center justify-between gap-3 rounded-xl bg-white/10 p-3 text-white">
      <label htmlFor={`personas-${name}`}>
        <span className="font-semibold">{label}</span>
        {hint && <span className="block text-sm text-white/80">{hint}</span>}
      </label>
      <span className="flex items-center gap-2">
        <button type="button" aria-label={`${menos}: ${label}`} disabled={n <= min} onClick={() => mover(-1)} className={redondo}>−</button>
        <input ref={campo} id={`personas-${name}`} type="number" inputMode="numeric" name={name} defaultValue={value} min={min} max={max} onChange={(e) => setN(Number(e.target.value))} className="h-12 w-10 bg-transparent text-center text-lg font-semibold text-white [appearance:textfield] [&::-webkit-inner-spin-button]:appearance-none" />
        <button type="button" aria-label={`${mas}: ${label}`} disabled={n >= max} onClick={() => mover(1)} className={redondo}>+</button>
      </span>
    </div>
  );
}
