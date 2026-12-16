'use client';

import { useId, useMemo, useRef, useState } from 'react';
import { LADAS, LADA_DEFECTO, aE164, esPaisLada, separarTelefono } from '@/booking/lib/lada';
import { opcionesLada, textosLada } from '@/booking/lib/lada-opciones';
import { cn } from '@/lib/utils';

/**
 * Celular con selector de lada (pedido del PO, 16-12-2026): bandera y lada a la izquierda, México (+52) por defecto,
 * como GetYourGuide, Civitatis y Booking. El selector es el <select> nativo (en celular abre la lista del sistema)
 * encima de una caja que muestra solo la bandera y la lada. Lo que se manda es E.164 («+525512345678»):
 * - con `name`, en un campo oculto con ese nombre (formularios que se envían con FormData o POST);
 * - con `onValueChange`, al padre (formularios con estado). Vacío mientras el número no sea válido.
 * Un número pegado con «+» o «00» cambia el país solo. Si el número no es válido, el navegador no deja enviar.
 */
export interface PhoneFieldProps {
  lang: string;
  /** Nombre del campo oculto con el número en E.164. */
  name?: string;
  /** Número inicial en E.164 (p. ej. de la cuenta). */
  defaultValue?: string;
  onValueChange?: (e164: string) => void;
  required?: boolean;
  placeholder?: string;
  /** Etiqueta visible del número (opcional; el selector tiene la suya para lectores de pantalla). */
  label?: string;
  labelClassName?: string;
  /** Estilo de caja de cada formulario (el mismo que sus otros campos). */
  fieldClassName: string;
  className?: string;
}

function inicial(valor: string | undefined): { iso: string; nacional: string } {
  const s = valor ? separarTelefono(valor) : null;
  if (!s || !esPaisLada(s.iso)) return { iso: LADA_DEFECTO, nacional: '' };
  // Ya válido: se muestra limpio («+5215512345678» → «5512345678»).
  const e164 = aE164(s.iso, s.nacional);
  return { iso: s.iso, nacional: e164 ? e164.slice(1 + LADAS[s.iso].length) : s.nacional };
}

export function PhoneField({ lang, name, defaultValue, onValueChange, required, placeholder, label, labelClassName, fieldClassName, className }: PhoneFieldProps) {
  const id = useId();
  const ref = useRef<HTMLInputElement>(null);
  const [{ iso, nacional }, setValor] = useState(() => inicial(defaultValue));
  const opciones = useMemo(() => opcionesLada(lang), [lang]);
  const e164 = nacional ? aE164(iso, nacional) : null;
  const t = textosLada(lang, iso);
  const actual = opciones.find((o) => o.iso === iso) ?? opciones[0];

  function cambia(nuevoIso: string, nuevoNacional: string) {
    const pegado = separarTelefono(nuevoNacional, nuevoIso);
    const v = pegado ?? { iso: nuevoIso, nacional: nuevoNacional };
    setValor(v);
    const valido = v.nacional ? aE164(v.iso, v.nacional) : null;
    ref.current?.setCustomValidity(v.nacional && !valido ? textosLada(lang, v.iso).aviso : '');
    onValueChange?.(valido ?? '');
  }

  return (
    <div className={className}>
      {label && <label htmlFor={id} className={labelClassName}>{label}</label>}
      <div className="flex gap-2" data-phone-field>
        <div className={cn(fieldClassName, 'tp-banderas relative flex w-auto shrink-0 items-center gap-1.5 pr-7 focus-within:ring-2 focus-within:ring-[#008DFF]')} style={{ width: 'auto', paddingRight: '2rem' }}>
          <span aria-hidden className="text-lg leading-none">{actual.bandera}</span>
          <span aria-hidden>+{LADAS[iso]}</span>
          <svg aria-hidden viewBox="0 0 20 20" className="pointer-events-none absolute right-2 h-4 w-4 opacity-70"><path fill="currentColor" d="M5.3 7.3a1 1 0 0 1 1.4 0L10 10.6l3.3-3.3a1 1 0 1 1 1.4 1.4l-4 4a1 1 0 0 1-1.4 0l-4-4a1 1 0 0 1 0-1.4z" /></svg>
          <select aria-label={t.pais} value={iso} onChange={(e) => cambia(e.target.value, nacional)} data-lada={iso}
            className="tp-banderas absolute inset-0 h-full w-full cursor-pointer appearance-none text-base text-[#0A1330] opacity-0">
            {opciones.map((o) => <option key={o.iso} value={o.iso}>{`${o.bandera} ${o.nombre} +${o.lada}`}</option>)}
          </select>
        </div>
        <input ref={ref} id={id} type="tel" inputMode="tel" autoComplete="tel-national" required={required} maxLength={24}
          placeholder={placeholder} value={nacional} onChange={(e) => cambia(iso, e.target.value)}
          aria-label={label ? undefined : placeholder} className={cn(fieldClassName, 'min-w-0 flex-1')} />
        {name && <input type="hidden" name={name} value={e164 ?? ''} />}
      </div>
    </div>
  );
}
