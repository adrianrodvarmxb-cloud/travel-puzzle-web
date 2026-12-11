import { describe, expect, it } from "vitest";
import {
  CATEGORIA_PARTIDOS,
  TANGOL_PARTIDOS_PROVIDER_ID,
  entradasDisponibles,
  fechaLarga,
  fechaPartido,
  lugarDePartido,
  nombresDeCiudad,
  parseEstadios,
  ocultarPartidosNoVistosSql,
  parsePartidos,
  partidoToRow,
  planPartidos,
  tituloPartido,
  type Partido,
} from "./partidos";

/** Forma real del Swagger (10-12-2026), con Neto y Comision como los manda Tangol. */
const crudo = (over: Record<string, unknown> = {}) => ({
  Id: 501, Partido: "Boca Juniors - River Plate", Dia: 14, Mes: 12, Ano: 2026, Horario: "17:00:00", Comentarios: "Ingreso con pasaporte.",
  Activo: "S", VentaOnLine: "S", Fecha: "2026-12-14T00:00:00", Categoria: "PARTIDOS", Cod_Serv: "FUT01", Ciudad: "Buenos Aires",
  PickUpTime: "14:30", Estadio: "La Bombonera", PickUpTangol: "S", PickUpAutomatico: "N", KickOffTime: "17:00", EquiLocalId: 1,
  EquiVisitanteId: 2, ComId: 3, EstId: 4, Competencia: "Liga Profesional", EquiLocal: "Boca Juniors", EquiVisitante: "River Plate",
  HorasCancelacion: 72, SubcId: 1, CatId: 1, Subcategoria: "Futbol", ImageUrl: "https://img.tangol.com/partido.jpg", Destacado: "S",
  Link: "https://www.tangol.com/partido/501",
  ListDispo: [
    { DispoId: 9001, PartidoID: 501, Precio: 250, Moneda: "USD", Neto: 200, Comision: 50, Comentarios: "", Activo: "S", VentaOnLine: "S", Capacidad: 10, Incluye: "Entrada\nTraslado ida y vuelta\nGuía", UbiId: 7, EstId: 4, Ubicacion: "Platea baja", Estadio: "La Bombonera" },
    { DispoId: 9002, PartidoID: 501, Precio: 180, Moneda: "USD", Neto: 140, Comision: 40, Comentarios: "", Activo: "S", VentaOnLine: "S", Capacidad: 4, Incluye: "Entrada\nTraslado ida y vuelta", UbiId: 8, EstId: 4, Ubicacion: "Popular", Estadio: "La Bombonera" },
    { DispoId: 9003, PartidoID: 501, Precio: 90, Moneda: "USD", Neto: 70, Comision: 20, Activo: "S", Capacidad: 0, Incluye: "Entrada", UbiId: 9, Ubicacion: "Agotada" },
  ],
  ...over,
});

const deps = {
  place: () => ({ cityId: 3435910, countryId: 10 }),
  url: () => "/destinos/ar/buenos-aires",
  seenAt: new Date("2026-12-10T07:17:00Z"),
  hoy: "2026-12-10",
};

const uno = (over: Record<string, unknown> = {}): Partido => parsePartidos([crudo(over)]).items[0];

