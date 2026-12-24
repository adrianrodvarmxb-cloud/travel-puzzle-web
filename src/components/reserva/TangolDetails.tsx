import { horaSalida } from '@/tangol/lib/hora'; // REQ-12392
import { pagoCopy } from '@/cart/lib/pago-copy';
import { longDayIn } from '@/cart/lib/copy'; // REQ-11748
import { GRUPO_COPY } from '@/booking/lib/grupo-copy';
import { cancellationSummary } from '@/ficha/lib/cancellation';
import { limiteSinCargo } from '@/booking/lib/cancel-policy';
import type { FichaLang } from '@/ficha/lib/model';
import type { QuoteLineKind } from '@/booking/lib/tangol-steps';
import { tangolDetailsErrorText, type TravellerKind } from '@/booking/lib/tangol-details';
import type { FlowStepBodyProps } from './FlowStepper';
import { LoginToBook } from '@/components/account/LoginToBook';
import { SessionEmailInput } from '@/components/account/SessionEmailInput';
import { ConfirmaTutor } from './ConfirmaTutor';
import { AceptaTerminos } from './AceptaTerminos';
import { PhoneField } from '@/components/forms/PhoneField';

/**
 * REQ-10962 · Ola 8, PR «tus datos»: cuerpo del paso «tus datos» de un tour de Tangol en la página del paso de reserva
 * único. Pinta lo que ya decidió `tangolDetailsModel` (`page.tangolDetails`): titular con contacto, una fila por
 * viajero (G8 = B), hotel (obligatorio solo si la opción recoge), comentarios, la leyenda de datos a Uruguay y
 * Argentina con liga al aviso (G9 = B, sin casilla), el resumen con la tarifa pública y la política de la opción.
 * Sin JS propio: formulario POST a `/api/tangol/compra`, que hoy contesta «disabled» (el cobro con retención es el
 * PR 4; `MakeBooking`, el PR 4a). Nada de aquí reserva ni cobra. Sin modelo (fecha u opción que ya no se ofrece) manda
 * de vuelta a elegir fecha.
 * REQ-11324: el resumen pinta `summary.view` (pesos finales con el 3 % de Stripe, REQ-11211 opción A; sin tipo de
 * cambio, la moneda del proveedor). El campo oculto `total` sigue en la moneda del proveedor: es lo que re-cotiza el cobro.
 */

interface Copy {
  title: string;
  holder: string;
  firstName: string;
  lastName: string;
  email: string;
  phone: string;
  travellers: string;
  kind: Record<TravellerKind, string>;
  age: string; birth: string;
  ages: (a: number, b: number) => string;
  hotel: string;
  hotelOptional: string;
  comments: string;
  summary: string;
  line: Record<QuoteLineKind, string>;
  total: string;
  operator: string;
  next: string;
  back: string;
  notOffered: string;
  pickDate: string;
}

