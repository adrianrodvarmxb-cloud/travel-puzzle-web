// Puro · REQ-10677 (hallazgo 17-12, se folia el 21-12): responsable con nombre de cada área de agentes.
// Estructura de 6 áreas firmada por el PO el 17-12; nombres del catálogo de capacidades (modo a la medida).
// PO 17-12: «asigna responsables con nombres que pueda ver en dash y reporte de mila».

export const RESPONSABLES = [
  { area: "construccion", etiqueta: "Construcción", nombre: "Onix" },
  { area: "control", etiqueta: "Control", nombre: "Ópalus" },
  { area: "proveedores", etiqueta: "Proveedores", nombre: "Amatista" },
  // PO 17-12 23:19 UTC («Sí, crear Turquesa»): afiliados, marketplaces y trenes; tarea ligera, sin código.
  { area: "alianzas", etiqueta: "Alianzas", nombre: "Turquesa" },
  // REQ-10677: integraciones por API con proveedores (Big Bus OCTO, Extime TourCMS, Tangol…), PO 17-12 23:41 UTC.
  { area: "integraciones", etiqueta: "Integraciones API", nombre: "Cuarzo" },
  { area: "reservas", etiqueta: "Reservas", nombre: "Ágatha" },
  { area: "cobros", etiqueta: "Cobros y reembolsos", nombre: "Zafira" },
  { area: "atencion", etiqueta: "Atención", nombre: "Mila" },
  { area: "contenido", etiqueta: "Contenido", nombre: "Rubí" },
] as const;

export type Area = (typeof RESPONSABLES)[number]["area"];

// REQ-12291: agentes de apoyo y su jefe (PO 23-12: «debe existir estructura real»). Sus folios cuentan para el jefe.
export const APOYOS: ReadonlyArray<{ nombre: string; jefe: Area }> = [
  { nombre: "Onix A", jefe: "construccion" },
  { nombre: "Onix B", jefe: "construccion" },
  { nombre: "Mila Construcción", jefe: "atencion" },
  { nombre: "Verificación", jefe: "control" },
  { nombre: "Amatista Código", jefe: "proveedores" },
];

// REQ-10677
export function responsableDe(area: Area): string {
  return RESPONSABLES.find((r) => r.area === area)!.nombre;
}

// REQ-10677: una sola línea para el cierre del resumen de Mila.
export function lineaResponsables(): string {
  return RESPONSABLES.map((r) => {
    const apoyo = APOYOS.filter((a) => a.jefe === r.area).map((a) => a.nombre); // REQ-12291
    return `${r.nombre} (${r.etiqueta}${apoyo.length ? `; apoyo: ${apoyo.join(", ")}` : ""})`;
  }).join(" · ");
}
