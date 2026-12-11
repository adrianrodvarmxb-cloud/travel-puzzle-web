// Puro · REQ-11260 (plan REQ-11153 §5): config inicial de reserva bajo solicitud, tomada de cada convenio.
// Todos nacen con reservaModo 'apagado' y cobroAuto false: nada sale hasta encender proveedor por proveedor (PR 6).
// Plazo: el del convenio si lo fija (Exotic 48 h, cláusula 3.4); si no, null = 24 h (gate A firmado).
// Sin netos, comisiones ni cuentas (el repo es público). Tangol queda fuera hasta el gate E (canal manual sin definir).
import { ConfigReservaSchema, type ConfigReserva } from "./config";

type Entrada = Omit<Partial<ConfigReserva>, "proveedorId" | "canalReserva"> & Pick<ConfigReserva, "proveedorId" | "canalReserva">;

const ENTRADAS: Entrada[] = [
  { proveedorId: "fantastica-china", canalReserva: "correo", correoReservas: "operacion03@fantasticachina.com",
    datosObligatorios: ["nombres", "pasaporte", "vuelos", "dieta", "necesidades"], zonaHoraria: "Asia/Shanghai" },
  { proveedorId: "exotic-escapes", canalReserva: "correo", correoReservas: "spain@exoticescapes.co.in", plazoHoras: 48,
    datosObligatorios: ["nombres", "pasaporte", "habitaciones", "regimen", "vuelos"], zonaHoraria: "Asia/Kolkata" },
  { proveedorId: "destino-colombia", canalReserva: "correo", correoReservas: "reservas5@destinocolombia.com",
    correoGrupos: { desde: 21, correo: "grupos2@destinocolombia.com" },
    datosObligatorios: ["nombres", "documento", "fechas"], zonaHoraria: "America/Bogota" },
  { proveedorId: "inca-world-peru", canalReserva: "correo", correoReservas: "centralincaworldtravel@gmail.com",
    datosObligatorios: ["nombres", "pasaporte", "fechas"], zonaHoraria: "America/Lima" },
  { proveedorId: "jordan-experience", canalReserva: "correo", correoReservas: "sales2@jordanexperience.com",
    copiasReservas: ["sales4@jordanexperience.com"], datosObligatorios: ["nombres", "pasaporte", "vuelos"], zonaHoraria: "Asia/Amman" },
  { proveedorId: "turismo-asiatico", canalReserva: "correo", correoReservas: "reservas@turismoasiatico.com",
    datosObligatorios: ["nombres", "pasaporte", "vuelos"] },
  // Portal (hasta su API): en lugar de correo, tarea al panel y WhatsApp al PO con los datos listos (PR 3).
  { proveedorId: "extime-travel", canalReserva: "portal", idioma: "en", datosObligatorios: ["nombres", "pasaporte", "vuelos", "recogida"], zonaHoraria: "Europe/Paris" },
  { proveedorId: "big-bus-tours", canalReserva: "portal", idioma: "en", datosObligatorios: ["nombres", "contacto"], zonaHoraria: "Europe/London" },
];

// REQ-11260: la lista validada; todas apagadas y sin cobro automático, pase lo que pase en ENTRADAS.
export const CONFIG_RESERVA_INICIAL: ConfigReserva[] = ENTRADAS.map((e) =>
  ConfigReservaSchema.parse({ ...e, reservaModo: "apagado", cobroAuto: false, aprobadasPrevias: 0 }),
);

const q = (v: string | number | null): string => (v === null ? "NULL" : typeof v === "number" ? String(v) : `'${v.replace(/'/g, "''")}'`);

/**
 * REQ-11260: SQL para cargar la config en "Proveedor" (columnas de la 0041). Solo UPDATE por id: no crea proveedores
 * ni toca reservaModo, aprobadasPrevias ni cobroAuto (siguen con su valor; por omisión, apagados). No se corre en este PR.
 */
export function sqlConfigInicial(lista: ConfigReserva[], ahora: string): string {
  return lista.map((c) => {
    const sets: [string, string | number | null][] = [
      ["canalReserva", c.canalReserva], ["correoReservas", c.correoReservas], ["correoGrupos", c.correoGrupos ? JSON.stringify(c.correoGrupos) : null],
      ["copiasReservas", JSON.stringify(c.copiasReservas)], ["datosObligatorios", JSON.stringify(c.datosObligatorios)],
      ["plazoHoras", c.plazoHoras], ["updatedAt", ahora],
    ];
    return `UPDATE "Proveedor" SET ${sets.map(([k, v]) => `"${k}"=${q(v)}`).join(", ")} WHERE "id"=${q(c.proveedorId)};`;
  }).join("\n");
}
