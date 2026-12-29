// REQ-11775: edad que el proveedor permite, leída de sus textos reales (D1 de producción, 22-12-2026, datos públicos). npx vitest run src/ficha/lib/edad-permitida.test.ts
import { describe, expect, it } from "vitest";
import { avisoEdad, edadAdultos, edadesConLimite, edadPermitida, edadPermitidaTexto, menoresPermitidos, nacimientoPermitido, respuestaNinos } from "./edad-permitida";

const NINO = { childFrom: 3, childTo: 9, infantFrom: 0, infantTo: 2 };

describe("REQ-11775: edad permitida en el texto del proveedor", () => {
  it.each<[string, number | null, number | null]>([
    ["- Solo apta para personas entre 18 y 50 años<br>- Debido al grado de esfuerzo no es aconsejable", 18, 50],
    ["* Solo apta para personas de entre 08 y 65 años", 8, 65],
    ["- Personas de 6 a 70 años, sin dificultades de movilidad", 6, 70],
    ["* Bajo * Pueden realizarla personas de 6 a 85 años", 6, 85],
    ["Se establece un permitido de edad entre 7 a 65 años aproximadamente", 7, 65],
    ["Menores de 6 años NO pueden realizar esta excursión", 6, null],
    ["-Niños menores de 7 años, no pueden realizar el tour", 7, null],
    ["*Edad mínima requerida: 12 años", 12, null],
    ["<p>Edad mínima para realizar la excursión:</p><p>12 años</p>", 12, null],
    ["Grupo mínimo: 2 personas - Edad mínima: 8+", 8, null],
    ["*Menores: mínimo 14 años de edad", 14, null],
    ["*El mínimo de edad para realizar esta excursión es de 12 años", 12, null],
    ["* Excursión apta para mayores de 12 años", 12, null],
    ["Actividad exclusiva para mayores de 18 años.", 18, null],
    ["A partir de los 6 años (considerando que, de 6 a 9 años, deberá cruzar con un Guía)", 6, null],
    ["La excursión tiene un mínimo de 2 pasajeros- Excursión para niños a partir de los 10 años de edad", 10, null],
    ["- No aceptamos menores de 10 años", 10, null],
    ["No apto para niños menores de 9 años / Debido a la altura", 9, null],
    ["- PROHIBIDO EL INGRESO AL PARQUE TERMAL DE MENORES DE 14 AÑOS", 14, null],
    // REQ-11836: redacciones que faltaban (e-scooter en Rapa Nui, rafting Maipo, Gran Aventura, Ecocamp, Yacutinga).
    ["Se requiere un mínimo de 16 años para realizar el tour", 16, null],
    ["<p>Ser mayor de 14 años (con autorización de los padres), no tener impedimentos físicos y saber nadar</p>", 14, null],
    ["<p>El paseo Gran Aventura no está permitido para:</p><ul><li>Menores desde 12 años.</li><li>Mujeres embarazadas.</li></ul>", 12, null],
    ["- Los niños menores de 10 años no pueden participar en este programa", 10, null],
    // Dos opciones con edades distintas: el límite que cumplen todas.
    ["* Edad mínima requerida para excursión FULL DAY: 15 años * Edad mínima requerida para excursión HALF DAY: 9 años", 9, null],
  ])("REQ-11775: «%s» → desde %s hasta %s", (texto, min, max) => {
    expect(edadPermitida([texto])).toEqual({ min, max });
  });

  it.each([
    "Programa no es recomendable para niños menores de 10 años",
    "* Recomendable de 14 a 65 años",
    "Edad mínima recomendada: 8+",
    "*Menores de hasta 4 años de edad, no abonan",
    "* Niños menores de 2 años van gratis si no ocupan asiento",
    "* Niños menores de 10 años deben estar acompañados por dos adultos",
    "*Las personas entre 12 y 18 años deben estar acompañadas por un adulto",
    "- El consumo de bebidas alcohólicas no está permitido para menores de 18 años",
    "Niños menores de 10 años no pueden tomar la cabalgata",
    "Para la bajada en TIROLESA, el mínimo de edad es 12 años",
    "- Menores de entre 4 y 12 años tienen una tarifa especial",
    "La vid tiene más de 65 millones de años y 100 a 120 años de historia",
    null,
  ])("REQ-11775: «%s» no limita la edad", (texto) => {
    expect(edadPermitida([texto])).toBeNull();
  });
});

