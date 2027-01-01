/** REQ-12279: el itinerario del viajero con el diseño aprobado (23-12-2026). Sin reloj ni `Intl` del cliente (INC-001). */
import { longDayIn } from "@/cart/lib/copy";
import type { Itinerario } from "./load";
import { ordenarDias } from "./lib/view";

const T = {
  es: ["Itinerario", "Tu viaje", "Confirmada", "Por confirmar", "Cancelada", "Cómo llegar", "Punto de encuentro", "Incluye", "Qué llevar", "Tu hotel", "Mensaje de tu guía", "¿Dudas sobre tu viaje?", "Escribir a Mila", "Aún no hay actividades próximas.", "Muestra tu reserva al día. Revisa también los mensajes de tu guía.", "hasta el", "Información al", "Compartir con acompañante", "Ve días, horarios y mapas, sin folios ni hotel. Vence el", "Enviar por WhatsApp", "Adicionales que pediste"],
  en: ["Itinerary", "Your trip", "Confirmed", "Pending", "Cancelled", "Get directions", "Meeting point", "Includes", "What to bring", "Your hotel", "Message from your guide", "Questions about your trip?", "Message Mila", "No upcoming activities yet.", "Shows your booking as it stands today. Check your guide’s messages too.", "until", "Information as of", "Share with a companion", "They see days, times and maps, without booking numbers or hotel. Expires on", "Send by WhatsApp", "Add-ons you asked for"],
  pt: ["Roteiro", "Sua viagem", "Confirmada", "A confirmar", "Cancelada", "Como chegar", "Ponto de encontro", "Inclui", "O que levar", "Seu hotel", "Mensagem do seu guia", "Dúvidas sobre sua viagem?", "Falar com a Mila", "Ainda não há atividades próximas.", "Mostra sua reserva atualizada. Veja também as mensagens do seu guia.", "até", "Informações de", "Compartilhar com acompanhante", "Vê dias, horários e mapas, sem códigos nem hotel. Expira em", "Enviar por WhatsApp", "Adicionais que você pediu"],
  fr: ["Itinéraire", "Votre voyage", "Confirmée", "À confirmer", "Annulée", "Itinéraire vers le lieu", "Point de rendez-vous", "Inclus", "À emporter", "Votre hôtel", "Message de votre guide", "Des questions sur votre voyage ?", "Écrire à Mila", "Pas encore d’activités à venir.", "Affiche votre réservation à jour. Consultez aussi les messages de votre guide.", "jusqu’au", "Informations au", "Partager avec un accompagnant", "Il voit les jours, horaires et cartes, sans références ni hôtel. Expire le", "Envoyer par WhatsApp", "Suppléments demandés"],
  de: ["Reiseplan", "Deine Reise", "Bestätigt", "Noch offen", "Storniert", "Route anzeigen", "Treffpunkt", "Inklusive", "Mitbringen", "Dein Hotel", "Nachricht von deinem Guide", "Fragen zu deiner Reise?", "Mila schreiben", "Noch keine kommenden Aktivitäten.", "Zeigt deine Buchung auf dem aktuellen Stand. Lies auch die Nachrichten deines Guides.", "bis", "Stand", "Mit Begleitung teilen", "Sie sieht Tage, Zeiten und Karten, ohne Buchungsnummern und Hotel. Gültig bis", "Per WhatsApp senden", "Angefragte Extras"],
  it: ["Itinerario", "Il tuo viaggio", "Confermata", "Da confermare", "Annullata", "Come arrivare", "Punto d’incontro", "Include", "Cosa portare", "Il tuo hotel", "Messaggio della tua guida", "Domande sul viaggio?", "Scrivi a Mila", "Ancora nessuna attività in programma.", "Mostra la tua prenotazione aggiornata. Controlla anche i messaggi della guida.", "fino al", "Informazioni al", "Condividi con un accompagnatore", "Vede giorni, orari e mappe, senza codici né hotel. Scade il", "Invia su WhatsApp", "Extra richiesti"],
} as const;

