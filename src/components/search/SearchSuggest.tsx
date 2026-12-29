'use client';
/**
 * REQ-290/291/293: autocompletado agrupado bajo el buscador de /tours (tras SEARCH_SUGGEST_ENABLED).
 * Desde 3 caracteres con debounce de 250 ms; flechas, Inicio/Fin, Enter y Escape; patrón combobox de WAI-ARIA.
 * Reglas UX-80…95 de docs/guia-ux-ui-referentes.md (REQ-11820). Render determinista: sin Intl, fechas ni azar al pintar (INC-001).
 */
import { useEffect, useRef, useState, type InputHTMLAttributes, type KeyboardEvent, type MouseEvent } from 'react';
import { DEBOUNCE_MS, cleanQuery, highlight, nextActive, visibles } from '@/search/lib/suggest';
import { fill, searchHref, suggestCopy } from '@/search/lib/suggest-copy';
import { BUS_HREF, soloBus } from '@/search/lib/bus-turistico';
import type { SuggestGroup, SuggestItem, SuggestResponse } from '@/search/suggest';

export interface SuggestState {
  items: SuggestItem[];
  open: boolean;
  active: number;
  /** Lo que se buscó, ya sin errores de dedo: es lo que se resalta (UX-96). */
  text: string;
  /** Lo que muestra el campo: la opción activa con las flechas, para poder seguir escribiendo desde ahí (UX-90). */
  value: string;
  /** Teclado de búsqueda, sin autocorrección, y combobox si hay sugerencias. */
  inputProps: InputHTMLAttributes<HTMLInputElement>;
  /** se llama al escribir: el valor que llega de la URL no abre la lista */
  onInput: () => void;
  close: () => void;
  listId: string;
}

/** Pide sugerencias para `q` y maneja el teclado. `onPick` recibe el elemento elegido. */
export function useSearchSuggest(q: string, language: string, enabled: boolean, onPick: (item: SuggestItem) => void): SuggestState {
  const [items, setItems] = useState<SuggestItem[]>([]);
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState(-1);
  const [text, setText] = useState('');
  const typed = useRef(false);
  const listId = 'tours-search-suggestions';

  useEffect(() => {
    if (!enabled) return;
    const clean = cleanQuery(q);
    if (!clean || !typed.current) { setItems([]); setOpen(false); return; }
    const ctrl = new AbortController();
    const timer = setTimeout(() => {
      fetch(`/api/search/suggest?q=${encodeURIComponent(clean)}&language=${encodeURIComponent(language)}`, { signal: ctrl.signal })
        .then((r) => (r.ok ? (r.json() as Promise<SuggestResponse>) : null))
        .then((body) => {
          // El orden lo decide suggestFor (REQ-11218). REQ-11820: solo lo que se ve, para que las flechas no caigan en algo oculto.
          const buscado = (body?.corrected && body.correctedLabel) || clean;
          const list = visibles(body?.items ?? [], !matchMedia('(min-width: 768px)').matches, { group: 'all', label: fill(suggestCopy(language).viewAll, { q: buscado }), href: soloBus(clean) ? BUS_HREF : searchHref(clean) /* REQ-11826 */ });
          setItems(list); setText(buscado); setActive(-1); setOpen(list.length > 0);
        })
        .catch(() => { /* sin sugerencias: el buscador sigue igual */ });
    }, DEBOUNCE_MS);
    return () => { clearTimeout(timer); ctrl.abort(); };
  }, [q, language, enabled]);

  const close = () => { setOpen(false); setActive(-1); };
  const show = () => setOpen(items.length > 0);
  const onKeyDown = (e: KeyboardEvent<HTMLInputElement>) => {
    if (!enabled || !items.length) return;
    if (!open) { if (e.key === 'ArrowDown') { e.preventDefault(); show(); } return; }
    if (e.key === 'Enter' && active >= 0) { e.preventDefault(); onPick(items[active]); close(); return; }
    if (e.key === 'Escape') { e.preventDefault(); close(); return; }
    if (['ArrowDown', 'ArrowUp'].includes(e.key) || (active >= 0 && ['Home', 'End'].includes(e.key))) { e.preventDefault(); setActive((a) => nextActive(a, e.key, items.length)); }
  };
  const current = items[active];
  return {
    items, open: enabled && open, active, text, close, listId,
    value: current && current.group !== 'all' ? current.label : q,
    onInput: () => { typed.current = true; setActive(-1); },
    inputProps: {
      enterKeyHint: 'search', autoCorrect: 'off', autoCapitalize: 'none', spellCheck: false, onKeyDown,
      ...(enabled && { role: 'combobox', 'aria-expanded': open, 'aria-controls': listId, 'aria-autocomplete': 'list' as const, 'aria-activedescendant': active >= 0 ? `${listId}-${active}` : undefined, autoComplete: 'off', onBlur: close, onClick: show }),
    },
  };
}