describe("REQ-11836: edad permitida en los textos de FREETOUR (D1, 22-12-2026)", () => {
  it.each([
    ["Edad mínima: 8 años.", 8], ["Es importante que la edad mínima para conducir una bicicleta sea de 16 años.", 16], ["- Edad mínima de 14 años.", 14],
    ["Este recorrido no es apto para niños menores de 12 años.", 12], ["- La visita no es apta para menores de 14 años (según normativa y reglamento del memorial)", 14],
    ["mi visita no es adecuada para niños menores de 8 años ni para personas con problemas físicos", 8], ["NOTA: Este tour NO está permitido para menores de 16 años, según la Ley del Gobierno.", 16],
    ["** El recorrido no es apto para senderistas menores de 14 años.", 14], ["No apto para: -Niños menores de 12 años. -Mujeres embarazadas.", 12],
    ["- Solo mayores de 18 años  ¿Sales entre semana?", 18], ["Niños: Sólo se admiten mayores de 10 años.", 10], ["¡Este recorrido es solo para mayores de 18 años!", 18],
    ["Nota: Este tour es solo para adultos (mayores de 18 años).", 18], ["IMPORTANTE: Este tour es para mayores de 18 años.", 18], ["Esta actividad es para adultos mayores de 18 años.", 18],
    ["Para mayores de 18 años. Trae un documento", 18], ["- Obligatorio ser mayor de 18 años y presentar identificación.", 18], ["Edad mínima: 20 años. Los participantes deben tener 21 años", 20],
    ["Mayores de 18 años. No se ofrecen servicios", 18], ["Tour exclusivo para mayores de 18 años.", 18],
  ])("REQ-11836: «%s» → desde %s", (texto, min) => { expect(edadPermitida([texto])).toEqual({ min, max: null }); });
  it.each([
    "este tour está recomendado para participantes mayores de 18 años.", "IMPORTANTE: Los niños menores de 15 años no necesitan reserva.", "**menores de 18 años, no es necesario reservar**",
    "Nota: La edad mínima para montar en Segway es de 16 años; para los menores, ofrecemos e-bikes.", "mayores de 65 años, 8 € por persona; menores de 6 años, gratuito.",
    "Los niños menores de 7 años no pintarán el sombrero cónico.", "Los niños menores de 2 años entran gratis y los mayores de 2 años pagan.", "- Las entradas de adulto son para mayores de 12 años;",
    "Los visitantes menores de 16 años deben ir acompañados de una persona mayor de 16 años para poder acceder al parque", "Edad mínima aconsejada: 12 años.", "(No recomendado a menores de 12 años).",
    "aunque se prefiere que los participantes sean mayores de 18 años", "En esta visita, los menores de 14 años no necesitan reserva.", "Menores de 16 años - gratis",
  ])("REQ-11836: «%s» no limita la edad", (texto) => { expect(edadPermitida([texto])).toBeNull(); });
});