const CSS = `
.it{--navy:#2B3E8C;--blue:#1E8CF5;--lime:#C8DC12;--red:#C62411;--ink:#1f2a44;--gray:#5b6475;--line:#e3e8f4;--soft:#f4f7fd;background:#e9eef8;color:var(--ink);font-size:16px;line-height:1.55}
.it-page{max-width:860px;margin:0 auto;background:#fff;min-height:100vh}
.it-hero{min-height:300px;display:flex;flex-direction:column;justify-content:space-between;gap:40px;padding:24px clamp(20px,5vw,48px) 28px;color:#fff;background:#1c2756 center/cover}
.it-brand{font-size:19px;letter-spacing:.06em;line-height:1.2}.it-brand b{font-weight:700}.it-brand small{display:block;font-size:13px;letter-spacing:0;font-style:italic}
.it h1{font-size:clamp(34px,7vw,58px);line-height:1.05;font-weight:800;font-style:italic;text-shadow:0 3px 14px rgba(0,0,0,.6)}
.it .it-brand small{color:#fff}
.it h2::first-letter{text-transform:uppercase}
.it-lime{height:5px;background:var(--lime)}
.it section{padding:32px clamp(20px,5vw,48px) 8px;border-bottom:1px solid var(--line)}
.it h2{color:var(--red);font-size:clamp(24px,4.6vw,34px);line-height:1.15;font-weight:800;font-style:italic}
.it article{display:grid;grid-template-columns:1fr 150px;gap:8px 24px;margin:18px 0 26px;padding:0 0 4px 20px;border-left:3px solid var(--blue)}
.it article.solo{grid-template-columns:1fr}
.it h3{font-size:18px;font-weight:700;color:var(--navy);line-height:1.35}
.it-pill{display:inline-block;border-radius:30px;padding:2px 14px;font-size:13px;font-weight:700;background:var(--navy);color:#fff;margin-bottom:6px}
.it-pill.pendiente{background:#fff3cd;color:#6b4e00}.it-pill.cancelada{background:#fde8e5;color:#8f1a0b}
.it .cancelada h3{text-decoration:line-through;color:var(--gray)}
.it p,.it ul{margin:6px 0}.it ul{padding-left:20px;list-style:disc}
.it small,.it-gray{color:var(--gray);font-size:14px}
.it-aviso{background:#fff8e6;border-left:4px solid var(--lime);border-radius:12px;padding:10px 14px;white-space:pre-wrap}
.it figure{margin:0;text-align:center}.it figure img{width:150px;height:188px;object-fit:cover;border-radius:50%/40%;box-shadow:0 10px 24px rgba(31,42,68,.22)}.it figcaption{font-size:12px;color:var(--gray);margin-top:6px}
.it-ghost,.it-cta{display:inline-flex;align-items:center;justify-content:center;min-height:48px;padding:0 22px;border-radius:30px;font-weight:700}
.it-ghost{border:1.5px solid var(--navy);color:var(--navy)}.it-cta{background:var(--red);color:#fff}
.it a:focus-visible{outline:3px solid var(--blue);outline-offset:2px}
.it-enlace{display:block;width:100%;max-width:520px;min-height:48px;margin:0 auto 12px;border:1px solid #7b849b;border-radius:12px;padding:0 12px;font-size:14px}
.it-help{text-align:center;padding:36px 20px;background:var(--soft)}
.it footer{text-align:center;padding:24px 20px 32px;font-size:12px;color:var(--gray);border-top:3px solid var(--lime)}
.it-dias{display:flex;flex-wrap:wrap;gap:8px;padding:20px clamp(20px,5vw,48px) 0}.it-dias .it-ghost{width:auto}
@media print{nav,.it-help,.it-ghost,.it-dias{display:none!important}.it *{-webkit-print-color-adjust:exact;print-color-adjust:exact}.it article{break-inside:avoid}.it h2{break-after:avoid}}
@media(max-width:600px){.it article{grid-template-columns:1fr}.it figure{order:-1;text-align:left}.it figure img{width:100%;height:170px;border-radius:18px}.it-ghost{width:100%}}
`;

