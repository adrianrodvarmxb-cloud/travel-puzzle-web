/**
 * Candado de publicación por proveedor. Puro: sin base, sin red, sin reloj y sin banderas.
 *
 * Decisiones firmadas por el PO (ficha única, 14-11-2026; `docs/gates-ficha-unica-2026-11.md`):
 * - 46 (REQ-10623): el alta es obligatoria y una prueba automática impide publicar un proveedor sin expediente completo.
 * - 48 (REQ-10625): dos niveles. Para MOSTRARSE: respuesta escrita del proveedor y permiso de contenido. Para RESERVAR Y
 *   COBRAR: acuerdo firmado, revisado por el abogado, y cuenta de pago verificada.
 * - 51 (REQ-10628): los datos que Mila necesita (T&C, canales, cancelación y contacto) bloquean la publicación de
 *   proveedores nuevos.
 * - 52 (REQ-10629): retroactivo, sin ocultar nada mientras tanto (Tangol y las 7 agencias que ya estaban publicadas).
 *
 * Aquí vive el registro de alta de cada proveedor. Solo referencias a la fuente (expediente, acuerdo, correo, decisión
 * del PO): NUNCA netos, comisiones, cuentas ni correos privados (el repo es público; los expedientes viven en el Proyecto
 * y en R2 privado). Un proveedor que no está aquí no se muestra, no se le pide reserva y no se cobra, aunque alguien
 * encienda su bandera o publique sus viajes por error. Una excepción solo con decisión escrita del PO, citada.
 */

// REQ-11436
export const CAPACIDADES = ["mostrar", "reservar", "cobrar"] as const;
/**
 * mostrar: aparece en mapa, /tours, buscador, filtros y Mila.
 * reservar: se le pide la reserva al proveedor y se retiene la tarjeta del cliente (retención sin cargo, REQ-3482).
 * cobrar: cargo en línea al cliente (compra con pago, captura automática al confirmar el proveedor). REQ-11474: en proveedores
 *   sin API, «cobrar» NUNCA es un cobro directo: la tarjeta se retiene al solicitar y solo se captura cuando el proveedor
 *   confirma la reserva (src/reservas-proveedor/lib/dinero.ts), aunque el convenio esté firmado.
 */
export type Capacidad = (typeof CAPACIDADES)[number];

/** Referencia a la fuente (archivo + sección, correo + fecha, acuerdo + cláusula). null = no consta. */
export type Fuente = string | null;

export interface Excepcion {
  /** Lo que la excepción permite aunque falte un requisito. */
  capacidad: Exclude<Capacidad, "mostrar">;
  /** Decisión escrita del PO, literal o con su tarjeta, y fecha. */
  decision: string;
  /** Qué sigue bloqueado o con qué condición. */
  condicion: string;
}

export interface AltaProveedor {
  /** `Proveedor.id` en D1. */
  id: string;
  /** Valores de `Tour.providerId` que le pertenecen (tours por API). */
  tourProviderIds: readonly string[];
  /** Valores de `Trip.agencyId` que le pertenecen (viajes de carga manual). */
  agencyIds: readonly string[];
  /** Decisión 52 (REQ-10629): ya estaba publicado; lo que le falte para mostrarse se reporta, no lo oculta. */
  retroactivo: boolean;
  /** Decisión 48, nivel 1. */
  mostrar: { respuestaEscrita: Fuente; permisoContenido: Fuente };
  /** Decisión 48, nivel 2. */
  reservarYCobrar: { convenioFirmado: Fuente; revisadoAbogado: Fuente; cuentaPagoVerificada: Fuente };
  /** Decisión 51: lo que Mila necesita para atender al cliente y al proveedor. */
  mila: { tyc: Fuente; canales: Fuente; cancelacion: Fuente; contacto: Fuente };
  excepciones: readonly Excepcion[];
}

const EXP = (slug: string, sec: string) => `knowledge/proveedores/${slug}-expediente §${sec}`;
const CARD_AGENCIAS =
  "PO, 11-12-2026 (seguir reteniendo, REQ-11252) y 12-12-2026 (encender reservas bajo solicitud con su «sí B-…», REQ-11156/11303)";

/**
 * Registro de alta. Al sumar un proveedor, se agrega aquí con sus fuentes; sin esto, el candado lo deja fuera.
 * Estado tomado de los expedientes del Proyecto y de D1 el 13-12-2026.
 */
