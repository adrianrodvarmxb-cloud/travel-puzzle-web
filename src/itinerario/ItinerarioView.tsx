/** REQ-12279 · REQ-12530: el itinerario con el diseño premium aprobado (23-12-2026). Sin reloj ni `Intl` del cliente (INC-001). */
import { longDayIn } from "@/cart/lib/copy";
import type { Itinerario } from "./load";
import { Herramientas } from "./Herramientas";
import { X } from "./lib/textos";
import { mapaDelDia } from "./lib/dia";
import { faltan, fotoDeCiudad, numero, tramos } from "./lib/tramos";
import { ordenarDias, type PiezaVista } from "./lib/view";

const T = {
  es: ["Itinerario", "Tu viaje", "Confirmada", "Por confirmar", "Cancelada", "Cómo llegar", "Punto de encuentro", "Incluye", "Qué llevar", "Tu hotel", "Mensaje de tu guía", "¿Dudas sobre tu viaje?", "Escribir a Mila", "Aún no hay actividades próximas.", "Muestra tu reserva al día. Revisa también los mensajes de tu guía.", "hasta el", "Información al", "Compartir con acompañante", "Ve días, horarios y mapas, sin folios ni hotel. Vence el", "Enviar por WhatsApp", "Adicionales que pediste"],
  en: ["Itinerary", "Your trip", "Confirmed", "Pending", "Cancelled", "Get directions", "Meeting point", "Includes", "What to bring", "Your hotel", "Message from your guide", "Questions about your trip?", "Message Mila", "No upcoming activities yet.", "Shows your booking as it stands today. Check your guide’s messages too.", "until", "Information as of", "Share with a companion", "They see days, times and maps, without booking numbers or hotel. Expires on", "Send by WhatsApp", "Add-ons you asked for"],
  pt: ["Roteiro", "Sua viagem", "Confirmada", "A confirmar", "Cancelada", "Como chegar", "Ponto de encontro", "Inclui", "O que levar", "Seu hotel", "Mensagem do seu guia", "Dúvidas sobre sua viagem?", "Falar com a Mila", "Ainda não há atividades próximas.", "Mostra sua reserva atualizada. Veja também as mensagens do seu guia.", "até", "Informações de", "Compartilhar com acompanhante", "Vê dias, horários e mapas, sem códigos nem hotel. Expira em", "Enviar por WhatsApp", "Adicionais que você pediu"],
  fr: ["Itinéraire", "Votre voyage", "Confirmée", "À confirmer", "Annulée", "Itinéraire vers le lieu", "Point de rendez-vous", "Inclus", "À emporter", "Votre hôtel", "Message de votre guide", "Des questions sur votre voyage ?", "Écrire à Mila", "Pas encore d’activités à venir.", "Affiche votre réservation à jour. Consultez aussi les messages de votre guide.", "jusqu’au", "Informations au", "Partager avec un accompagnant", "Il voit les jours, horaires et cartes, sans références ni hôtel. Expire le", "Envoyer par WhatsApp", "Suppléments demandés"],
  de: ["Reiseplan", "Deine Reise", "Bestätigt", "Noch offen", "Storniert", "Route anzeigen", "Treffpunkt", "Inklusive", "Mitbringen", "Dein Hotel", "Nachricht von deinem Guide", "Fragen zu deiner Reise?", "Mila schreiben", "Noch keine kommenden Aktivitäten.", "Zeigt deine Buchung auf dem aktuellen Stand. Lies auch die Nachrichten deines Guides.", "bis", "Stand", "Mit Begleitung teilen", "Sie sieht Tage, Zeiten und Karten, ohne Buchungsnummern und Hotel. Gültig bis", "Per WhatsApp senden", "Angefragte Extras"],
  it: ["Itinerario", "Il tuo viaggio", "Confermata", "Da confermare", "Annullata", "Come arrivare", "Punto d’incontro", "Include", "Cosa portare", "Il tuo hotel", "Messaggio della tua guida", "Domande sul viaggio?", "Scrivi a Mila", "Ancora nessuna attività in programma.", "Mostra la tua prenotazione aggiornata. Controlla anche i messaggi della guida.", "fino al", "Informazioni al", "Condividi con un accompagnatore", "Vede giorni, orari e mappe, senza codici né hotel. Scade il", "Invia su WhatsApp", "Extra richiesti"],
} as const;