export const SearchIcon = ({ className = '' }: { className?: string }) => (
  <svg aria-hidden="true" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" className={`shrink-0 ${className}`}><circle cx="11" cy="11" r="7" /><path d="m20 20-3.5-3.5" /></svg>
);

/** Borra lo escrito y deja el cursor en el campo (UX-91). Ocupa su lugar siempre: el texto no se mueve al aparecer. */
// REQ-11820
export function ClearSearch({ q, language, onClear }: { q: string; language: string; onClear: () => void }) {
  return (
    <button type="button" aria-label={suggestCopy(language).clear} onClick={(e) => { onClear(); e.currentTarget.form?.querySelector('input')?.focus(); }}
      className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-xl text-[#5B6785] hover:text-[#0A1330] ${q ? '' : 'invisible'}`}>
      <svg aria-hidden="true" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round"><path d="M6 6l12 12M18 6L6 18" /></svg>
    </button>
  );
}

/** Oscurece la página mientras hay sugerencias (UX-86). Va junto al formulario, no dentro: su desenfoque atraparía el `fixed`. */
// REQ-11820
export const SuggestBackdrop = ({ open }: { open: boolean }) => (open ? <div aria-hidden="true" className="fixed inset-0 z-20 bg-[#050A1C]/60" /> : null);

/** Lista desplegable agrupada, al ancho del formulario. Resalta lo escrito. */
export function SearchSuggestList({ state, language, onPick }: { state: SuggestState; language: string; onPick: (item: SuggestItem) => void }) {
  const c = suggestCopy(language);
  const ref = useRef<HTMLDivElement>(null);
  // REQ-11820 (UX-87): si la lista no cabe (inicio, teclado del celular), sube el buscador bajo el menú.
  useEffect(() => {
    const box = ref.current?.getBoundingClientRect(), campo = ref.current?.parentElement?.getBoundingClientRect();
    if (!box || !campo || box.bottom <= (window.visualViewport?.height ?? window.innerHeight)) return;
    window.scrollBy({ top: campo.top - 96, behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' });
  }, [state.open]);
  const heading: Record<Exclude<SuggestGroup, 'all'>, string> = { didYouMean: c.didYouMean, destination: c.destinations, attraction: c.attractions, activity: c.activities, tour: c.tours, category: c.categories, transport: c.transport, guide: c.guides };
  const pick = (e: MouseEvent, item: SuggestItem) => {
    if (e.metaKey || e.ctrlKey || e.shiftKey) return; // abrir en otra pestaña
    e.preventDefault(); onPick(item); state.close();
  };
  const groups = [...new Set(state.items.map((it) => it.group))];
  return (
    <>
      <p role="status" className="sr-only">{state.open ? fill(c.suggestionCount, { n: state.items.length }) : ''}</p>
      {state.open && (
        // onMouseDown: el campo conserva el foco; se elige al soltar, no al presionar (WCAG 2.5.2, UX-92).
        <div ref={ref} id={state.listId} role="listbox" aria-label={c.listLabel} onMouseDown={(e) => e.preventDefault()}
          className="absolute left-0 right-0 top-full z-40 mt-2 overflow-hidden rounded-2xl border border-white/15 bg-[#0F1A3D] py-2 text-left shadow-2xl">
          {groups.map((g) => (
            <div key={g} role="group" aria-labelledby={g === 'all' ? undefined : `${state.listId}-${g}`} className={g === 'all' ? 'mt-2 border-t border-white/15 pt-2' : ''}>
              {g !== 'all' && <p id={`${state.listId}-${g}`} className="px-4 pb-1 pt-2.5 text-xs font-semibold text-[#A9B6D6]">{heading[g]}</p>}
              {state.items.map((item, i) => item.group === g && (
                <a key={item.href} id={`${state.listId}-${i}`} role="option" aria-selected={state.active === i} tabIndex={-1} href={item.href} onClick={(e) => pick(e, item)}
                  className={`flex items-baseline justify-between gap-3 px-4 py-3 text-sm md:py-2 ${state.active === i ? 'bg-[#304A9F]' : 'hover:bg-white/10'} ${g === 'all' ? 'font-semibold text-white' : 'text-[#C9D6F5]'}`}>
                  <span className="line-clamp-2 min-w-0 md:line-clamp-1">
                    {g === 'all' || g === 'didYouMean' ? item.label : highlight(item.label, state.text).map((s, k) => (s.strong ? <strong key={k} className="font-semibold text-white">{s.text}</strong> : <span key={k}>{s.text}</span>))}
                  </span>
                  {item.hint && <span className={`max-w-[45%] shrink-0 truncate text-xs ${state.active === i ? 'text-white' : 'text-[#A9B6D6]'}`}>{item.hint}</span>}
                </a>
              ))}
            </div>
          ))}
        </div>
      )}
    </>
  );
}