// REQ-11436
export const ALTA_PROVEEDORES: readonly AltaProveedor[] = [
  {
    id: "freetour",
    tourProviderIds: ["freetour"],
    agencyIds: [],
    retroactivo: true,
    mostrar: {
      respuestaEscrita: `${EXP("freetour", "2, 8")}: hilo de integración (26-10 a 5-11-2026) y respuesta de soporte del 2-12-2026`,
      permisoContenido: `${EXP("freetour", "7, 10")}: términos de afiliados §1.2 y §1.4; permisos confirmados el 7-12-2026`,
    },
    // Programa de afiliados: no hay acuerdo firmado y Travel Puzzle no cobra (se paga en la página del prestador).
    reservarYCobrar: { convenioFirmado: null, revisadoAbogado: null, cuentaPagoVerificada: null },
    mila: {
      tyc: "Términos públicos del proveedor §8, §9.1, §11 y §12 (src/legal/lib/prestadores.ts)",
      canales: `${EXP("freetour", "2, 3")}: API de socios v2.2 y soporte`,
      cancelacion: EXP("freetour", "4"),
      contacto: EXP("freetour", "2"),
    },
    excepciones: [
      {
        capacidad: "reservar",
        decision: "PO: reserva por su API en producción desde el 4-11-2026 (expediente §3 y §9), bajo sus términos de afiliado",
        condicion: "Sin cobro de Travel Puzzle: el pago, cuando lo hay, es en la página del prestador.",
      },
    ],
  },
  {
    id: "tangol",
    tourProviderIds: ["tangol", "tangol-partidos"],
    agencyIds: [],
    retroactivo: true,
    mostrar: {
      respuestaEscrita: `${EXP("tangol", "8")}: hilo con el comercial (sep 2025 a dic 2026)`,
      permisoContenido: "Acuerdo de intermediación v4.1, cláusulas 1.3 y 7.3",
    },
    reservarYCobrar: {
      convenioFirmado: "Acuerdo de intermediación v4.1 firmado por ambas partes el 9-12-2026 (legal/firmados)",
      revisadoAbogado: "Dictamen del abogado del 19-11-2026 sobre la v4",
      cuentaPagoVerificada: null, // Falta la llamada de control con administración (cláusula 3.6 y Anexo 4).
    },
    mila: {
      tyc: "Acuerdo v4.1, cláusulas 1.3, 5.3, 5.4 y 6.2 (src/legal/lib/prestadores.ts)",
      canales: `${EXP("tangol", "2, 3")}: API de la pasarela`,
      cancelacion: EXP("tangol", "4"),
      contacto: EXP("tangol", "2"),
    },
    excepciones: [
      {
        capacidad: "reservar",
        decision: "PO, tarjeta del 13-12-2026: «Sí, sigue cobrando (excepción)»",
        condicion: "No se le paga a Tangol hasta verificar su cuenta por la llamada de control.",
      },
      {
        capacidad: "cobrar",
        decision: "PO, tarjeta del 13-12-2026: «Sí, sigue cobrando (excepción)»",
        condicion: "No se le paga a Tangol hasta verificar su cuenta por la llamada de control.",
      },
    ],
  },
  {
    id: "destino-colombia",
    tourProviderIds: [],
    agencyIds: ["ag-dco"],
    retroactivo: true,
    mostrar: {
      respuestaEscrita: `${EXP("destino-colombia", "8, 11")}: hilo del 3 al 13-11-2026`,
      permisoContenido: `${EXP("destino-colombia", "7")}: banco de imágenes para clientes (13-11-2026)`,
    },
    reservarYCobrar: { convenioFirmado: null, revisadoAbogado: null, cuentaPagoVerificada: null },
    mila: {
      tyc: `${EXP("destino-colombia", "4, 8")}: T&C enviados en el hilo`,
      canales: `${EXP("destino-colombia", "2")}: bloque «Canales autorizados» (12-12-2026)`,
      cancelacion: EXP("destino-colombia", "4"),
      contacto: EXP("destino-colombia", "2"),
    },
    excepciones: [{ capacidad: "reservar", decision: CARD_AGENCIAS, condicion: "Sin cobro automático hasta convenio firmado." }],
  },
  {
    id: "exotic-escapes",
    tourProviderIds: [],
    agencyIds: ["ag-exe"],
    retroactivo: true,
    mostrar: {
      respuestaEscrita: `${EXP("exotic-escapes", "8, 11")}: correos del 19-11 y 2-12-2026`,
      permisoContenido: null, // Ofrecen sus fotos (19-11-2026) sin permiso expreso por escrito.
    },
    reservarYCobrar: {
      convenioFirmado: null,
      revisadoAbogado: `${EXP("exotic-escapes", "8")}: revisión del abogado sin cambios (1-12-2026)`,
      cuentaPagoVerificada: null,
    },
    mila: {
      tyc: `${EXP("exotic-escapes", "4")}: condiciones 2027`,
      canales: null, // El buzón que sus condiciones dan es solo de reclamaciones; falta su correo de reservas.
      cancelacion: EXP("exotic-escapes", "4"),
      contacto: EXP("exotic-escapes", "2"),
    },
    excepciones: [{ capacidad: "reservar", decision: CARD_AGENCIAS, condicion: "Solo retención; sin canal de reservas no se le pide nada. Sin cobro automático." }],
  },
  {
    id: "extime-travel",
    tourProviderIds: [],
    agencyIds: ["ag-ext"],
    retroactivo: true,
    mostrar: {
      respuestaEscrita: `${EXP("extime", "1, 11")}: respuestas del 23-11 y 4-12-2026`,
      permisoContenido: null, // Fotos con crédito: sin respuesta expresa; marcas de terceros piden permiso de cada titular.
    },
    reservarYCobrar: { convenioFirmado: null, revisadoAbogado: null, cuentaPagoVerificada: null },
    mila: {
      tyc: `${EXP("extime", "3, 4")}: términos de uso y reglas por producto`,
      canales: `${EXP("extime", "2b")}: API por TourCMS`,
      cancelacion: EXP("extime", "4"),
      contacto: EXP("extime", "2"),
    },
    excepciones: [{ capacidad: "reservar", decision: CARD_AGENCIAS, condicion: "Solo retención; sin cobro automático." }],
  },
  {
    id: "fantastica-china",
    tourProviderIds: [],
    agencyIds: ["ag-fch"],
    retroactivo: true,
    mostrar: {
      respuestaEscrita: `${EXP("fantastica-china", "4, 8")}: confirmación escrita del 12-11-2026`,
      permisoContenido: `${EXP("fantastica-china", "7")}: fotos autorizadas con crédito (4-11-2026)`,
    },
    reservarYCobrar: { convenioFirmado: "Acuerdo de intermediación v6 firmado (Parte B 15-12-2026, Parte A 16-12-2026; legal/firmados)" /* REQ-11303 */, revisadoAbogado: null, cuentaPagoVerificada: null },
    mila: {
      tyc: `${EXP("fantastica-china", "4")} y condiciones 2027-2028`,
      canales: `${EXP("fantastica-china", "2, 3")}: correo de operación acordado el 8-12-2026`,
      cancelacion: EXP("fantastica-china", "4"),
      contacto: EXP("fantastica-china", "2"),
    },
    excepciones: [
      { capacidad: "reservar", decision: `${CARD_AGENCIAS}; tarjeta «Encender ya, con tu sí» (12-12-2026)`, condicion: "No pagar sin acuerdo y Anexo 4 firmados." },
      // REQ-11676: excepción escrita del PO para cobrar sin revisión del abogado ni cuenta verificada.
      { capacidad: "cobrar", decision: "PO, tarjetas «Encender ya» (19-12-2026 04:29 UTC) y «Excepción escrita tuya» (19-12-2026 05:22 UTC)", condicion: "Cobra lo retenido solo cuando el operador confirma por el enlace con número; al operador no se le paga sin el OK de Consulta Legal y el teléfono del Anexo 4 aclarado." },
    ],
  },
  {
    id: "inca-world-peru",
    tourProviderIds: [],
    agencyIds: ["ag-iwp"],
    retroactivo: true,
    mostrar: {
      respuestaEscrita: `${EXP("inca-world", "8")}: condiciones aceptadas por correo el 4-11-2026`,
      permisoContenido: `${EXP("inca-world", "7")}: fotografías oficiales autorizadas (4-11-2026)`,
    },
    reservarYCobrar: { convenioFirmado: null, revisadoAbogado: null, cuentaPagoVerificada: null },
    mila: {
      tyc: `${EXP("inca-world", "3, 4")}: T&C B2B del tarifario 2026-2027`,
      canales: `${EXP("inca-world", "2")}: bloque «Canales autorizados» (12-12-2026)`,
      cancelacion: EXP("inca-world", "4"),
      contacto: EXP("inca-world", "2"),
    },
    excepciones: [{ capacidad: "reservar", decision: CARD_AGENCIAS, condicion: "Sin cobro automático hasta convenio firmado." }],
  },
  {
    id: "turismo-asiatico",
    tourProviderIds: [],
    agencyIds: ["ag-tas"],
    retroactivo: true,
    mostrar: {
      respuestaEscrita: `${EXP("turismo-asiatico", "11")}: hilo «COTIZACION» (5-11-2026)`,
      permisoContenido: null, // Fotos sin autorización (sugirieron un banco de imágenes, 5-11-2026).
    },
    reservarYCobrar: { convenioFirmado: null, revisadoAbogado: null, cuentaPagoVerificada: null },
    mila: {
      tyc: `${EXP("turismo-asiatico", "4")}: T&C Generales 2026`,
      canales: `${EXP("turismo-asiatico", "2")}: bloque «Canales autorizados» (12-12-2026)`,
      cancelacion: EXP("turismo-asiatico", "4"),
      contacto: EXP("turismo-asiatico", "2"),
    },
    excepciones: [{ capacidad: "reservar", decision: CARD_AGENCIAS, condicion: "Solo retención mientras no se confirme su buzón; no pagar sin acuerdo y Anexo 4. Sin cobro automático." }],
  },
  {
    id: "big-bus-tours",
    tourProviderIds: [],
    agencyIds: ["cmw1i6ny60000psp7qpewtc21"],
    retroactivo: true,
    mostrar: {
      respuestaEscrita: `${EXP("big-bus", "7")}: correos del 6-11 y 4-12-2026`,
      permisoContenido: `${EXP("big-bus", "7")}: permiso por escrito de fotos y diseño (4-12-2026)`,
    },
    reservarYCobrar: { convenioFirmado: null, revisadoAbogado: null, cuentaPagoVerificada: null },
    mila: {
      tyc: `${EXP("big-bus", "4")}: condiciones de su plataforma`,
      canales: `${EXP("big-bus", "3")}: API Ventrata OCTO`,
      cancelacion: EXP("big-bus", "4"),
      contacto: EXP("big-bus", "2"),
    },
    excepciones: [{ capacidad: "reservar", decision: CARD_AGENCIAS, condicion: "Solo retención; la compra por OCTO sigue apagada. Sin cobro automático." }],
  },
  {
    id: "jordan-experience",
    tourProviderIds: [],
    agencyIds: [],
    retroactivo: false,
    mostrar: {
      respuestaEscrita: `${EXP("jordan-experience", "2, 11")}: hilo del 9 y 18-11-2026`,
      permisoContenido: `${EXP("jordan-experience", "7")}: fotos autorizadas con crédito (9-11-2026)`,
    },
    reservarYCobrar: { convenioFirmado: null, revisadoAbogado: null, cuentaPagoVerificada: null },
    mila: {
      tyc: `${EXP("jordan-experience", "4")}: condiciones del tarifario 2027`,
      canales: `${EXP("jordan-experience", "2")}: bloque «Canales autorizados» (12-12-2026)`,
      cancelacion: EXP("jordan-experience", "4"),
      contacto: EXP("jordan-experience", "2"),
    },
    excepciones: [{ capacidad: "reservar", decision: CARD_AGENCIAS, condicion: "No pagar. Sin cobro automático hasta convenio firmado." }],
  },
];

