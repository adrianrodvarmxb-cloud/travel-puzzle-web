'use client';
/**
 * REQ-290/291/293: autocompletado agrupado bajo el buscador de /tours (tras SEARCH_SUGGEST_ENABLED).
 * Desde 3 caracteres con debounce de 250 ms; flechas, Inicio/Fin, Enter y Escape; patrón combobox de WAI-ARIA.
 * Máx. 10 en escritorio y 6 en celular. Render determinista: sin Intl, fechas ni azar al pintar (INC-001).
 */
import { useEffect, useRef, useState, type KeyboardEvent } from 'react';
import { DEBOUNCE_MS, MAX_ITEMS_MOBILE, cleanQuery, highlight, nextActive, repartir } from '@/search/lib/suggest';
import { suggestCopy } from '@/search/lib/suggest-copy';
import type { SuggestGroup, SuggestItem, SuggestResponse } from '@/search/suggest';

export interface SuggestState {
  items: SuggestItem[];
  open: boolean;
  active: number;
  onKeyDown: (e: KeyboardEvent<HTMLInputElement>) => void;
  /** se llama al escribir: el valor que llega de la URL no abre la lista */
  onInput: () => void;
  close: () => void;
  listId: string;
  activeId: string | undefined;
}

/** Pide sugerencias para `q` y maneja el teclado. `onPick` recibe el elemento elegido. */
export function useSearchSuggest(q: string, language: string, enabled: boolean, onPick: (item: SuggestItem) => void): SuggestState {
  const [items, setItems] = useState<SuggestItem[]>([]);
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState(-1);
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
          const list = body?.items ?? []; // el orden lo decide suggestFor (REQ-11218)
          setItems(list); setActive(-1); setOpen(list.length > 0);
        })
        .catch(() => { /* sin sugerencias: el buscador sigue igual */ });
    }, DEBOUNCE_MS);
    return () => { clearTimeout(timer); ctrl.abort(); };
  }, [q, language, enabled]);

  const close = () => { setOpen(false); setActive(-1); };
  const onKeyDown = (e: KeyboardEvent<HTMLInputElement>) => {
    if (!enabled || !open || !items.length) return;
    if (e.key === 'Enter' && active >= 0) { e.preventDefault(); onPick(items[active]); close(); return; }
    if (e.key === 'Escape') { e.preventDefault(); close(); return; }
    if (['ArrowDown', 'ArrowUp', 'Home', 'End'].includes(e.key)) { e.preventDefault(); setActive((a) => nextActive(a, e.key, items.length)); }
  };
  return { items, open: enabled && open, active, onKeyDown, onInput: () => { typed.current = true; }, close, listId, activeId: active >= 0 ? `${listId}-${active}` : undefined };
}

/** Oscurece la página mientras hay sugerencias (UX-86). Va junto al formulario, no dentro: su desenfoque atraparía el `fixed`. */
// REQ-11820
export const SuggestBackdrop = ({ open }: { open: boolean }) => (open ? <div aria-hidden="true" className="fixed inset-0 z-20 bg-[#050A1C]/60" /> : null);

/** Lista desplegable agrupada. Resalta lo que falta por escribir. */
export function SearchSuggestList({ state, q, language, onPick }: { state: SuggestState; q: string; language: string; onPick: (item: SuggestItem) => void }) {
  const c = suggestCopy(language);
  const ref = useRef<HTMLUListElement>(null);
  // REQ-11820 (UX-87): si la lista no cabe (inicio, teclado del celular), sube el buscador bajo el menú.
  useEffect(() => {
    const box = ref.current?.getBoundingClientRect(), campo = ref.current?.parentElement?.getBoundingClientRect();
    if (!box || !campo || box.bottom <= (window.visualViewport?.height ?? window.innerHeight)) return;
    window.scrollBy({ top: campo.top - 96, behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' });
  }, [state.open]);
  if (!state.open) return null;
  const heading: Record<SuggestGroup, string> = { didYouMean: c.didYouMean, destination: c.destinations, attraction: c.attractions, activity: c.activities, tour: c.tours, category: c.categories, guide: c.guides };
  const enCelular = new Set(repartir(state.items, MAX_ITEMS_MOBILE)); // REQ-11820: 6 en celular, con todos los grupos
  let last: SuggestGroup | null = null;
  return (
    <ul ref={ref} id={state.listId} role="listbox" aria-label={c.listLabel}
      className="absolute left-0 right-0 top-full z-40 mt-2 rounded-2xl max-sm:rounded-t-none border border-white/15 bg-[#0F1A3D] py-2 text-left shadow-2xl">
      {state.items.map((item, i) => {
        const showHeading = item.group !== last;
        last = item.group;
        const mobileHidden = enCelular.has(item) ? '' : 'hidden md:block';
        return (
          <li key={`${item.group}-${item.href}`} className={mobileHidden} role="presentation">
            {showHeading && <p className="px-4 pb-1 pt-2.5 text-xs font-semibold text-[#A9B6D6]">{heading[item.group]}</p>}
            <a id={`${state.listId}-${i}`} role="option" aria-selected={state.active === i} href={item.href}
              onMouseDown={(e) => { e.preventDefault(); onPick(item); state.close(); }}
              className={`flex items-baseline justify-between gap-3 px-4 py-3 text-sm text-white md:py-2 ${state.active === i ? 'bg-white/10' : 'hover:bg-white/5'}`}>
              <span className="min-w-0 truncate">
                {highlight(item.label, item.group === 'didYouMean' ? '' : q).map((s, k) => (s.strong ? <strong key={k} className="font-semibold">{s.text}</strong> : <span key={k} className="text-[#C9D6F5]">{s.text}</span>))}
              </span>
              {item.hint && <span className="shrink-0 text-xs text-[#A9B6D6]">{item.hint}</span>}
            </a>
          </li>
        );
      })}
    </ul>
  );
}
