'use client';

import { useEffect, useRef, useState } from 'react';
import Link from '@/components/i18n/LocalizedLink';
import { elegir, faltantes, PASOS, termina, type Pregunta, type Respuestas } from '@/encuesta/lib/preguntas';

const HECHA = 'tp_encuesta_viajes_2027';
const COMPARTIR = `https://wa.me/?text=${encodeURIComponent('Encuesta sobre cómo queremos viajar en 2027. Son diez preguntas y es anónima: https://travelpuzzle.com.mx/encuesta?utm_source=whatsapp')}`;
type Vista = 'preguntas' | 'fuera' | 'gracias';

// El navegador privado puede bloquear localStorage: la encuesta sigue sin él.
const leer = () => { try { return localStorage.getItem(HECHA); } catch { return null; } };
const anotar = () => { try { localStorage.setItem(HECHA, '1'); } catch { /* sin memoria del navegador */ } };

/** REQ-11905: una pregunta con todas sus opciones a la vista (UX-22, UX-26, UX-27); la de 32 estados va en lista. */
function Campo({ p, valor, falta, onChange }: { p: Pregunta; valor: string[]; falta: boolean; onChange: (v: string[]) => void }) {
  const error = falta ? <p id={`${p.id}-error`} className="mt-2 text-sm text-[#FF8A73]">Falta esta respuesta. Elige una opción para seguir.</p> : null;
  if (p.lista) {
    return (
      <div>
        <label htmlFor={p.id} className="font-display text-lg font-bold text-white">{p.texto}</label>
        <select id={p.id} value={valor[0] ?? ''} onChange={(e) => onChange([e.target.value])} aria-invalid={falta} aria-describedby={falta ? `${p.id}-error` : undefined}
          className="mt-3 min-h-12 w-full rounded-xl border border-[#6F82B5] bg-[#0A1330] px-4 text-base text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#008DFF]">
          <option value="" disabled>Elige tu estado</option>
          {p.opciones.map((o) => <option key={o.id} value={o.id}>{o.texto}</option>)}
        </select>
        {error}
      </div>
    );
  }
  const lleno = p.max > 1 && valor.length >= p.max;
  // Opciones cortas en dos columnas: el paso se recorre con menos desplazamiento en celular.
  const cortas = p.opciones.every((o) => o.texto.length <= 12);
  return (
    <fieldset id={p.id} tabIndex={-1} aria-describedby={falta ? `${p.id}-error` : undefined} className="focus:outline-none">
      <legend className="font-display text-lg font-bold text-white">{p.texto}</legend>
      {p.max > 1 && <p className="mt-1 text-sm text-[#C9D6F5]" aria-live="polite">Elige hasta {p.max}. Llevas {valor.length}.</p>}
      <div className={`mt-3 grid gap-2 ${cortas ? 'grid-cols-2' : 'sm:grid-cols-2'}`}>
        {p.opciones.map((o) => {
          const activa = valor.includes(o.id);
          return (
            <label key={o.id} className={`flex min-h-12 cursor-pointer items-center gap-3 rounded-xl border px-4 py-2 text-base text-white has-[:focus-visible]:ring-2 has-[:focus-visible]:ring-[#008DFF] ${activa ? 'border-[#008DFF] bg-[#008DFF]/20' : 'border-[#6F82B5] bg-[#0A1330]'} ${lleno && !activa && !o.sola ? 'cursor-not-allowed text-[#A9B6D6]' : ''}`}>
              <input type={p.max > 1 ? 'checkbox' : 'radio'} name={p.id} value={o.id} checked={activa} disabled={lleno && !activa && !o.sola} onChange={() => onChange(elegir(p, valor, o.id))} className="h-5 w-5 shrink-0 accent-[#008DFF]" />
              {o.texto}
            </label>
          );
        })}
      </div>
      {error}
    </fieldset>
  );
}