const ETIQUETAS: Record<string, string> = {
  respuestaEscrita: "respuesta escrita del proveedor",
  permisoContenido: "permiso de contenido",
  convenioFirmado: "convenio firmado",
  revisadoAbogado: "revisión del abogado",
  cuentaPagoVerificada: "cuenta de pago verificada",
  tyc: "T&C para Mila",
  canales: "canales autorizados para Mila",
  cancelacion: "cancelación para Mila",
  contacto: "contacto para Mila",
};
const faltan = (o: Record<string, Fuente>) => Object.entries(o).filter(([, v]) => !v || !v.trim()).map(([k]) => ETIQUETAS[k] ?? k);

// REQ-11436
export function altaDe(id: string | null | undefined, registro: readonly AltaProveedor[] = ALTA_PROVEEDORES): AltaProveedor | null {
  return (id && registro.find((a) => a.id === id)) || null;
}

/** Lo que le falta para cada capacidad (vacío = cumple la regla sin excepción). */
// REQ-11436
export function faltantes(a: AltaProveedor, capacidad: Capacidad): string[] {
  const mostrar = [...faltan(a.mostrar), ...faltan(a.mila)];
  if (capacidad === "mostrar") return mostrar;
  return [...mostrar, ...faltan(a.reservarYCobrar)];
}

