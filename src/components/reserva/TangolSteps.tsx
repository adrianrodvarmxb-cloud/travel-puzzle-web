import { cancellationSummary } from '@/ficha/lib/cancellation';
import { GRUPO_COPY } from '@/booking/lib/grupo-copy';
import type { FichaLang } from '@/ficha/lib/model';
import type { QuoteLineKind, QuoteReason, TangolStepsModel } from '@/booking/lib/tangol-steps';
import { ProviderDateCalendar } from '@/components/tours/one/ProviderDateCalendar';
import type { FlowStepBodyProps } from './FlowStepper';
import { AutoSubmitForm } from './AutoSubmitForm';
import { longDayIn } from '@/cart/lib/copy';

/**
 * REQ-10959 · Ola 8, PR 3: cuerpos «fecha y horario» y «personas» de un tour de Tangol en la página del paso de
 * reserva único. Pintan lo que ya decidió `tangolSteps` (`page.tangol`): días que se ofrecen, opciones y horarios del
 * día, total por personas con la tarifa pública. Sin JS propio: los días y las opciones son enlaces y las personas
 * van en un formulario GET a la misma página. Nada de aquí reserva ni cobra; el paso «tus datos» aún no tiene cuerpo
 * y cae al asesor. Sin `page.tangol` (tarifas que no cargaron) no pintan nada: la ruta no los registra.
 * REQ-11324: los precios (por adulto, líneas y total) llegan ya en texto desde `tangolSteps` en pesos finales con el
 * 3 % de Stripe (REQ-11211, opción A); sin tipo de cambio, en la moneda del proveedor. Aquí no se formatea nada.
 */

interface Copy {
  pickDate: string;
  optionsOf: string;
  perAdult: string;
  perGroup: string;
  choose: string;
  noOptions: string;
  changeDate: string;
  people: string;
  adults: string;
  children: string;
  childrenAges: (from: number, to: number) => string;
  infants: string;
  update: string;
  line: Record<QuoteLineKind, string>;
  total: string;
  reason: Record<QuoteReason, string>;
  next: string;
}