describe("partidos de Tangol", () => {
  it("REQ-3404: neto y comisión no sobreviven a la validación ni llegan a la fila", () => {
    const { items } = parsePartidos([crudo()]);
    const r = partidoToRow(items[0], deps);
    const texto = JSON.stringify({ items, r });
    expect(texto).not.toMatch(/Neto|Comision|Commission|Nett/i);
    for (const e of items[0].entradas) expect(Object.keys(e)).not.toContain("Neto");
    // los valores del neto (200, 140) y la comisión (50, 40) no aparecen como precio de nada
    if (r.ok) expect(r.tour.options.map((o) => o.rackAdult)).toEqual([180, 250]);
  });

  it("REQ-3404: el enlace del proveedor no se guarda", () => {
    const r = partidoToRow(uno(), deps);
    expect(JSON.stringify(r)).not.toContain("www.tangol.com/partido/501");
  });

  it("REQ-11172: lee arreglo suelto o envuelto y descarta lo inválido sin tumbar el resto", () => {
    expect(parsePartidos({ ListPartidos: [crudo(), { Id: "x" }] })).toMatchObject({ discarded: 1 });
    expect(parsePartidos([crudo()]).items).toHaveLength(1);
    expect(parsePartidos(null).items).toEqual([]);
    const conMala = parsePartidos([crudo({ ListDispo: [{ DispoId: "?" }, crudo().ListDispo[0]] })]).items[0];
    expect(conMala.entradas.map((e) => e.DispoId)).toEqual([9001]);
  });

  it("REQ-11172: solo entradas activas, con precio y con lugares, la más barata primero (G5)", () => {
    expect(entradasDisponibles(uno()).map((e) => e.DispoId)).toEqual([9002, 9001]);
    const inactiva = uno({ ListDispo: [{ ...crudo().ListDispo[0], Activo: "N" }] });
    expect(entradasDisponibles(inactiva)).toEqual([]);
  });

  it("REQ-11172: fila de Tour con proveedor propio, categoría de partidos y precio público «desde»", () => {
    const r = partidoToRow(uno(), deps);
    expect(r.ok).toBe(true);
    if (!r.ok) return;
    expect(r.tour).toMatchObject({
      providerId: TANGOL_PARTIDOS_PROVIDER_ID, externalId: 501, providerTitle: "Tangol Tours", categoryId: CATEGORIA_PARTIDOS,
      priceValue: 180, priceCurrency: "USD", cityId: 3435910, countryId: 10, isActive: true, titleImageURL: "https://img.tangol.com/partido.jpg",
      cancellationPolicy: "Cancelación sin cargo hasta 72 horas antes del partido.", meetingPoint: { title: "La Bombonera" },
    });
    expect(r.tour.includes).toEqual(["Entrada", "Traslado ida y vuelta"]);
    expect(r.tour.options[0]).toMatchObject({ code: "9002", startTime: "17:00", currency: "USD", rackAdult: 180, transferIncluded: true, hoursCancelation: 72 });
    expect(r.tour.options[0].description).toContain("Popular");
    expect(r.translations[0]).toMatchObject({ language: "es", title: "Boca Juniors vs River Plate", url: "/destinos/ar/buenos-aires" });
    expect(r.translations[0].brief).toBe("Liga Profesional · La Bombonera · 14 de diciembre de 2026, 17:00 h");
    expect(r.translations[0].description).toContain("Un asesor de Travel Puzzle confirma");
  });

  it("REQ-11172: se descarta (y se oculta) lo pasado, inactivo, sin lugares, sin moneda o sin ciudad", () => {
    expect(partidoToRow(uno({ Dia: 9 }), deps)).toEqual({ ok: false, reason: "pasado" });
    expect(partidoToRow(uno({ Activo: "N" }), deps)).toEqual({ ok: false, reason: "inactivo" });
    expect(partidoToRow(uno({ ListDispo: [crudo().ListDispo[2]] }), deps)).toEqual({ ok: false, reason: "sin-entradas" });
    expect(partidoToRow(uno({ ListDispo: [{ ...crudo().ListDispo[0], Moneda: "" }] }), deps)).toEqual({ ok: false, reason: "sin-moneda" });
    expect(partidoToRow(uno(), { ...deps, place: () => null })).toEqual({ ok: false, reason: "sin-ciudad" });
    expect(partidoToRow(uno({ Dia: null, Mes: null, Ano: null, Fecha: null }), deps)).toEqual({ ok: false, reason: "sin-fecha" });
  });

  it("REQ-11172: fecha y título legibles sin Intl", () => {
    expect(fechaPartido({ Dia: null, Mes: null, Ano: null, Fecha: "2027-03-01T00:00:00" })).toBe("2027-03-01");
    expect(fechaLarga("2027-03-01")).toBe("1 de marzo de 2027");
    expect(tituloPartido({ EquiLocal: null, EquiVisitante: "River", Partido: "Superclásico" })).toBe("Superclásico");
    // REQ-11172: partido homenaje (dato real del 11 dic: «CARLOS TEVEZ» en los dos equipos) no se titula «X vs X».
    expect(tituloPartido({ EquiLocal: "CARLOS TEVEZ", EquiVisitante: "Carlos Tevez ", Partido: "Despedida de Carlos Tevez" })).toBe("Despedida de Carlos Tevez");
    expect(tituloPartido({ EquiLocal: "CARLOS TEVEZ", EquiVisitante: "CARLOS TEVEZ", Partido: "CARLOS TEVEZ vs CARLOS TEVEZ" })).toBe("CARLOS TEVEZ");
    expect(tituloPartido({ EquiLocal: "CARLOS TEVEZ", EquiVisitante: "CARLOS TEVEZ", Partido: null })).toBe("CARLOS TEVEZ");
  });

  it("REQ-11172: el plan cuenta escritos y descartes por motivo y no repite un partido", () => {
    const { items } = parsePartidos([crudo(), crudo(), crudo({ Id: 502, Dia: 1 })]);
    const plan = planPartidos(items, deps);
    expect(plan.conteo).toMatchObject({ recibidos: 3, escritos: 1, pasado: 1 });
    expect(plan.descartados).toEqual([{ id: 502, reason: "pasado" }]);
  });

  it("REQ-11172: oculta lo no visto sin borrar; con la lista vacía no genera nada", () => {
    expect(ocultarPartidosNoVistosSql([])).toBeNull();
    expect(ocultarPartidosNoVistosSql([502, 501, 501, -1])).toBe(
      `UPDATE "Tour" SET "isActive" = 0, "syncStatus" = 'removed' WHERE "providerId" = 'tangol-partidos' AND "isActive" = 1 AND "externalId" NOT IN (501, 502);`,
    );
  });

  it("REQ-11172: ciudad por nombre, prefiriendo donde Tangol ya opera; ambigua = null", () => {
    const cities = [
      { id: 3435910, countryId: 10, iso2: "AR", slug: "buenos-aires", translations: { es: "Buenos Aires", en: "Buenos Aires" } },
      { id: 3624509, countryId: 52, iso2: "CR", slug: "buenos-aires", translations: JSON.stringify({ es: "Buenos Aires" }) },
      { id: 1, countryId: 10, iso2: "AR", slug: "cordoba", translations: { es: "Córdoba" } },
    ];
    expect(lugarDePartido("Buenos Aires", cities, new Set([3435910]))).toMatchObject({ cityId: 3435910, iso2: "AR" });
    expect(lugarDePartido("Buenos Aires", cities, new Set())).toBeNull();
    expect(lugarDePartido("cordoba", cities, new Set())).toMatchObject({ cityId: 1 });
    expect(lugarDePartido("", cities, new Set())).toBeNull();
  });
});