/** REQ-11905: encuesta de viajes 2027 en tres pasos (UX-20), sin datos personales. Lo contestado no se pierde si falla el envío (UX-16). */
export function EncuestaForm() {
  const [paso, setPaso] = useState(0);
  const [r, setR] = useState<Respuestas>({});
  const [faltan, setFaltan] = useState<string[]>([]);
  const [vista, setVista] = useState<Vista>('preguntas');
  const [enviando, setEnviando] = useState(false);
  const [error, setError] = useState(false);
  const id = useRef<string | null>(null);
  const titulo = useRef<HTMLHeadingElement>(null);
  const movido = useRef(false);

  useEffect(() => { if (leer()) setVista('gracias'); }, []);
  // Al cambiar de paso o de pantalla, el foco y la vista van al título nuevo.
  useEffect(() => { if (movido.current) { titulo.current?.focus(); titulo.current?.scrollIntoView({ block: 'center' }); } }, [paso, vista]);

  const ir = (n: number) => { movido.current = true; setFaltan([]); setError(false); setPaso(n); };

  async function seguir(e: React.FormEvent) {
    e.preventDefault();
    movido.current = true;
    if (termina(r)) { setVista('fuera'); return; }
    const f = faltantes(paso, r);
    setFaltan(f);
    if (f.length) { document.getElementById(f[0])?.focus(); document.getElementById(f[0])?.scrollIntoView({ block: 'center' }); return; }
    if (paso < PASOS.length - 1) { ir(paso + 1); return; }
    setEnviando(true);
    setError(false);
    id.current ??= crypto.randomUUID();
    const origen = new URLSearchParams(window.location.search).get('utm_source')?.toLowerCase() ?? 'directo';
    const ok = await fetch('/api/encuesta', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ id: id.current, origen, respuestas: r }) }).then((x) => x.ok, () => false);
    setEnviando(false);
    if (ok) { anotar(); setVista('gracias'); } else setError(true);
  }

  if (vista !== 'preguntas') {
    const t = vista === 'gracias'
      ? { h: 'Gracias, ya tenemos tus respuestas', p: 'Con todas las respuestas haremos un informe sobre cómo quieren viajar las personas en México en 2027. Se publicará en nuestro blog. Si conoces a alguien que viva en México, pásale la encuesta.' }
      : { h: 'Gracias por tu interés', p: 'Esta encuesta es para personas de 18 años o más que viven en México. No guardamos ninguna respuesta tuya.' };
    return (
      <div className="rounded-2xl border border-[#008DFF]/45 bg-[#0E1A40] p-6 md:p-8">
        <h2 ref={titulo} tabIndex={-1} className="font-display text-2xl font-bold text-white focus:outline-none">{t.h}</h2>
        <p className="mt-3 text-base leading-relaxed text-[#C9D6F5]">{t.p}</p>
        <div className="mt-6 flex flex-wrap items-center gap-3">
          <Link href="/destinos" className="inline-flex min-h-12 items-center rounded-full bg-[#C12909] px-6 text-base font-bold text-white hover:opacity-90">Ver destinos</Link>
          {vista === 'gracias' && <a href={COMPARTIR} target="_blank" rel="noopener noreferrer" className="inline-flex min-h-12 items-center rounded-full border border-white/60 px-6 text-base font-bold text-white hover:border-white">Compartir por WhatsApp</a>}
          {vista === 'fuera' && <button type="button" onClick={() => { setR({}); setPaso(0); setVista('preguntas'); }} className="min-h-12 px-3 text-base text-white underline underline-offset-4">Corregir mi respuesta</button>}
        </div>
      </div>
    );
  }

  const ultimo = paso === PASOS.length - 1;
  return (
    <form onSubmit={seguir} noValidate className="rounded-2xl border border-[#008DFF]/45 bg-[#0E1A40] p-5 md:p-8">
      <p className="text-sm text-[#C9D6F5]">Paso {paso + 1} de {PASOS.length}</p>
      <div className="mt-2 flex gap-1.5" aria-hidden>{PASOS.map((x, i) => <span key={x.titulo} className={`h-1.5 flex-1 rounded-full ${i <= paso ? 'bg-[#008DFF]' : 'bg-white/20'}`} />)}</div>
      <h2 ref={titulo} tabIndex={-1} className="font-display mt-5 text-2xl font-bold text-white focus:outline-none">{PASOS[paso].titulo}</h2>
      <div className="mt-6 space-y-8">
        {PASOS[paso].preguntas.map((p) => (
          <Campo key={p.id} p={p} valor={r[p.id] ?? []} falta={faltan.includes(p.id)} onChange={(v) => { setR((x) => ({ ...x, [p.id]: v })); if (v.length) setFaltan((x) => x.filter((y) => y !== p.id)); }} />
        ))}
      </div>
      {error && <p role="alert" className="mt-6 text-base text-[#FF8A73]">No pudimos guardar tus respuestas. Siguen aquí: espera un momento y vuelve a enviarlas.</p>}
      <div className="mt-8 flex flex-wrap items-center gap-3">
        <button type="submit" disabled={enviando} className="inline-flex min-h-12 w-full items-center justify-center rounded-full bg-[#C12909] px-8 text-base font-bold text-white hover:opacity-90 disabled:opacity-60 sm:w-auto">{enviando ? 'Enviando tus respuestas…' : ultimo ? 'Enviar respuestas' : 'Continuar'}</button>
        {paso > 0 && <button type="button" disabled={enviando} onClick={() => ir(paso - 1)} className="min-h-12 w-full px-3 text-base text-white underline underline-offset-4 sm:w-auto">Volver al paso anterior</button>}
      </div>
    </form>
  );
}