/**
 * ¿Puede el proveedor hacer esto? Sin alta: no. Mostrar: completo o retroactivo (decisión 52). Reservar y cobrar: puede
 * mostrarse y tiene todo lo del nivel 2, o una excepción escrita del PO para esa capacidad.
 */
// REQ-11436
export function permite(id: string | null | undefined, capacidad: Capacidad, registro: readonly AltaProveedor[] = ALTA_PROVEEDORES): boolean {
  const a = altaDe(id, registro);
  if (!a) return false;
  const puedeMostrarse = a.retroactivo || faltantes(a, "mostrar").length === 0;
  if (capacidad === "mostrar") return puedeMostrarse;
  if (!puedeMostrarse) return false;
  if (faltantes(a, capacidad).length === 0) return true;
  return a.excepciones.some((e) => e.capacidad === capacidad && e.decision.trim().length > 0);
}

/** `Tour.providerId` → `Proveedor.id` según el registro (null si nadie lo reclama). */
// REQ-11436
export function proveedorDeTour(providerId: string | null | undefined, registro: readonly AltaProveedor[] = ALTA_PROVEEDORES): AltaProveedor | null {
  return (providerId && registro.find((a) => a.tourProviderIds.includes(providerId))) || null;
}

/** `Trip.agencyId` → `Proveedor.id` según el registro (null si nadie la reclama). */
// REQ-11436
export function proveedorDeAgencia(agencyId: string | null | undefined, registro: readonly AltaProveedor[] = ALTA_PROVEEDORES): AltaProveedor | null {
  return (agencyId && registro.find((a) => a.agencyIds.includes(agencyId))) || null;
}