const COPY: Record<FichaLang, Copy> = {
  es: { pickDate: 'Elige fecha y horario', optionsOf: 'Horarios del', perAdult: 'por adulto', perGroup: 'por grupo', choose: 'Elegir', noOptions: 'Ese día no hay salida; elige otra fecha.', changeDate: 'Cambiar fecha', people: '¿Cuántas personas?', adults: 'Adultos', children: 'Niños', childrenAges: (a, b) => `${a} a ${b} años`, infants: 'Bebés', update: 'Actualizar', line: { adult: 'Adultos', child: 'Niños', infant: 'Bebés', group: 'Grupo' }, total: 'Total', reason: { 'not-offered': 'Esa fecha u opción ya no se ofrece; elige otra.', 'no-adults': 'Se necesita al menos un adulto.', 'no-range': 'Para ese tamaño de grupo no hay tarifa publicada; un asesor te cotiza.', 'no-children': 'Esta opción no admite niños.', 'no-infants': 'Esta opción no admite bebés.' }, next: 'Continuar' },
  en: { pickDate: 'Choose date and time', optionsOf: 'Times on', perAdult: 'per adult', perGroup: 'per group', choose: 'Choose', noOptions: 'No departure that day; choose another date.', changeDate: 'Change date', people: 'How many people?', adults: 'Adults', children: 'Children', childrenAges: (a, b) => `${a} to ${b} years`, infants: 'Infants', update: 'Update', line: { adult: 'Adults', child: 'Children', infant: 'Infants', group: 'Group' }, total: 'Total', reason: { 'not-offered': 'That date or option is no longer offered; choose another.', 'no-adults': 'At least one adult is needed.', 'no-range': 'No published rate for that group size; an advisor will quote it.', 'no-children': 'This option does not take children.', 'no-infants': 'This option does not take infants.' }, next: 'Continue' },
  pt: { pickDate: 'Escolha data e horário', optionsOf: 'Horários de', perAdult: 'por adulto', perGroup: 'por grupo', choose: 'Escolher', noOptions: 'Nesse dia não há saída; escolha outra data.', changeDate: 'Mudar data', people: 'Quantas pessoas?', adults: 'Adultos', children: 'Crianças', childrenAges: (a, b) => `${a} a ${b} anos`, infants: 'Bebês', update: 'Atualizar', line: { adult: 'Adultos', child: 'Crianças', infant: 'Bebês', group: 'Grupo' }, total: 'Total', reason: { 'not-offered': 'Essa data ou opção já não se oferece; escolha outra.', 'no-adults': 'É preciso pelo menos um adulto.', 'no-range': 'Não há tarifa publicada para esse tamanho de grupo; um assessor cota.', 'no-children': 'Esta opção não aceita crianças.', 'no-infants': 'Esta opção não aceita bebês.' }, next: 'Continuar' },
  fr: { pickDate: 'Choisissez date et horaire', optionsOf: 'Horaires du', perAdult: 'par adulte', perGroup: 'par groupe', choose: 'Choisir', noOptions: "Pas de départ ce jour-là ; choisissez une autre date.", changeDate: 'Changer de date', people: 'Combien de personnes ?', adults: 'Adultes', children: 'Enfants', childrenAges: (a, b) => `${a} à ${b} ans`, infants: 'Bébés', update: 'Mettre à jour', line: { adult: 'Adultes', child: 'Enfants', infant: 'Bébés', group: 'Groupe' }, total: 'Total', reason: { 'not-offered': "Cette date ou option n'est plus proposée ; choisissez-en une autre.", 'no-adults': 'Il faut au moins un adulte.', 'no-range': 'Pas de tarif publié pour cette taille de groupe ; un conseiller vous fait un devis.', 'no-children': "Cette option n'accepte pas les enfants.", 'no-infants': "Cette option n'accepte pas les bébés." }, next: 'Continuer' },
  de: { pickDate: 'Datum und Uhrzeit wählen', optionsOf: 'Uhrzeiten am', perAdult: 'pro Erwachsenen', perGroup: 'pro Gruppe', choose: 'Wählen', noOptions: 'An diesem Tag keine Abfahrt; wählen Sie ein anderes Datum.', changeDate: 'Datum ändern', people: 'Wie viele Personen?', adults: 'Erwachsene', children: 'Kinder', childrenAges: (a, b) => `${a} bis ${b} Jahre`, infants: 'Kleinkinder', update: 'Aktualisieren', line: { adult: 'Erwachsene', child: 'Kinder', infant: 'Kleinkinder', group: 'Gruppe' }, total: 'Gesamt', reason: { 'not-offered': 'Dieses Datum oder diese Option wird nicht mehr angeboten; wählen Sie eine andere.', 'no-adults': 'Mindestens ein Erwachsener ist nötig.', 'no-range': 'Für diese Gruppengröße gibt es keinen veröffentlichten Preis; ein Berater macht ein Angebot.', 'no-children': 'Diese Option nimmt keine Kinder.', 'no-infants': 'Diese Option nimmt keine Kleinkinder.' }, next: 'Weiter' },
  it: { pickDate: 'Scegli data e orario', optionsOf: 'Orari del', perAdult: 'per adulto', perGroup: 'per gruppo', choose: 'Scegli', noOptions: 'Quel giorno non c’è partenza; scegli un’altra data.', changeDate: 'Cambia data', people: 'Quante persone?', adults: 'Adulti', children: 'Bambini', childrenAges: (a, b) => `${a} a ${b} anni`, infants: 'Neonati', update: 'Aggiorna', line: { adult: 'Adulti', child: 'Bambini', infant: 'Neonati', group: 'Gruppo' }, total: 'Totale', reason: { 'not-offered': 'Quella data o opzione non è più offerta; scegline un’altra.', 'no-adults': 'Serve almeno un adulto.', 'no-range': 'Per quel gruppo non c’è tariffa pubblicata; un consulente ti fa un preventivo.', 'no-children': 'Questa opzione non accetta bambini.', 'no-infants': 'Questa opzione non accetta neonati.' }, next: 'Continua' },
};

const copy = (lang: FichaLang): Copy => COPY[lang] ?? COPY.es;

const boton = 'inline-flex min-h-12 w-full items-center justify-center rounded-full bg-[#C12909] px-8 text-base font-semibold text-white hover:bg-[#a52208] sm:w-auto'; // REQ-11749
const enlace = 'inline-flex min-h-11 items-center text-sm text-white underline underline-offset-2';

// REQ-10959
export function TangolDateTimeBody({ page, lang }: FlowStepBodyProps) {
  const t = page.tangol;
  if (!t) return null;
  const c = copy(lang);
  return (
    <div data-tangol="date-time" className="space-y-6">
      <h2 className="font-display text-xl font-bold text-white">{c.pickDate}</h2>
      {t.calendar && (
        <div data-calendario className="rounded-2xl border border-white/10 bg-[#121D45] p-4 text-white">{/* REQ-11748: el calendario usa los colores del tema oscuro; sobre blanco no se leía */}
          <ProviderDateCalendar view={t.calendar} selectHref={t.dateHrefBase} selected={t.date} />
        </div>
      )}
      {t.date && (
        <div className="space-y-3">
          <h3 className="font-semibold text-white">{c.optionsOf} {longDayIn(t.date, lang)}</h3>{/* REQ-11748 */}
          {t.options.length === 0 && <p className="text-sm text-white/80">{c.noOptions}</p>}
          <ul className="space-y-2">
            {t.options.map((o) => (
              <li key={o.code} data-opcion={o.code}>
                {/* REQ-11334: toda la fila es el enlace (como los referentes); al tocarla se avanza a personas. */}
                <a href={o.href} className="flex flex-wrap items-center justify-between gap-3 rounded-xl bg-white/10 p-4 text-white hover:bg-white/20">
                  <span>
                    <span className="block font-semibold">{o.name}</span>
                    <span className="block text-sm text-white/80">
                      {o.startTime && <span>{o.startTime}</span>}
                      {o.startTime && o.priceText !== null && <span> · </span>}
                      {o.priceText !== null && <span>{o.priceText} {t.group ? c.perGroup : c.perAdult}</span>}
                    </span>
                    {(cancellationSummary(o.hoursCancelation, lang) ?? t.cancelText) && <span data-cancelacion className="block text-xs text-white/70">{cancellationSummary(o.hoursCancelation, lang) ?? t.cancelText}</span>}{/* REQ-11725: la misma frase que la ficha */}
                  </span>
                  <span className="rounded-full bg-[#C12909] px-5 py-2 text-sm font-semibold text-white">{c.choose}</span>
                </a>
              </li>
            ))}
          </ul>
        </div>
      )}
    </div>
  );
}