describe("REQ-11775: la tarifa de niño se recorta a la edad permitida", () => {
  it("REQ-11836: una edad de cobro o de una sola opción no limita el tour", () => {
    for (const t of ["Niños a partir de 4 años pagan entrada", "Para la opción rafting la edad mínima es 14 años"]) expect(edadPermitida([t]), t).toBeNull();
    expect(edadPermitida(["Edad mínima 16 años\nLos que no reman van en 4x4 abonando el 50% de la tarifa"])).toEqual({ min: 16, max: null }); // Tangol 6850
  });
  it("REQ-11775: 18 a 50 años: ni niños ni bebés; desde 8 años: niños de 8 a 9 y sin bebés; sin límite, igual que antes", () => {
    const big = { min: 18, max: 50 }, ocho = { min: 8, max: null };
    expect(edadesConLimite(NINO, big)).toBeNull();
    expect(menoresPermitidos(null, big)).toEqual({ ninos: false, bebes: false });
    expect(edadesConLimite(NINO, ocho)).toEqual({ childFrom: 8, childTo: 9 });
    expect(menoresPermitidos({ childFrom: 8, childTo: 9 }, ocho)).toEqual({ ninos: true, bebes: false });
    expect(edadesConLimite({ childFrom: 6, childTo: 11, infantFrom: 0, infantTo: 5 }, { min: 4, max: null })).toEqual({ childFrom: 6, childTo: 11, infantFrom: 4, infantTo: 5 });
    expect(edadesConLimite(NINO, null)).toBe(NINO);
    expect(menoresPermitidos(null, null)).toEqual({ ninos: true, bebes: true });
  });

  it("REQ-11775: los textos salen en los 6 idiomas y una sola edad no se dice como rango", () => {
    expect(edadPermitidaTexto({ min: 18, max: 50 }, "es")).toEqual({ label: "Edad permitida", value: "18 a 50 años" });
    expect(["es", "en", "pt", "fr", "de", "it"].map((l) => edadPermitidaTexto({ min: 12, max: null }, l)!.value)).toEqual(["desde 12 años", "from 12 years", "a partir de 12 anos", "à partir de 12 ans", "ab 12 Jahren", "da 12 anni"]);
    expect(respuestaNinos({ min: 18, max: 50 }, null, "es")).toBe("No. Edad permitida: 18 a 50 años.");
    expect(respuestaNinos({ min: 12, max: null }, null, "es")).toBe("Sí. Edad permitida: desde 12 años.");
    expect(respuestaNinos({ min: 9, max: null }, { childFrom: 9, childTo: 9 }, "es")).toBe("Sí. Edad permitida: desde 9 años. Tarifa de niño: 9 años.");
    expect(respuestaNinos(null, NINO, "es")).toBeNull();
  });

  it("REQ-11775: «Adultos» dice su propia edad y el aviso dice a quién no se admite, en los 6 idiomas", () => {
    expect(edadAdultos({ min: 18, max: 50 }, null, false, "es")).toBe("18 a 50 años");
    expect(edadAdultos({ min: 8, max: 65 }, { childFrom: 8, childTo: 9 }, true, "es")).toBe("10 a 65 años");
    expect(edadAdultos(null, NINO, true, "es")).toBe("desde 10 años");
    expect(edadAdultos(null, null, false, "es")).toBeNull();
    expect(avisoEdad({ min: 18, max: 50 }, "es")).toBe("No admite menores de 18 ni mayores de 50 años.");
    expect(avisoEdad({ min: 8, max: null }, "es")).toBe("No admite menores de 8 años.");
    expect(avisoEdad({ min: null, max: 65 }, "es")).toBe("No admite mayores de 65 años.");
    expect(avisoEdad(null, "es")).toBeNull();
    for (const l of ["es", "en", "pt", "fr", "de", "it"]) expect(avisoEdad({ min: 18, max: 50 }, l)).toMatch(/18.*50/);
  });

  it("REQ-11775: los límites de la fecha de nacimiento cumplen la edad justo el día del tour", () => {
    expect(nacimientoPermitido({ min: 18, max: 50 }, "2027-01-18")).toEqual({ min: "1976-01-19", max: "2009-01-18" });
    expect(nacimientoPermitido({ min: 12, max: null }, "2027-01-18")).toEqual({ max: "2015-01-18" });
    expect(nacimientoPermitido({ min: 18, max: 50 }, "2028-02-29")).toEqual({ min: "1977-03-01", max: "2010-02-28" });
    expect(nacimientoPermitido(null, "2027-01-18")).toEqual({});
  });
});