const COPY: Record<FichaLang, Copy> = {
  es: { title: 'Tus datos', holder: 'Quien reserva', firstName: 'Nombre', lastName: 'Apellido', email: 'Correo', phone: 'Celular', travellers: 'Viajeros', kind: { adult: 'Adulto', child: 'Niño', infant: 'Bebé' }, age: 'Edad', birth: 'Fecha de nacimiento', ages: (a, b) => `${a} a ${b} años`, hotel: 'Hotel donde te recogemos', hotelOptional: 'Hotel (si aplica)', comments: 'Comentarios (opcional)', summary: 'Tu reserva', line: { adult: 'Adultos', child: 'Niños', infant: 'Bebés', group: 'Grupo' }, total: 'Total', operator: 'Opera: Tangol Tours', next: 'Continuar al pago', back: 'Cambiar personas', notOffered: 'Esa fecha u opción ya no se ofrece; elige otra.', pickDate: 'Elegir fecha' },
  en: { title: 'Your details', holder: 'Booking contact', firstName: 'First name', lastName: 'Last name', email: 'Email', phone: 'Mobile phone', travellers: 'Travellers', kind: { adult: 'Adult', child: 'Child', infant: 'Infant' }, age: 'Age', birth: 'Date of birth', ages: (a, b) => `${a} to ${b} years`, hotel: 'Hotel for pickup', hotelOptional: 'Hotel (if any)', comments: 'Comments (optional)', summary: 'Your booking', line: { adult: 'Adults', child: 'Children', infant: 'Infants', group: 'Group' }, total: 'Total', operator: 'Operated by: Tangol Tours', next: 'Continue to payment', back: 'Change people', notOffered: 'That date or option is no longer offered; choose another.', pickDate: 'Choose a date' },
  pt: { title: 'Seus dados', holder: 'Quem reserva', firstName: 'Nome', lastName: 'Sobrenome', email: 'E-mail', phone: 'Celular', travellers: 'Viajantes', kind: { adult: 'Adulto', child: 'Criança', infant: 'Bebê' }, age: 'Idade', birth: 'Data de nascimento', ages: (a, b) => `${a} a ${b} anos`, hotel: 'Hotel onde buscamos você', hotelOptional: 'Hotel (se houver)', comments: 'Comentários (opcional)', summary: 'Sua reserva', line: { adult: 'Adultos', child: 'Crianças', infant: 'Bebês', group: 'Grupo' }, total: 'Total', operator: 'Opera: Tangol Tours', next: 'Continuar para o pagamento', back: 'Mudar pessoas', notOffered: 'Essa data ou opção já não se oferece; escolha outra.', pickDate: 'Escolher data' },
  fr: { title: 'Vos coordonnées', holder: 'Personne qui réserve', firstName: 'Prénom', lastName: 'Nom', email: 'E-mail', phone: 'Téléphone portable', travellers: 'Voyageurs', kind: { adult: 'Adulte', child: 'Enfant', infant: 'Bébé' }, age: 'Âge', birth: 'Date de naissance', ages: (a, b) => `${a} à ${b} ans`, hotel: 'Hôtel de prise en charge', hotelOptional: 'Hôtel (le cas échéant)', comments: 'Commentaires (facultatif)', summary: 'Votre réservation', line: { adult: 'Adultes', child: 'Enfants', infant: 'Bébés', group: 'Groupe' }, total: 'Total', operator: 'Opéré par : Tangol Tours', next: 'Continuer vers le paiement', back: 'Modifier les personnes', notOffered: "Cette date ou option n'est plus proposée ; choisissez-en une autre.", pickDate: 'Choisir une date' },
  de: { title: 'Ihre Daten', holder: 'Buchende Person', firstName: 'Vorname', lastName: 'Nachname', email: 'E-Mail', phone: 'Handynummer', travellers: 'Reisende', kind: { adult: 'Erwachsener', child: 'Kind', infant: 'Kleinkind' }, age: 'Alter', birth: 'Geburtsdatum', ages: (a, b) => `${a} bis ${b} Jahre`, hotel: 'Hotel für die Abholung', hotelOptional: 'Hotel (falls vorhanden)', comments: 'Anmerkungen (optional)', summary: 'Ihre Buchung', line: { adult: 'Erwachsene', child: 'Kinder', infant: 'Kleinkinder', group: 'Gruppe' }, total: 'Gesamt', operator: 'Durchgeführt von: Tangol Tours', next: 'Weiter zur Zahlung', back: 'Personen ändern', notOffered: 'Dieses Datum oder diese Option wird nicht mehr angeboten; wählen Sie eine andere.', pickDate: 'Datum wählen' },
  it: { title: 'I tuoi dati', holder: 'Chi prenota', firstName: 'Nome', lastName: 'Cognome', email: 'E-mail', phone: 'Cellulare', travellers: 'Viaggiatori', kind: { adult: 'Adulto', child: 'Bambino', infant: 'Neonato' }, age: 'Età', birth: 'Data di nascita', ages: (a, b) => `${a} a ${b} anni`, hotel: 'Hotel per il prelievo', hotelOptional: 'Hotel (se presente)', comments: 'Commenti (facoltativo)', summary: 'La tua prenotazione', line: { adult: 'Adulti', child: 'Bambini', infant: 'Neonati', group: 'Gruppo' }, total: 'Totale', operator: 'Operato da: Tangol Tours', next: 'Continua al pagamento', back: 'Cambia persone', notOffered: 'Quella data o opzione non è più offerta; scegline un’altra.', pickDate: 'Scegli una data' },
};