export const CSS = `
@font-face{font-family:'Sansita';font-style:italic;font-weight:800;font-display:swap;src:url(/fonts/itinerario/sansita-800.woff2) format('woff2')}
@font-face{font-family:'Figtree';font-weight:400;font-display:swap;src:url(/fonts/itinerario/figtree-400.woff2) format('woff2')}
@font-face{font-family:'Figtree';font-weight:600 700;font-display:swap;src:url(/fonts/itinerario/figtree-600.woff2) format('woff2')}
.it{--navy:#2B3E8C;--blue:#1E8CF5;--lime:#C8DC12;--red:#C62411;--ink:#1f2a44;--gray:#5b6475;--line:#e3e8f4;--soft:#f4f7fd;background:#e9eef8;color:var(--ink);font-family:Figtree,system-ui,sans-serif;font-size:16px;line-height:1.55}
.it-page{max-width:860px;margin:0 auto;background:#fff;min-height:100vh}
.it-hero{min-height:420px;display:flex;flex-direction:column;justify-content:space-between;gap:40px;padding:24px clamp(20px,5vw,48px) 48px;color:#fff;background:#1c2756 center/cover}
.it-brand{display:flex;align-items:center;gap:10px;font-size:19px;letter-spacing:.06em;line-height:1.15}.it-brand img{width:52px;height:auto}.it-brand b{font-weight:700}.it .it-brand small{display:block;color:#fff;font-size:13px;letter-spacing:0;font-style:italic}
.it h1,.it h2,.it .it-sub{font-family:Sansita,Figtree,serif;font-style:italic;font-weight:800}
.it h1{font-size:clamp(36px,7.4vw,62px);line-height:1.04;text-shadow:0 3px 14px rgba(0,0,0,.6);text-wrap:balance}
.it .it-sub{font-size:clamp(22px,4vw,32px);text-shadow:0 2px 10px rgba(0,0,0,.6)}
.it-meta{display:flex;flex-wrap:wrap;gap:8px;margin-top:14px}.it-meta span{border:1px solid rgba(255,255,255,.6);background:rgba(0,0,0,.35);border-radius:30px;padding:4px 14px;font-size:14px}
.it-hoja{position:relative;margin-top:-22px;background:#fff;border-radius:24px 24px 0 0;border-top:5px solid var(--lime);overflow:hidden}
.it-ciudades{display:flex;gap:8px;overflow-x:auto;padding:14px clamp(20px,5vw,48px);border-bottom:1px solid var(--line)}
.it-ciudades a{flex:1 0 auto;min-height:52px;color:var(--navy);border:1px solid var(--line);border-radius:14px;padding:6px 16px;line-height:1.25}.it-ciudades span{display:block;font-size:13px;color:var(--gray)}
.it section{padding:36px clamp(20px,5vw,48px) 12px;border-bottom:1px solid var(--line)}
.it-tag{display:inline-block;background:var(--navy);color:#fff;border-radius:30px;padding:3px 18px;font-size:14px;font-weight:600}
.it h2{color:var(--red);font-size:clamp(32px,5.6vw,44px);line-height:1.1;margin-top:8px}.it h2::first-letter{text-transform:uppercase}
.it-fechas{color:var(--navy);font-weight:600}
.it-hotel{display:flex;flex-wrap:wrap;gap:12px;justify-content:space-between;align-items:center;margin:16px 0 24px;padding:16px 18px;background:var(--soft);border-radius:16px;border-left:4px solid var(--lime)}.it-hotel strong{display:block;color:var(--navy)}
.it-cols{display:grid;grid-template-columns:minmax(0,1fr) 170px;gap:28px;margin-top:20px}.it-cols.una{grid-template-columns:minmax(0,1fr)}
.it-dia{position:relative;padding:0 0 22px 24px;border-left:2px solid var(--line)}
.it-dia:before{content:"";position:absolute;left:-7px;top:6px;width:12px;height:12px;border-radius:50%;background:var(--blue);box-shadow:0 0 0 4px #fff}
.it h3{display:flex;align-items:center;gap:12px;font-size:17px;font-weight:700;color:var(--navy);margin-bottom:10px}.it h3 b{flex:0 0 54px;height:54px;display:flex;flex-direction:column;align-items:center;justify-content:center;border-radius:14px;background:var(--navy);color:#fff;font-size:22px;line-height:1}.it h3 b small{color:#fff;font-size:11px;font-weight:600}.it h3 span::first-letter{text-transform:uppercase}
.it article{margin:12px 0 18px;padding:16px;border:1px solid var(--line);border-radius:18px;box-shadow:0 6px 18px rgba(31,42,68,.07)}
.it h4{font-size:18px;font-weight:700;color:var(--ink);line-height:1.35}
.it-pill{display:inline-block;border-radius:30px;padding:2px 14px;font-size:13px;font-weight:700;background:var(--navy);color:#fff;margin-bottom:6px}
.it-pill.pendiente{background:#fff3cd;color:#6b4e00}.it-pill.cancelada{background:#fde8e5;color:#8f1a0b}
.it .cancelada h4{text-decoration:line-through;color:var(--gray)}
.it p,.it ul{margin:6px 0}.it ul{padding-left:20px;list-style:disc}
.it small,.it-gray{color:var(--gray);font-size:14px}
.it summary{min-height:44px;display:flex;align-items:center;cursor:pointer;color:var(--navy);font-weight:600;font-size:14px}
.it-aviso{background:#fff8e6;border-left:4px solid var(--lime);border-radius:12px;padding:10px 14px;white-space:pre-wrap}
.it-acciones,.it-herramientas{display:flex;flex-wrap:wrap;gap:8px;margin-top:10px;align-items:center}
.it-herramientas{justify-content:center;padding:28px 20px 0}.it-herramientas p{flex-basis:100%;text-align:center}
.it figure{margin:0 0 18px;text-align:center}.it figure img{display:block;margin:0 auto 6px;width:150px;height:188px;object-fit:cover;border-radius:50%/40%;box-shadow:0 10px 24px rgba(31,42,68,.22)}.it figcaption{font-size:13px;color:var(--gray)}
.it-ghost,.it-cta{display:inline-flex;align-items:center;justify-content:center;min-height:48px;padding:0 22px;border-radius:30px;font-weight:600;font:inherit;font-weight:600;cursor:pointer}
.it-ghost{border:1.5px solid var(--navy);color:var(--navy);background:#fff}.it-cta{background:var(--red);color:#fff}
.it a:focus-visible,.it button:focus-visible,.it summary:focus-visible{outline:3px solid var(--blue);outline-offset:2px}
.it-enlace{display:block;width:100%;max-width:520px;min-height:48px;margin:0 auto 12px;border:1px solid #7b849b;border-radius:12px;padding:0 12px;font-size:14px}
.it-help{text-align:center;padding:36px 20px;background:var(--soft)}
.it-qr{display:none;text-align:center;padding:24px 20px}.it-qr svg{width:150px;height:150px;margin:8px auto 0}
@media(min-width:900px){.it-qr{display:block}}
.it footer{text-align:center;padding:24px 20px 32px;font-size:12px;color:var(--gray);border-top:3px solid var(--lime)}.it footer b{color:var(--navy)}
@media(max-width:600px){.it-cols{grid-template-columns:minmax(0,1fr)}.it-cols aside{order:-1;display:flex;gap:12px;overflow-x:auto}.it figure{flex:0 0 120px;margin:0}.it figure img{width:120px;height:150px;box-shadow:none}.it-ghost{width:100%}}
@media print{.it{background:#fff}.it *{-webkit-print-color-adjust:exact;print-color-adjust:exact}.it-ciudades,.it-help,.it-acciones,.it-herramientas,.it-qr,.it-ghost{display:none!important}.it article{break-inside:avoid}.it h2,.it h3{break-after:avoid}.it details>*{display:block!important}}
`;

