import { describe, it, expect } from "vitest";
import { TERMINOS, TERMINOS_TOURS_OFRECIDOS_ANTERIOR } from "./terminos";

// Textos del dictamen del abogado (19-11-2026), copiados tal cual (§F y §G).
const F = "Ninguna disposición de estos Términos y Condiciones limita, restringe o renuncia los derechos irrenunciables reconocidos a favor de los consumidores por la Ley Federal de Protección al Consumidor.";
const G = "El usuario deberá presentarse en el punto de encuentro y con la anticipación exacta indicada en su confirmación de reserva, portando identificación oficial vigente y su comprobante. En caso de inasistencia, retraso superior a la tolerancia expresamente señalada en la ficha del servicio, falta de documentación migratoria o sanitaria requerida, o abandono voluntario de la actividad una vez iniciada, se considerará como no-show (no presentación) y aplicará el cargo por cancelación del 100 % del importe pagado, sin derecho a reembolso ni reprogramación, siempre que dicha penalidad haya sido informada en la ficha del servicio previo a la compra.";

describe("/terminos · dictamen del abogado", () => {
  it("REQ-10795: la terminación solo procede por incumplimiento, fraude, uso ilícito o falta de pago", () => {
    expect(TERMINOS).toContain("únicamente por incumplimiento de estos Términos y Condiciones, fraude, uso ilícito del sitio o falta de pago");
    expect(TERMINOS).not.toContain("por cualquier causa o motivo");
  });

  it("REQ-10795: el plazo de un año va sin perjuicio de las acciones irrenunciables de la LFPC", () => {
    expect(TERMINOS).toMatch(/sin perjuicio de las acciones irrenunciables de la Ley Federal de Protección al Consumidor, ninguna queja[^\n]*un \(1\) año/);
  });

  it("REQ-10795: la cláusula de salvaguarda §F es la última sección, literal", () => {
    const fin = TERMINOS.slice(TERMINOS.lastIndexOf("## "));
    expect(fin.startsWith("## Salvaguarda de los derechos del consumidor")).toBe(true);
    expect(fin).toContain(F);
  });

  it("REQ-10796: la cláusula de no-show §G está literal en su propia sección", () => {
    expect(TERMINOS).toContain(`## Inasistencia (no-show) y puntualidad\n${G}`);
  });
});

// Texto §C del dictamen (19-11-2026, puntos 5 y 6), «LISTO PARA PUBLICAR». Único ajuste: el RNT va con el
// folio vigente 0410005dffc63 (REQ-10980, PO 1-12-2026) en lugar del anterior 04100050179.
const C_NATURALEZA = "Naturaleza de intermediación: Travel Puzzle (agencia de viajes con Registro Nacional de Turismo RNT 0410005dffc63) actúa exclusivamente como intermediario comercial entre el usuario y los prestadores finales de servicios turísticos (operadores locales, agencias receptivas, navieras o transportistas), salvo en aquellos paquetes o circuitos propios expresamente señalados como operados por Travel Puzzle.";
const C_IDENTIFICACION = "Identificación del prestador y condiciones particulares: La razón social o nombre comercial del operador responsable de ejecutar el servicio en destino se indicará en el comprobante de confirmación de reserva.";
const C_D = "(d) Servicios de terceros contratados mediante enlaces de afiliado (traslados, trenes y plataformas externas): En ciertas secciones Travel Puzzle facilita enlaces o herramientas de referencia hacia terceros independientes (como Kiwitaxi o Travelpayouts). Cuando el usuario selecciona estas opciones, perfecciona la contratación, el pago y la ejecución del servicio directamente con dicho tercero y bajo los términos, tarifas y políticas de reembolso de ese proveedor. Travel Puzzle no recauda el pago ni es parte en dicha relación contractual, limitándose a brindar apoyo informativo de canalización en caso de incidencia.";
const C_CANCELACION = "Cancelación o imposibilidad de prestación por parte del operador: En los servicios cobrados directamente por Travel Puzzle (incisos b y c), si el prestador final cancela o rechaza la reserva por causas no imputables al usuario, Travel Puzzle ofrecerá, a elección del cliente, la reprogramación del servicio, una alternativa de características equivalentes o el reembolso íntegro de las cantidades efectivamente pagadas a Travel Puzzle por dicho servicio.";
const C_CANAL = "Canal oficial de atención y protección de datos operativos: Toda gestión, cambio o reclamación deberá canalizarse exclusivamente a través de los medios oficiales de Travel Puzzle (info@travelpuzzle.com.mx o el canal oficial de WhatsApp publicado en el sitio).";

describe("/terminos · §C «Prestadores de servicios»", () => {
  const seccion = () => {
    const i = TERMINOS.indexOf("## Prestadores de servicios\n");
    return TERMINOS.slice(i, TERMINOS.indexOf("\n## ", i + 3));
  };

  it("REQ-10789: /terminos lleva la sección «Prestadores de servicios» con el texto §C literal y el operador siempre identificado", () => {
    expect(TERMINOS).toContain("## Prestadores de servicios\n");
    for (const p of [C_NATURALEZA, C_IDENTIFICACION, C_CANCELACION, C_CANAL]) expect(seccion()).toContain(p);
    expect(TERMINOS).not.toContain("cuando el prestador lo permite");
  });

  it("REQ-10789: §C reemplaza «Tours ofrecidos en este sitio» (opción A) para no tener dos listas de modalidades que se contradigan", () => {
    expect(TERMINOS).not.toContain("## Tours ofrecidos en este sitio");
    expect(TERMINOS).not.toContain("intermedia cuatro tipos de servicios");
    // Lo que §C no cubre se conserva: puntualidad, datos verdaderos y reventa.
    for (const s of ["puntualmente", "datos verdaderos y completos", "reventa"]) expect(seccion()).toContain(s);
  });

  it("REQ-10790: el inciso (d) es el deslinde literal de afiliados (Kiwitaxi, Travelpayouts)", () => {
    expect(seccion()).toContain(`- ${C_D}`);
    for (const l of ["(a) Tours gratuitos bajo modalidad de propina:", "(b) Tours, entradas y actividades con costo:", "(c) Circuitos y paquetes de viaje de agencia:"]) {
      expect(seccion()).toContain(`- ${l}`);
    }
  });

  it("REQ-10789: el texto anterior queda guardado para regresar sin perder nada", () => {
    expect(TERMINOS_TOURS_OFRECIDOS_ANTERIOR.startsWith("## Tours ofrecidos en este sitio\n")).toBe(true);
    expect(TERMINOS_TOURS_OFRECIDOS_ANTERIOR).toContain("intermedia cuatro tipos de servicios");
  });
});

describe("REQ-11790: cláusulas §O del chat con el operador, junto con el puente encendido", () => {
  it("REQ-11790: /terminos dice registro temporal, fin solo logístico y prohibición de pagos, antes de prometer el canal", async () => {
    const { PUENTE_PROVEEDOR_ON } = await import("@/agente/lib/puente-proveedor");
    const { TERMINOS } = await import("./terminos");
    expect(PUENTE_PROVEEDOR_ON).toBe(true);
    expect(TERMINOS).toContain("## Chat con tu operador por WhatsApp");
    expect(TERMINOS).toContain("quedan registrados temporalmente, hasta 90 días");
    expect(TERMINOS).toContain("no convierte al guía independiente en empleado ni subordinado");
    expect(TERMINOS).toContain("pagos adicionales, depósitos ni cambios de tarifa");
  });
});