export function ItinerarioView({ data, whatsapp, compartir }: { data: Itinerario; whatsapp: string | null; /** REQ-12288: solo para el comprador. */ compartir?: { url: string; vence: string } | null }) {
  const t = T[data.lang];
  const dias = ordenarDias(data.dias, data.al);
  const hero = data.dias.flatMap((d) => d.piezas).find((p) => p.foto && !p.credito)?.foto;
  const wa = (whatsapp ?? "").replace(/\D/g, "");
  return (
    <div className="it" lang={data.lang}>
      <style>{CSS}</style>
      <div className="it-page">
        <header className="it-hero" style={hero ? { backgroundImage: `linear-gradient(180deg,rgba(11,16,40,.7),rgba(11,16,40,.3) 45%,rgba(11,16,40,.9)),url(${JSON.stringify(hero)})` } : undefined}>
          <div className="it-brand">TRAVEL<b>PUZZLE</b><small>Armamos tu viaje</small></div>
          <div><h1>{t[1]}{data.nombre ? `, ${data.nombre}` : ""}</h1><p>{t[0]} · {t[14]}</p></div>
        </header>
        <div className="it-lime" />
        <main>
          {data.dias.length === 0 && <section><p>{t[13]}</p></section>}
          {dias.length > 3 && <nav className="it-dias">{dias.map((d) => <a key={d.fecha} className="it-ghost" href={`#d-${d.fecha}`}>{longDayIn(d.fecha, data.lang)}</a>)}</nav>}
          {dias.map((d) => (
            <section key={d.fecha} id={`d-${d.fecha}`}>
              <h2>{longDayIn(d.fecha, data.lang)}</h2>
              {d.piezas.map((p) => (
                <article key={p.ref || `${p.titulo}-${p.hora}`} className={`${p.estado}${p.foto ? "" : " solo"}`}>
                  <div>
                    <span className={`it-pill ${p.estado}`}>{t[p.estado === "confirmada" ? 2 : p.estado === "pendiente" ? 3 : 4]}</span>
                    <h3>{p.hora ? `${p.hora} · ` : ""}{p.titulo}</h3>
                    <p className="it-gray">{[p.ciudad, p.opcion, p.duracion, p.fechaFin ? `${t[15]} ${longDayIn(p.fechaFin, data.lang)}` : null, p.ref].filter(Boolean).join(" · ")}</p>
                    {p.estado !== "cancelada" && (p.avisos.map((a) => <p key={a} className="it-aviso"><b>{t[10]}: </b>{a}</p>))}
                    {p.estado !== "cancelada" && (p.hotel && <p><small>{t[9]}: </small>{p.hotel}</p>)}
                    {p.punto && <p><small>{t[6]}: </small>{p.punto}</p>}
                    {p.estado !== "cancelada" && (p.incluye.length > 0 && <><small>{t[7]}</small><ul>{p.incluye.map((x) => <li key={x}>{x}</li>)}</ul></>)}
                    {p.estado !== "cancelada" && p.extras && <p><small>{t[20]}: </small>{p.extras}</p>}
                    {p.estado !== "cancelada" && (p.queLlevar.length > 0 && <p><small>{t[8]}: </small>{p.queLlevar.join(", ")}</p>)}
                    {p.operador && <p className="it-gray">{p.operador}</p>}
                    {p.mapa && <a className="it-ghost" href={p.mapa} target="_blank" rel="noopener noreferrer">{t[5]}</a>}
                  </div>
                  {p.foto && <figure><img src={p.foto} alt={p.titulo} width={150} height={188} />{p.credito && <figcaption>{p.credito}</figcaption>}</figure>}
                </article>
              ))}
            </section>
          ))}
        </main>
        {compartir && (
          <div className="it-help">
            <p><b>{t[17]}</b></p>
            <p className="it-gray">{t[18]} {longDayIn(compartir.vence, data.lang)}.</p>
            <input readOnly value={compartir.url} aria-label={t[17]} className="it-enlace" />
            <a className="it-ghost" href={`https://wa.me/?text=${encodeURIComponent(compartir.url)}`} target="_blank" rel="noopener noreferrer">{t[19]}</a>
          </div>
        )}
        {wa && <div className="it-help"><p>{t[11]}</p><a className="it-cta" href={`https://wa.me/${wa}`} target="_blank" rel="noopener noreferrer">{t[12]}</a></div>}
        <footer><b>TRAVELPUZZLE · Armamos tu viaje</b><br />RNT 0410005dffc63 · travelpuzzle.com.mx<br />{t[16]} {longDayIn(data.al, data.lang)}</footer>
      </div>
    </div>
  );
}