describe("estadios", () => {
  it("REQ-11172: nombres de ciudad por EstId o por el código de ciudad del estadio", () => {
    const { items: est, invalidos } = parseEstadios([{ EstId: 4, EstCodCiudad: "BUE", EstDestino: "Buenos Aires", EstLocalidad: "La Boca", EstPais: "AR", EstDescripcionEsp: "x" }, { EstId: "mal" }]);
    expect(est).toHaveLength(1);
    expect(invalidos).toBe(1);
    expect(nombresDeCiudad({ Ciudad: "BUE", EstId: 4 }, est)).toEqual(["BUE", "Buenos Aires", "La Boca"]);
    expect(nombresDeCiudad({ Ciudad: "Lima", EstId: 99 }, est)).toEqual(["Lima"]);
  });

  it("REQ-11172: EstId que llega como texto también se reconoce", () => {
    const { items } = parseEstadios({ Estadios: [{ EstId: "4", EstCodCiudad: "BUE", EstDestino: "Buenos Aires", EstLocalidad: "La Boca", EstPais: "AR" }] });
    expect(items[0].EstId).toBe(4);
  });

  it("REQ-11172: por EstId elige su estadio aunque otro comparta el código de ciudad", () => {
    const { items } = parseEstadios([
      { EstId: 1, EstCodCiudad: "BUE", EstDestino: "Buenos Aires", EstLocalidad: "Núñez", EstPais: "AR" },
      { EstId: 4, EstCodCiudad: "BUE", EstDestino: "Buenos Aires", EstLocalidad: "La Boca", EstPais: "AR" },
    ]);
    expect(nombresDeCiudad({ Ciudad: "BUE", EstId: 4 }, items)).toEqual(["BUE", "Buenos Aires", "La Boca"]);
  });

  it("REQ-11172: sin EstId, por código de ciudad solo se usa el destino (la localidad es de un estadio cualquiera)", () => {
    const { items } = parseEstadios([
      { EstId: 1, EstCodCiudad: "BUE", EstDestino: "Buenos Aires", EstLocalidad: "Núñez", EstPais: "AR" },
      { EstId: 4, EstCodCiudad: "BUE", EstDestino: "Buenos Aires", EstLocalidad: "La Boca", EstPais: "AR" },
    ]);
    expect(nombresDeCiudad({ Ciudad: "bue", EstId: null }, items)).toEqual(["bue", "Buenos Aires"]);
  });

  it("REQ-11172: si el EstId no está o su estadio no trae destino ni localidad, se usan los del código", () => {
    const { items } = parseEstadios([
      { EstId: 1, EstCodCiudad: "BUE", EstDestino: null, EstLocalidad: null, EstPais: "AR" },
      { EstId: 4, EstCodCiudad: "BUE", EstDestino: "Buenos Aires", EstLocalidad: "La Boca", EstPais: "AR" },
    ]);
    expect(nombresDeCiudad({ Ciudad: "BUE", EstId: 1 }, items)).toEqual(["BUE", "Buenos Aires"]);
    expect(nombresDeCiudad({ Ciudad: "BUE", EstId: 99 }, items)).toEqual(["BUE", "Buenos Aires"]);
  });

  it("REQ-11172: sin EstId, se prueban los destinos de todos los estadios con ese código", () => {
    const { items } = parseEstadios([
      { EstId: 1, EstCodCiudad: "BUE", EstDestino: "CABA", EstLocalidad: "Núñez", EstPais: "AR" },
      { EstId: 4, EstCodCiudad: "BUE", EstDestino: "Buenos Aires", EstLocalidad: "La Boca", EstPais: "AR" },
    ]);
    expect(nombresDeCiudad({ Ciudad: "BUE", EstId: null }, items)).toEqual(["BUE", "CABA", "Buenos Aires"]);
  });
});