/** Tours por API: el `Tour.providerId` puede hacer esto. */
// REQ-11437
export function tourPermite(providerId: string | null | undefined, capacidad: Capacidad, registro: readonly AltaProveedor[] = ALTA_PROVEEDORES): boolean {
  const a = proveedorDeTour(providerId, registro);
  return !!a && permite(a.id, capacidad, registro);
}

/** `Tour.providerId` que el candado deja mostrar (antes de las banderas de cada uno). */
// REQ-11437
export function tourProvidersPublicables(registro: readonly AltaProveedor[] = ALTA_PROVEEDORES): string[] {
  return registro.filter((a) => permite(a.id, "mostrar", registro)).flatMap((a) => a.tourProviderIds);
}

/**
 * Viajes de carga manual: la agencia puede hacer esto. Un viaje propio de Travel Puzzle (sin agencia) no tiene
 * proveedor externo: Travel Puzzle es quien lo vende y lo opera, y el candado no lo frena.
 */
// REQ-11437, REQ-11438
export function agenciaPermite(agencyId: string | null | undefined, capacidad: Capacidad, registro: readonly AltaProveedor[] = ALTA_PROVEEDORES): boolean {
  if (!agencyId) return true;
  const a = proveedorDeAgencia(agencyId, registro);
  return !!a && permite(a.id, capacidad, registro);
}

/** Motivo legible del bloqueo, para el PO y los registros. null si está permitido. */
// REQ-11436
export function motivoBloqueo(id: string | null | undefined, capacidad: Capacidad, registro: readonly AltaProveedor[] = ALTA_PROVEEDORES): string | null {
  if (permite(id, capacidad, registro)) return null;
  const a = altaDe(id, registro);
  if (!a) return `el proveedor «${id ?? "sin id"}» no tiene alta en src/proveedores/lib/publicacion.ts`;
  const f = faltantes(a, capacidad);
  return `a «${a.id}» le falta para ${capacidad}: ${f.join(", ")}`;
}

/** Informe del estado de cada proveedor (lo que se puede y lo que falta), sin datos confidenciales. */
// REQ-11439
export function informeAlta(registro: readonly AltaProveedor[] = ALTA_PROVEEDORES) {
  return registro.map((a) => ({
    id: a.id,
    mostrar: permite(a.id, "mostrar", registro),
    reservar: permite(a.id, "reservar", registro),
    cobrar: permite(a.id, "cobrar", registro),
    retroactivo: a.retroactivo,
    faltaMostrar: faltantes(a, "mostrar"),
    faltaReservarYCobrar: faltan(a.reservarYCobrar),
    excepciones: a.excepciones.map((e) => `${e.capacidad}: ${e.decision}`),
  }));
}
