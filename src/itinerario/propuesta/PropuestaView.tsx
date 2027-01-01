/** REQ-12510: la propuesta, con el mismo diseño del itinerario. Componente de servidor. */
import type { DetalleLang } from "@/acompanamiento/lib/detalle";
import { longDayIn } from "@/cart/lib/copy";
import { CSS } from "@/itinerario/ItinerarioView";
import { fotoDeCiudad } from "@/itinerario/lib/tramos";
import type { Propuesta } from "./lib/propuesta";
import { P } from "./lib/textos";

const pesos = (centavos: number) => `${new Intl.NumberFormat("es-MX", { style: "currency", currency: "MXN" }).format(centavos / 100)} MXN`;

export function PropuestaView({ p, lang, whatsapp }: { p: Propuesta; lang: DetalleLang; whatsapp: string | null }) {
  const x = P[lang];
  const portada = fotoDeCiudad(p.ciudad) ?? (p.credito ? null : p.foto);
  const wa = (whatsapp ?? "").replace(/\D/g, "");
  const fechas = p.fechaFin && p.fechaFin !== p.fecha ? `${longDayIn(p.fecha, lang)} – ${longDayIn(p.fechaFin, lang)}` : longDayIn(p.fecha, lang);
  return (
    <div className="it" lang={lang}>
      <style>{CSS}</style>
      <div className="it-page">
        <header className="it-hero" style={portada ? { backgroundImage: `linear-gradient(180deg,rgba(11,16,40,.72),rgba(11,16,40,.25) 40%,rgba(11,16,40,.9)),url(${JSON.stringify(portada)})` } : undefined}>
          <div className="it-brand"><img src="/brand/icono-tp-320.webp" alt="" width={52} height={52} /><span>TRAVEL<b>PUZZLE</b><small>Armamos tu viaje</small></span></div>
          <div>
            <p>{x.propuesta}{p.nombre ? `, ${p.nombre}` : ""}</p>
            <h1>{p.titulo}</h1>
            <div className="it-meta"><span>{fechas}</span><span>{x.viajeros(p.viajeros)}</span></div>
          </div>
        </header>
        <div className="it-hoja">
          <main>
            <section>
              <div className="it-hotel">
                <p><small>{x.estado[p.estado]}</small><strong>{p.centavos === null ? p.ref : `${x.concepto[p.concepto ?? "total"] ?? x.concepto.total}: ${pesos(p.centavos)}`}</strong></p>
                {p.pagoUrl && <a className="it-cta" href={p.pagoUrl} rel="noopener noreferrer">{x.pagar}</a>}
              </div>
              {p.dias.map((d) => (
                <article key={d.day}>
                  <h3><b>{d.day}</b><span>{d.title ?? `${x.dia} ${d.day}`}</span></h3>
                  <p style={{ whiteSpace: "pre-line" }}>{d.text}</p>
                </article>
              ))}
              {p.incluye.length > 0 && <><h4>{x.incluye}</h4><ul>{p.incluye.map((i) => <li key={i}>{i}</li>)}</ul></>}
              {p.credito && <p className="it-gray">{p.credito}</p>}
              {p.operador && <p className="it-gray">{p.operador}</p>}
            </section>
          </main>
        </div>
        {wa && <div className="it-help"><p>{x.dudas}</p><a className="it-ghost" href={`https://wa.me/${wa}?text=${encodeURIComponent(x.mensaje(p.ref))}`} target="_blank" rel="noopener noreferrer">{x.mila}</a></div>}
        <footer><b>TRAVELPUZZLE · Armamos tu viaje</b><br />RNT 0410005dffc63 · travelpuzzle.com.mx</footer>
      </div>
    </div>
  );
}