const ESTADO = { confirmada: 2, pendiente: 3, cancelada: 4 } as const;

// REQ-12530: una actividad con sus acciones (una sola responsabilidad).
function Actividad({ p, data, wa }: { p: PiezaVista; data: Itinerario; wa: string }) {
  const t = T[data.lang], x = X[data.lang];
  const viva = p.estado !== "cancelada";
  return (
    <article className={p.estado}>
      <span className={`it-pill ${p.estado}`}>{t[ESTADO[p.estado]]}</span>
      <h4>{p.hora ? `${p.hora} · ` : ""}{p.titulo}</h4>
      <p className="it-gray">{[p.opcion, p.duracion, p.fechaFin ? `${t[15]} ${longDayIn(p.fechaFin, data.lang)}` : null, p.ref].filter(Boolean).join(" · ")}</p>
      {p.cambio && <p className="it-aviso" role="status"><b>{x.cambio(longDayIn(p.cambio, data.lang))}</b></p>}
      {viva && p.avisos.map((a) => <p key={a} className="it-aviso"><b>{t[10]}: </b>{a}</p>)}
      {p.punto && <p><small>{t[6]}: </small>{p.punto}</p>}
      {viva && p.extras && <p><small>{t[20]}: </small>{p.extras}</p>}
      {viva && p.queLlevar.length > 0 && <p><small>{t[8]}: </small>{p.queLlevar.join(", ")}</p>}
      {viva && p.incluye.length > 0 && <details><summary>{t[7]}</summary><ul>{p.incluye.map((i) => <li key={i}>{i}</li>)}</ul></details>}
      {p.operador && <p className="it-gray">{p.operador}</p>}
      {viva && (
        <div className="it-acciones">
          {p.mapa && <a className="it-ghost" href={p.mapa} target="_blank" rel="noopener noreferrer">{t[5]}</a>}
          {/* REQ-12511: el viajero le escribe a Mila con su folio; nunca se muestra el teléfono del guía. */}
          {wa && p.ref && <a className="it-ghost" href={`https://wa.me/${wa}?text=${encodeURIComponent(x.guiaMsg(p.ref))}`} target="_blank" rel="noopener noreferrer">{x.guia}</a>}
          {p.voucher && <a className="it-ghost" href={p.voucher} target="_blank" rel="noopener noreferrer">{x.comprobante}</a>}
          {p.calendario && <details><summary>{x.calendario}</summary><a className="it-ghost" href={p.calendario.google} target="_blank" rel="noopener noreferrer">Google</a> <a className="it-ghost" href={p.calendario.outlook} target="_blank" rel="noopener noreferrer">Outlook</a></details>}
        </div>
      )}
    </article>
  );
}

