/**
 * REQ-11062 (Fase 2, ola 4; PO 4-12-2026: «Página editorial propia»): texto propio de Travel Puzzle para `/la-primera-pieza`.
 * Solo dice lo que el sitio hace hoy (CLAUDE.md: el copy solo promete lo que hay en producción):
 * un free tour se reserva sin pagar, al final le das al guía lo que consideres justo, cancelas sin costo y el tour lo opera un
 * guía local (FREETOUR, cumplimiento C2/C6: no se copia su texto ni se presenta a nadie más como operador).
 * Sin montos de propina: FREETOUR no publica cifras por región y no se inventan (regla de Mila: nunca inventa precios).
 * Sin «miles», «reales» ni «mejores» (línea de Mila).
 */
export interface EditorialBlock { title: string; body: string[] }
export interface Qa { q: string; a: string }

export const PRIMERA_PIEZA_EDITORIAL: { blocks: EditorialBlock[]; faqTitle: string; faq: Qa[] } = {
  blocks: [
    {
      title: "¿Qué es Pieza libre?",
      body: [
        "Pieza libre es como llamamos en Travel Puzzle a los free tours: recorridos a pie con un guía local que no cobran una tarifa por adelantado.",
        "Son una buena primera pieza para armar tu viaje: en pocas horas conoces la ciudad, te ubicas y sabes qué quieres ver con más calma.",
      ],
    },
    {
      title: "¿Cuánto le doy al guía?", // REQ-804: la frase de la insignia («Tú decides…») solo la pinta primeraPiezaBadge
      body: [
        "Reservar tu lugar no cuesta nada. Al terminar el recorrido le das al guía lo que consideres justo por la experiencia.",
        "La costumbre cambia de un país a otro. Si tienes dudas sobre cuánto dar, pregúntanos antes de tu viaje y te orientamos.",
      ],
    },
    {
      title: "Cómo funciona",
      body: [
        "Eliges la ciudad, el día y el horario, y reservas tu lugar con tus datos. Te llega un correo de confirmación con el punto de encuentro.",
        "El recorrido lo opera un guía local. Si cambian tus planes, cancelas sin costo.",
      ],
    },
  ],
  faqTitle: "Preguntas frecuentes",
  faq: [
    { q: "¿Cuánto cuesta reservar un free tour?", a: "Reservas sin pagar. Al final del recorrido le das al guía lo que consideres justo." },
    { q: "¿Puedo cancelar mi reserva?", a: "Sí. La cancelación de un free tour no tiene costo." },
    { q: "¿Quién da el recorrido?", a: "Un guía local de la ciudad. En cada tarjeta ves el nombre de quien opera el tour." },
    { q: "¿Tengo que pagar algo en el sitio?", a: "No para los free tours. Algunos grupos grandes pueden tener tarifa fija; en ese caso lo ves en la ficha antes de reservar." },
  ],
};