function Contador({ name, label, hint, value, min, max }: { name: string; label: string; hint?: string; value: number; min: number; max: number }) {
  const opciones = Array.from({ length: max - min + 1 }, (_, k) => min + k);
  return (
    <label className="flex items-center justify-between gap-3 rounded-xl bg-white/10 p-3 text-white">
      <span>
        <span className="font-semibold">{label}</span>
        {hint && <span className="block text-xs text-white/70">{hint}</span>}
      </span>
      <select name={name} defaultValue={String(value)} className="rounded-lg bg-white px-3 py-1.5 text-[#1A1A1A]">
        {opciones.map((n) => <option key={n} value={n}>{n}</option>)}
      </select>
    </label>
  );
}

// REQ-10959
export function TangolPeopleBody({ page, lang }: FlowStepBodyProps) {
  const t = page.tangol;
  if (!t) return null;
  const c = copy(lang);
  if (!t.date || !t.option) {
    return (
      <div data-tangol="people" className="space-y-3 text-white">
        <p className="text-sm text-white/80">{c.reason['not-offered']}</p>
        <a href={t.dateStepHref} className={boton}>{c.changeDate}</a>
      </div>
    );
  }
  const q = t.quote;
  const v = t.quoteView; // REQ-11324
  return (
    <div data-tangol="people" className="space-y-6 text-white">
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <h2 className="font-display text-xl font-bold">{c.people}</h2>
        <p className="text-sm text-white/80">{longDayIn(t.date, lang)}{t.option.startTime ? ` · ${t.option.startTime}` : ''} · {t.option.name} · <a href={t.dateStepHref} className={enlace}>{c.changeDate}</a></p>
      </div>
      {/* REQ-11333: el total se recalcula al cambiar las personas (el formulario se manda solo); sin botón «Actualizar». */}
      <AutoSubmitForm action={page.steps.find((s) => s.id === 'people')?.href.split('?')[0]} className="space-y-3" fallbackLabel={c.update}>
        <input type="hidden" name="paso" value="people" />
        <input type="hidden" name="fecha" value={t.date} />
        <input type="hidden" name="opcion" value={t.option.code} />
        <Contador name="adultos" label={c.adults} value={t.people.adults} min={1} max={20} />
        {t.childrenOffered && <Contador name="ninos" label={c.children} hint={t.ages ? c.childrenAges(t.ages.childFrom, t.ages.childTo) : undefined} value={t.people.children} min={0} max={20} />}
        {t.infantsOffered && <Contador name="bebes" label={c.infants} hint={t.ages?.infantFrom !== undefined && t.ages.infantTo !== undefined ? c.childrenAges(t.ages.infantFrom, t.ages.infantTo) : undefined} /* REQ-10646 */ value={t.people.infants} min={0} max={20} />}
      </AutoSubmitForm>
      {q && q.ok && q.total !== null && v && (
        <div data-total={q.total} data-total-mxn={v.final ? v.total : undefined} className="rounded-2xl bg-white/10 p-4">
          <ul className="space-y-1 text-sm text-white/90">
            {v.lines.map((l) => (
              <li key={l.kind} className="flex justify-between"><span>{c.line[l.kind]} × {l.count}</span><span>{l.text}</span></li>
            ))}
          </ul>
          <p className="mt-3 flex justify-between text-lg font-bold"><span>{c.total}</span><span>{v.total}</span></p>
          {v.note && <p className="mt-1 text-xs text-white/70">{v.equivale ? `${v.equivale} · ` : ""}{v.note}</p> /* REQ-11458 */}
          {t.group && <p data-grupo="" className="mt-2 text-sm font-semibold text-white">{GRUPO_COPY[lang].nota(t.group)}</p> /* REQ-12334 */}
        </div>
      )}
      {q && !q.ok && q.reason && <p data-motivo={q.reason} className="text-sm text-white/80">{q.reason === 'no-range' && t.group ? GRUPO_COPY[lang].excede(t.group) /* REQ-12334 */ : c.reason[q.reason]}</p>}
      {t.nextHref && <a data-siguiente="" href={t.nextHref} className={boton}>{c.next}</a>}
    </div>
  );
}