export function ItinerarioView({ data, whatsapp, compartir, herramientas, qr, children }: { /** REQ-12504: bloques extra del comprador. */ children?: React.ReactNode; data: Itinerario; whatsapp: string | null; /** REQ-12288: solo para el comprador. */ compartir?: { url: string; vence: string } | null; /** REQ-12530: PDF, instalar y copia sin internet (solo el comprador). */ herramientas?: boolean; /** REQ-12530: SVG del enlace, para abrirlo en el celular. */ qr?: string | null }) {
  const t = T[data.lang], x = X[data.lang];
  const fechas = data.dias.map((d) => d.fecha).sort();
  const grupos = tramos(ordenarDias(data.dias, data.al), fechas[0] ?? data.al);
  const ciudades = [...new Set(grupos.flatMap((g) => g.ciudad ?? []))];
  const portada = fotoDeCiudad(grupos[0]?.ciudad ?? null) ?? data.dias.flatMap((d) => d.piezas).find((p) => p.foto && !p.credito)?.foto;
  const quedan = faltan(data.dias, data.al);
  const wa = (whatsapp ?? "").replace(/\D/g, "");
  const rango = (a: string, b: string) => (a === b ? longDayIn(a, data.lang) : `${longDayIn(a, data.lang)} ${x.al} ${longDayIn(b, data.lang)}`);
  const numeros = (g: { desde: number; hasta: number }) => `${x.dia} ${g.desde}${g.hasta > g.desde ? ` ${x.al} ${g.hasta}` : ""}`;
  return (
    <div className="it" lang={data.lang}>
      <style>{CSS}</style>
      <div className="it-page">
        <header className="it-hero" style={portada ? { backgroundImage: `linear-gradient(180deg,rgba(11,16,40,.72),rgba(11,16,40,.25) 40%,rgba(11,16,40,.9)),url(${JSON.stringify(portada)})` } : undefined}>
          <div className="it-brand"><img src="/brand/icono-tp-320.webp" alt="" width={52} height={52} /><span>TRAVEL<b>PUZZLE</b><small>Armamos tu viaje</small></span></div>
          <div>
            <h1>{t[1]}{data.nombre ? `, ${data.nombre}` : ""}</h1>
            {ciudades.length > 0 && <p className="it-sub">{ciudades.join(" · ")}</p>}
            <div className="it-meta"><span>{t[0]}</span>{quedan && <span>{x.faltan(quedan)}</span>}{fechas.length > 1 && <span>{numero(fechas.at(-1)!, fechas[0])} {x.dias}</span>}</div>
            <p>{t[14]}</p>
          </div>
        </header>
        <div className="it-hoja">
        {grupos.length > 1 && <nav className="it-ciudades" aria-label={x.ciudades}>{grupos.map((g, i) => <a key={i} href={`#c${i}`}><b>{g.ciudad ?? longDayIn(g.dias[0].fecha, data.lang)}</b><span>{numeros(g)}</span></a>)}</nav>}
        <main>
          {data.dias.length === 0 && <section><p>{t[13]}</p></section>}
          {grupos.map((g, i) => {
            const piezas = g.dias.flatMap((d) => d.piezas);
            const hotel = piezas.find((p) => p.hotel && p.estado !== "cancelada")?.hotel;
            const fotos = [...new Map(piezas.flatMap((p) => (p.foto ? [[p.foto, p] as const] : []))).values()];
            return (
              <section key={i} id={`c${i}`}>
                <span className="it-tag">{numeros(g)}</span>
                <h2>{g.ciudad ?? longDayIn(g.dias[0].fecha, data.lang)}</h2>
                <p className="it-fechas">{rango(g.dias[0].fecha, g.dias.at(-1)!.fecha)}</p>
                {hotel && (
                  <div className="it-hotel">
                    <p><small>{t[9]}</small><strong>{hotel}</strong></p>
                    <a className="it-ghost" href={`https://www.google.com/maps/search/?api=1&query=${encodeURIComponent([hotel, g.ciudad].filter(Boolean).join(", "))}`} target="_blank" rel="noopener noreferrer">{t[5]}</a>
                  </div>
                )}
                <div className={`it-cols${fotos.length ? "" : " una"}`}>
                  <div>
                    {g.dias.map((d) => { const mapa = mapaDelDia(d.piezas); return (
                      <div key={d.fecha} className="it-dia">
                        <h3><b>{Number(d.fecha.slice(8, 10))}<small>{x.dia} {numero(d.fecha, fechas[0])}</small></b><span>{longDayIn(d.fecha, data.lang)}</span></h3>
                        {mapa && <a className="it-ghost" href={mapa} target="_blank" rel="noopener noreferrer">{x.mapaDia}</a>}
                        {d.piezas.map((p, n) => <Actividad key={p.ref || n} p={p} data={data} wa={wa} />)}
                      </div>
                    ); })}
                  </div>
                  {fotos.length > 0 && <aside>{fotos.map((p) => <figure key={p.foto}><img src={p.foto!} alt={p.titulo} width={150} height={188} /><figcaption>{p.titulo}{p.credito ? ` · ${p.credito}` : ""}</figcaption></figure>)}</aside>}
                </div>
              </section>
            );
          })}
        </main>
        </div>
        {herramientas && <Herramientas pdf={x.pdf} instalar={x.instalar} ios={x.ios} sinRed={x.sinRed} />}
        {qr && <div className="it-qr"><p className="it-gray">{x.qr}</p><div role="img" aria-label={x.qr} dangerouslySetInnerHTML={{ __html: qr }} /></div>}
        {children}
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
