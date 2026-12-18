/**
 * REQ-11508: experiencia propia por pilar (E-E-A-T). Cada texto sale de la respuesta de Adrián Rodvar en la entrevista
 * del 17-12-2026 (tarjetas «¿qué error de viajeros mexicanos ven más seguido?»), clasificada como publicable y sin
 * cifras. Respaldo: /mnt/project-files/seo-2026-12-17/eeat-respuestas.md (Proyecto de Claude).
 */
export interface ConsejoPilar {
  texto: string;
  autor: "adrian";
  fuente: string;
  /** Fuente oficial que respalda el dato del consejo, si lo hay. */
  enlace?: { label: string; href: string };
}

const FUENTE = "Entrevista con Adrián Rodvar, 17-12-2026";

export const EEAT_PILARES: Record<string, ConsejoPilar> = {
  europa: { autor: "adrian", fuente: FUENTE, texto: "El error que más vemos en viajeros mexicanos es no reservar las entradas antes de volar. Los museos y monumentos más visitados venden por horario y en temporada alta se agotan, así que conviene apartar desde México lo que no te quieres perder." },
  china: { autor: "adrian", fuente: FUENTE, texto: "Los errores que más vemos son llegar sin una forma de pagar y sin las apps listas. En China la mayoría de los pagos se hacen con Alipay o WeChat Pay, y Google y WhatsApp no funcionan sin VPN: deja todo instalado y probado antes de volar." },
  peru: { autor: "adrian", fuente: FUENTE, enlace: { label: "Venta oficial de boletos (Ministerio de Cultura del Perú)", href: "https://www.gob.pe/es/70649-comprar-entradas-para-visitar-machupicchu-en-tuboleto-cultura-pe" }, texto: "El error que más vemos es comprar tarde la entrada a Machu Picchu. El cupo es diario y por circuito, y en temporada alta se agota: compra la entrada y el tren en cuanto tengas fechas, y arma el resto del viaje alrededor." },
  colombia: { autor: "adrian", fuente: FUENTE, texto: "El error que más vemos es subestimar los traslados entre ciudades. Por carretera los trayectos toman mucho más de lo que parece en el mapa; para unir Bogotá, Medellín y Cartagena casi siempre conviene volar." },
  mexico: { autor: "adrian", fuente: FUENTE, texto: "El error que más vemos es querer cruzar la ciudad en un solo día. Agrupa tus visitas por zona, como el Centro Histórico, Coyoacán o Chapultepec, y deja Teotihuacán para un día aparte." },
  argentina: { autor: "adrian", fuente: FUENTE, texto: "El error que más vemos es viajar en la temporada equivocada. Las estaciones van al revés que en México y cada región tiene su mejor época: la Patagonia se disfruta en el verano austral, cuando aquí es invierno. Revisa la temporada antes de elegir fechas." },
  chile: { autor: "adrian", fuente: FUENTE, texto: "El error que más vemos es viajar en la temporada equivocada. Las estaciones van al revés que en México: Torres del Paine y la Patagonia se recorren mejor en el verano austral, y en el desierto de Atacama las noches son frías todo el año." },
  brasil: { autor: "adrian", fuente: FUENTE, texto: "El error que más vemos es subestimar las distancias. Brasil es enorme y entre Río de Janeiro, São Paulo, Iguazú y el nordeste casi siempre conviene volar; elige pocas regiones y dales tiempo." },
  ecuador: { autor: "adrian", fuente: FUENTE, texto: "El error que más vemos es dejar Galápagos sin planear. Es un parque nacional con reglas de ingreso propias y lugares limitados en barcos y tours: resérvalo primero y arma el resto del viaje a Ecuador alrededor." },
  "caribe-mexicano": { autor: "adrian", fuente: FUENTE, texto: "El error que más vemos es elegir fechas sin revisar el sargazo. Su llegada cambia de un año a otro y de una playa a otra: consulta el semáforo de sargazo antes de reservar y ten un plan con cenotes, islas y zonas arqueológicas." },
};