const copy = (lang: FichaLang): Copy => COPY[lang] ?? COPY.es;
// REQ-11770 (UX-01, UX-21, UX-22): 48 px de alto, una columna y la etiqueta arriba; 16 px evita el zoom en iPhone.
const campo = 'h-12 w-full rounded-lg bg-white px-3 text-base text-[#1A1A1A]';
const etiqueta = 'block text-sm';
const rotulo = 'mb-2 block text-white/90';
const boton = 'inline-flex min-h-12 w-full items-center justify-center rounded-full bg-[#C12909] px-8 text-base font-semibold text-white hover:bg-[#a52208] sm:w-auto'; // REQ-11749
const enlace = 'text-sm text-white underline-offset-2 hover:underline';

function Texto({ name, label, type = 'text', required = true, autoComplete }: { name: string; label: string; type?: string; required?: boolean; autoComplete?: string }) {
  return (
    <label className={etiqueta}>
      <span className={rotulo}>{label}</span>
      <input name={name} type={type} required={required} maxLength={type === 'email' ? 160 : 80} autoComplete={autoComplete} className={campo} />
    </label>
  );
}

// REQ-10962
export function TangolDetailsBody({ page, lang }: FlowStepBodyProps) {
  const c = copy(lang);
  const m = page.tangolDetails;
  if (!m) {
    const fecha = page.tangol?.dateStepHref ?? page.steps.find((s) => s.id === 'date-time')?.href ?? '#';
    return (
      <div data-tangol="details" className="space-y-3 text-white">
        <p className="text-sm text-white/80">{c.notOffered}</p>
        <a href={fecha} className={boton}>{c.pickDate}</a>
      </div>
    );
  }
  const v = m.summary.view; // REQ-11324
  const politica = cancellationSummary(m.summary.cancelHours, lang) ?? m.summary.cancelText; // REQ-11725, REQ-11835
  const limite = limiteSinCargo(m.date, m.option.startTime, m.summary.cancelHours, lang); // REQ-11835
  return (
    <div data-tangol="details" className="mx-auto max-w-xl space-y-6 text-white">
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <h2 className="font-display text-xl font-bold">{c.title}</h2>
        <a href={m.backHref} className={enlace}>{c.back}</a>
      </div>

      <div data-resumen-reserva="" data-total={m.summary.total} className="rounded-2xl bg-white/10 p-4">
        <p className="font-semibold">{c.summary}</p>
        <p className="text-sm text-white/80">{longDayIn(m.date, lang)}{horaSalida(m.option.startTime) ? ` · ${m.option.startTime}` : ''} · {m.option.name}</p>
        <ul className="mt-2 space-y-1 text-sm text-white/90">
          {(v?.lines ?? m.summary.lines.map((l) => ({ kind: l.kind, count: l.count, text: `${m.summary.currency ?? ''} ${l.subtotal}`.trim() }))).map((l) => (
            <li key={l.kind} className="flex justify-between"><span>{c.line[l.kind]} × {l.count}</span><span>{l.text}</span></li>
          ))}
        </ul>
        <p className="mt-3 flex justify-between text-lg font-bold"><span>{c.total}</span><span>{v?.total ?? `${m.summary.currency ?? ''} ${m.summary.total}`.trim()}</span></p>
        {v?.note && <p className="mt-1 text-xs text-white/70">{v.note}</p>}
        {v?.final && <p className="mt-1 text-sm text-white/80">{pagoCopy(lang).enPesos /* REQ-11619 */}</p>}
        {page.tangol?.group && <p data-grupo="" className="mt-2 text-sm font-semibold text-white">{GRUPO_COPY[lang].nota(page.tangol.group)}</p> /* REQ-12334 */}
        <p className="mt-2 text-xs text-white/70">{c.operator}</p>
        {politica && <p data-cancelacion className="mt-2 text-sm text-white/80">{politica}{limite && <span data-limite-cancelacion className="block font-semibold text-white">{limite}</span>}</p>}{/* REQ-11725: la misma frase que la ficha */}
      </div>

      {m.error && <p data-error={m.error} role="alert" className="rounded-xl bg-white/20 p-3 text-sm">{tangolDetailsErrorText(m.error, lang)}{m.error === 'age' && m.ageNotice ? ` ${m.ageNotice}` : ''}</p>}

      {/* REQ-11075: sin sesión, «Entra para reservar» en lugar del formulario. */}
      <LoginToBook lang={lang}>
      <form method="post" action={m.action} className="space-y-8">
        <input type="hidden" name="slug" value={m.slug} />
        <input type="hidden" name="fecha" value={m.date} />
        <input type="hidden" name="opcion" value={m.option.code} />
        <input type="hidden" name="adultos" value={String(m.people.adults)} />
        <input type="hidden" name="ninos" value={String(m.people.children)} />
        <input type="hidden" name="bebes" value={String(m.people.infants)} />
        <input type="hidden" name="idioma" value={m.language} />
        {/* REQ-10964: el total que vio el cliente; la ruta re-cotiza en vivo y, si cambió, avisa antes de cobrar (G10 = A). */}
        <input type="hidden" name="total" value={String(m.summary.total)} />

        <fieldset className="rounded-2xl bg-white/10 p-5">
          <legend className="px-1 font-semibold">{c.holder}</legend>
          <div className="grid gap-5">
            <Texto name="nombre" label={c.firstName} autoComplete="given-name" />
            <Texto name="apellido" label={c.lastName} autoComplete="family-name" />
            {/* REQ-11075: con sesión, el correo verificado (no editable). */}
            <label className={etiqueta}>
              <span className={rotulo}>{c.email}</span>
              <SessionEmailInput name="correo" className={campo} />
            </label>
            {/* Selector de lada (PO, 16-12-2026): el campo oculto «telefono» lleva el número en E.164. */}
            <PhoneField name="telefono" lang={lang} required label={c.phone} labelClassName={rotulo} fieldClassName={campo} className={etiqueta} />
          </div>
        </fieldset>

        <div className="space-y-5">
          <h3 className="font-semibold">{c.travellers}</h3>
          {m.travellers.map((t) => (
            <fieldset key={t.index} data-viajero={t.kind} className="rounded-2xl bg-white/10 p-5">
              <legend className="px-1 font-semibold">{t.index + 1}. {c.kind[t.kind]}</legend>
              <input type="hidden" name={`viajero_${t.index}_tipo`} value={t.kind} />
              <div className="grid gap-5">
              <Texto name={`viajero_${t.index}_nombre`} label={c.firstName} />
              <Texto name={`viajero_${t.index}_apellido`} label={c.lastName} />
              {/* REQ-11769: la fecha real que se le manda a Tangol. REQ-11775: la edad se dice y se valida aquí mismo (UX-26, UX-52). */}
              <label className={etiqueta}>
                <span className={rotulo}>{c.birth}{m.ageNotice && <span data-edad-permitida="" className="mt-1 block text-white/80">{m.ageNotice}</span>}</span>
                <input name={`viajero_${t.index}_nacimiento`} type="date" required min={m.birthRange.min ?? '1900-01-01'} max={m.birthRange.max} autoComplete="off" className={campo} />
              </label>
              {t.kind === 'child' && (
                <label className={etiqueta}>
                  <span className={rotulo}>{c.age}{t.ages ? ` (${c.ages(t.ages.childFrom, t.ages.childTo)})` : ''}</span>
                  <input name={`viajero_${t.index}_edad`} type="number" inputMode="numeric" required min={t.ages?.childFrom ?? 0} max={t.ages?.childTo ?? 17} className={campo} />
                </label>
              )}
              </div>
            </fieldset>
          ))}
        </div>

        <div className="grid gap-5">
          <label className={etiqueta}>
            <span className={rotulo}>{m.hotelRequired ? c.hotel : c.hotelOptional}</span>
            <input name="hotel" type="text" required={m.hotelRequired} maxLength={160} className={campo} />
          </label>
          <label className={etiqueta}>
            <span className={rotulo}>{c.comments}</span>
            <textarea name="comentarios" maxLength={500} rows={3} className={`${campo} h-auto py-3`} />
          </label>
        </div>

        <p data-aviso-datos="" className="text-sm text-white/80">
          {m.legend.text} <a href={m.legend.privacyHref} className={enlace}>{m.legend.privacyLabel}</a>
        </p>

        {m.guardian.required && <ConfirmaTutor text={m.guardian.text} />}{/* REQ-11410 */}
        <AceptaTerminos lang={lang} />{/* REQ-11363 */}
        <button type="submit" className={`${boton} w-full`}>{c.next}</button>
      </form>
      </LoginToBook>
    </div>
  );
}
