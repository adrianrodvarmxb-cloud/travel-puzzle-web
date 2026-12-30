'use client';
import { useRef, type InputHTMLAttributes } from 'react';

/**
 * REQ-11938 (guía UX-18): cantidad con − y +. Es un input numérico de verdad (se puede teclear y se manda en formularios);
 * los botones usan stepUp/stepDown, que respetan min y max, y avisan con `input` para que el formulario reaccione.
 */
export function Stepper({ label, className = '', ...input }: { label: string } & Omit<InputHTMLAttributes<HTMLInputElement>, 'type'>) {
  const ref = useRef<HTMLInputElement>(null);
  const step = (dir: 1 | -1) => {
    const el = ref.current;
    if (!el) return;
    const before = el.value;
    if (dir > 0) el.stepUp(); else el.stepDown();
    if (el.value !== before) el.dispatchEvent(new Event('input', { bubbles: true }));
  };
  const btn = 'h-11 w-11 shrink-0 rounded-lg border border-white/30 text-xl font-semibold text-white hover:bg-white/10';
  return (
    <span className={`flex items-center gap-2 ${className}`}>
      <button type="button" className={btn} aria-label={`${label} −1`} onClick={() => step(-1)}>−</button>
      <input ref={ref} type="number" inputMode="numeric" aria-label={label} {...input} className="h-11 w-14 rounded-lg bg-white text-center text-base text-[#1A1A1A] [appearance:textfield] [&::-webkit-inner-spin-button]:appearance-none" />
      <button type="button" className={btn} aria-label={`${label} +1`} onClick={() => step(1)}>+</button>
    </span>
  );
}
