import { horaSalida } from '@/tangol/lib/hora'; // REQ-12392
import { cancellationSummary } from '@/ficha/lib/cancellation';
import { GRUPO_COPY } from '@/booking/lib/grupo-copy';
import { avisoEdad, edadAdultos, rangoEdad } from '@/ficha/lib/edad-permitida';
import type { FichaLang } from '@/ficha/lib/model';
import type { QuoteLineKind, QuoteReason, TangolStepsModel } from '@/booking/lib/tangol-steps';
import { ProviderDateCalendar } from '@/components/tours/one/ProviderDateCalendar';
import type { FlowStepBodyProps } from './FlowStepper';
import { AutoSubmitForm } from './AutoSubmitForm';
import { Contador } from './Contador';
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
  infants: string;
  update: string;
  line: Record<QuoteLineKind, string>;
  total: string;
  reason: Record<QuoteReason, string>;
  next: string;
  /** REQ-11775: salida cuando la opción no admite a los menores que ya traía el enlace. */
  adultsOnly: string;
  less: string;
  more: string;
}

const COPY: Record<FichaLang, Copy> = {
  es: { pickDate: 'Elige fecha y horario', optionsOf: 'Horarios del', perAdult: 'por adulto', perGroup: 'en total', choose: 'Elegir', noOptions: 'Ese día no hay salida; elige otra fecha.', changeDate: 'Cambiar fecha', people: '¿Cuántas personas?', adults: 'Adultos', children: 'Niños', infants: 'Bebés', update: 'Actualizar', line: { adult: 'Adultos', child: 'Niños', infant: 'Bebés', group: 'Grupo' }, total: 'Total', reason: { 'not-offered': 'Esa fecha u opción ya no se ofrece; elige otra.', 'no-adults': 'Se necesita al menos un adulto.', 'no-range': 'Para ese tamaño de grupo no hay tarifa publicada; Mila te la cotiza.', 'no-children': 'Esta opción no admite niños.', 'no-infants': 'Esta opción no admite bebés.' }, next: 'Continuar', adultsOnly: 'Continuar solo con adultos', less: 'Quitar uno', more: 'Agregar uno' },
  en: { pickDate: 'Choose date and time', optionsOf: 'Times on', perAdult: 'per adult', perGroup: 'in total', choose: 'Choose', noOptions: 'No departure that day; choose another date.', changeDate: 'Change date', people: 'How many people?', adults: 'Adults', children: 'Children', infants: 'Infants', update: 'Update', line: { adult: 'Adults', child: 'Children', infant: 'Infants', group: 'Group' }, total: 'Total', reason: { 'not-offered': 'That date or option is no longer offered; choose another.', 'no-adults': 'At least one adult is needed.', 'no-range': 'No published rate for that group size; Mila will quote it for you.', 'no-children': 'This option does not take children.', 'no-infants': 'This option does not take infants.' }, next: 'Continue', adultsOnly: 'Continue with adults only', less: 'Remove one', more: 'Add one' },
  pt: { pickDate: 'Escolha data e horário', optionsOf: 'Horários de', perAdult: 'por adulto', perGroup: 'no total', choose: 'Escolher', noOptions: 'Nesse dia não há saída; escolha outra data.', changeDate: 'Mudar data', people: 'Quantas pessoas?', adults: 'Adultos', children: 'Crianças', infants: 'Bebês', update: 'Atualizar', line: { adult: 'Adultos', child: 'Crianças', infant: 'Bebês', group: 'Grupo' }, total: 'Total', reason: { 'not-offered': 'Essa data ou opção já não se oferece; escolha outra.', 'no-adults': 'É preciso pelo menos um adulto.', 'no-range': 'Não há tarifa publicada para esse tamanho de grupo; a Mila faz o orçamento.', 'no-children': 'Esta opção não aceita crianças.', 'no-infants': 'Esta opção não aceita bebês.' }, next: 'Continuar', adultsOnly: 'Continuar só com adultos', less: 'Remover um', more: 'Adicionar um' },
  fr: { pickDate: 'Choisissez date et horaire', optionsOf: 'Horaires du', perAdult: 'par adulte', perGroup: 'au total', choose: 'Choisir', noOptions: "Pas de départ ce jour-là ; choisissez une autre date.", changeDate: 'Changer de date', people: 'Combien de personnes ?', adults: 'Adultes', children: 'Enfants', infants: 'Bébés', update: 'Mettre à jour', line: { adult: 'Adultes', child: 'Enfants', infant: 'Bébés', group: 'Groupe' }, total: 'Total', reason: { 'not-offered': "Cette date ou option n'est plus proposée ; choisissez-en une autre.", 'no-adults': 'Il faut au moins un adulte.', 'no-range': 'Pas de tarif publié pour cette taille de groupe ; Mila vous fait un devis.', 'no-children': "Cette option n'accepte pas les enfants.", 'no-infants': "Cette option n'accepte pas les bébés." }, next: 'Continuer', adultsOnly: 'Continuer avec les adultes seulement', less: 'En retirer un', more: 'En ajouter un' },
  de: { pickDate: 'Datum und Uhrzeit wählen', optionsOf: 'Uhrzeiten am', perAdult: 'pro Erwachsenen', perGroup: 'insgesamt', choose: 'Wählen', noOptions: 'An diesem Tag keine Abfahrt; wählen Sie ein anderes Datum.', changeDate: 'Datum ändern', people: 'Wie viele Personen?', adults: 'Erwachsene', children: 'Kinder', infants: 'Kleinkinder', update: 'Aktualisieren', line: { adult: 'Erwachsene', child: 'Kinder', infant: 'Kleinkinder', group: 'Gruppe' }, total: 'Gesamt', reason: { 'not-offered': 'Dieses Datum oder diese Option wird nicht mehr angeboten; wählen Sie eine andere.', 'no-adults': 'Mindestens ein Erwachsener ist nötig.', 'no-range': 'Für diese Gruppengröße gibt es keinen veröffentlichten Preis; Mila macht Ihnen ein Angebot.', 'no-children': 'Diese Option nimmt keine Kinder.', 'no-infants': 'Diese Option nimmt keine Kleinkinder.' }, next: 'Weiter', adultsOnly: 'Nur mit Erwachsenen fortfahren', less: 'Eine Person weniger', more: 'Eine Person mehr' },
  it: { pickDate: 'Scegli data e orario', optionsOf: 'Orari del', perAdult: 'per adulto', perGroup: 'in totale', choose: 'Scegli', noOptions: 'Quel giorno non c’è partenza; scegli un’altra data.', changeDate: 'Cambia data', people: 'Quante persone?', adults: 'Adulti', children: 'Bambini', infants: 'Neonati', update: 'Aggiorna', line: { adult: 'Adulti', child: 'Bambini', infant: 'Neonati', group: 'Gruppo' }, total: 'Totale', reason: { 'not-offered': 'Quella data o opzione non è più offerta; scegline un’altra.', 'no-adults': 'Serve almeno un adulto.', 'no-range': 'Per quel gruppo non c’è tariffa pubblicata; Mila ti fa un preventivo.', 'no-children': 'Questa opzione non accetta bambini.', 'no-infants': 'Questa opzione non accetta neonati.' }, next: 'Continua', adultsOnly: 'Continua solo con gli adulti', less: 'Togli uno', more: 'Aggiungi uno' },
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
        <div data-horarios="" className="scroll-mt-20 space-y-3">{/* REQ-12363: FocoAlPaso baja hasta aquí */}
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
                      {horaSalida(o.startTime) && <span>{o.startTime}</span>}
                      {horaSalida(o.startTime) && o.priceText !== null && <span> · </span>}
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
  // REQ-11775: cada categoría dice su edad (Viator «Adult (18-60)») y debajo a quién no se admite (Civitatis).
  const edades = { adultos: edadAdultos(t.allowedAge, t.ages, t.childrenOffered, lang) ?? undefined, aviso: avisoEdad(t.allowedAge, lang) };
  const botones = { menos: c.less, mas: c.more };
  const v = t.quoteView; // REQ-11324
  return (
    <div data-tangol="people" className="space-y-6 text-white">
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <h2 className="font-display text-xl font-bold">{c.people}</h2>
        <p className="text-sm text-white/80">{longDayIn(t.date, lang)}{horaSalida(t.option.startTime) ? ` · ${t.option.startTime}` : ''} · {t.option.name}</p>
        <a href={t.dateStepHref} className={enlace}>{c.changeDate}</a>{/* REQ-11775 */}
      </div>
      {/* REQ-11333: el total se recalcula al cambiar las personas (el formulario se manda solo); sin botón «Actualizar». */}
      <AutoSubmitForm action={page.steps.find((s) => s.id === 'people')?.href.split('?')[0]} className="space-y-3" fallbackLabel={c.update}>
        <input type="hidden" name="paso" value="people" />
        <input type="hidden" name="fecha" value={t.date} />
        <input type="hidden" name="opcion" value={t.option.code} />
        <Contador name="adultos" label={c.adults} hint={edades.adultos} {...botones} value={t.people.adults} min={1} max={20} />
        {t.childrenOffered && <Contador name="ninos" label={c.children} {...botones} hint={t.ages ? rangoEdad(t.ages.childFrom, t.ages.childTo, lang) : undefined} value={t.people.children} min={0} max={20} />}
        {t.infantsOffered && <Contador name="bebes" label={c.infants} {...botones} hint={t.ages?.infantFrom !== undefined && t.ages.infantTo !== undefined ? rangoEdad(t.ages.infantFrom, t.ages.infantTo, lang) : undefined} /* REQ-10646 */ value={t.people.infants} min={0} max={20} />}
        {edades.aviso && <p data-edad-permitida="" className="text-sm font-semibold text-white">{edades.aviso}</p>}
      </AutoSubmitForm>
      <div className="space-y-6 peer-data-[pendiente=true]:pointer-events-none peer-data-[pendiente=true]:invisible">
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
      {t.adultsOnlyHref && <a data-solo-adultos="" href={t.adultsOnlyHref} className={boton}>{c.adultsOnly}</a>}{/* REQ-11775 */}
      </div>
      {/* REQ-12363: en celular el total y «Continuar» quedan a la vista sin bajar; va fuera del bloque de arriba para poder pegarse. */}
      {t.nextHref && (
        <div data-barra-continuar="" className="peer-data-[pendiente=true]:pointer-events-none peer-data-[pendiente=true]:invisible max-sm:sticky max-sm:bottom-0 max-sm:z-10 max-sm:-mx-4 max-sm:border-t max-sm:border-white/15 max-sm:bg-[#070D24] max-sm:px-4 max-sm:py-3">
          {v && q?.ok && <p className="mb-2 flex justify-between text-base font-bold sm:hidden"><span>{c.total}</span><span>{v.total}</span></p>}
          <a data-siguiente="" href={t.nextHref} className={boton}>{c.next}</a>
        </div>
      )}
    </div>
  );
}
