// I/O · REQ-10684, REQ-10678, REQ-10885 (plan REQ-10886, PR 2): cambios de proveedores sin API. Todo por parámetro.
// Nada de aquí le escribe al proveedor (eso es el PR 4, como borrador). Los avisos van solo a Adri y Claudia.
import { filtrarAlcance, leerLista, type Cambio, type Ignorado } from "./lib/cambios-lista";
import { codigoCambio, decidirCambio, referencia, textoAplicado, textoAutorizado, textoDetenido, textoRevertido, textoSolicitud } from "./lib/cambios-regla";
import { aplicarPlan, planPrecios, yaRige, type CambioPrecio } from "./lib/tarifas";
import type { DepsTarifa } from "./tarifa";
import type { CambiosRepo, FilaCambio } from "./cambios-repo";

export interface DepsCambios extends Pick<DepsTarifa, "hoy" | "log"> {
  repo: CambiosRepo;
  proveedor: (id: string) => Promise<{ id: string; nombre: string } | null>;
  viaje: NonNullable<DepsTarifa["viaje"]>;
  guardarViaje: NonNullable<DepsTarifa["guardarViaje"]>;
  /** A los números y correos de Adri y Claudia (REQ-11234). Si falla, el aviso queda pendiente y sale en la siguiente vuelta. */
  avisar: (texto: string) => Promise<unknown>;
  hash: (texto: string) => Promise<string>;
}
export type ResultadoLista = { ok: true; recibidos: number; repetidos: number; ignorados: Ignorado[] } | { ok: false; motivos: string[] };
export type ResultadoCambio = { ok: true; estado: FilaCambio["estado"] } | { ok: false; motivo: string };

const textoDe = (c: Cambio) => (c.tipo === "precio" ? "" : c.tipo === "vigencia" ? `Del ${c.temporada.desde} al ${c.temporada.hasta}.${c.texto ? ` ${c.texto}` : ""}` : c.texto);
const preciosDe = (f: FilaCambio): CambioPrecio[] => (f.precios ? JSON.parse(f.precios) : []);

/** Guarda cada cambio con su origen y lo que toca hacer. No aplica ni avisa; un cambio que ya entró no se repite. */
// REQ-10885, REQ-10678
export async function recibirLista(raw: string, deps: DepsCambios): Promise<ResultadoLista> {
  const l = leerLista(raw);
  if (!l.ok) return l;
  const hash = await deps.hash(raw);
  const { dentro, ignorados } = filtrarAlcance(l.lista);
  let recibidos = 0, repetidos = 0;
  for (const c of dentro) {
    if (await deps.repo.existe(c.id)) { repetidos++; continue; }
    const p = await deps.proveedor(c.proveedor);
    if (!p) { ignorados.push({ id: c.id, proveedor: c.proveedor, motivo: "el proveedor no está en el directorio" }); continue; }
    const ref = c.tipo === "precio" ? referencia(await deps.repo.delProveedor(p.id), { ...c, moneda: c.neto.moneda }) : { vigente: null, tripId: null, optionId: null };
    const d = decidirCambio(c, ref);
    const precio = c.tipo === "precio" ? c : null;
    const f = {
      id: c.id, proveedorId: p.id, tipo: c.tipo, producto: c.producto, texto: textoDe(c), concepto: precio?.concepto ?? null, nombre: precio?.nombre ?? null,
      netoAntes: d.netoAntes, netoNuevo: precio?.neto.monto ?? null, moneda: precio?.neto.moneda ?? null, desde: precio?.desde ?? null, estado: d.estado, motivo: d.motivo,
      tripId: ref.tripId, optionId: ref.optionId, precios: null, autorizadoPor: null, aplicadoEn: null,
      origen: JSON.stringify({ archivo: l.lista.origen, fecha: l.lista.generadoEn, hash, fuente: c.fuente }), createdAt: deps.hoy,
    };
    await deps.repo.crear(f, (x) => (x.estado === "por_autorizar" ? textoSolicitud(x, p.nombre) : null));
    await deps.repo.anotar(c.id, "recibido", "Mila", [d.estado, d.motivo].filter(Boolean).join(": "), deps.hoy);
    recibidos++;
  }
  for (const i of ignorados) await deps.repo.anotar(i.id, "ignorado", "Mila", `${i.proveedor}: ${i.motivo}`, deps.hoy);
  return { ok: true, recibidos, repetidos, ignorados };
}

const nombreDe = async (f: FilaCambio, deps: DepsCambios) => (await deps.proveedor(f.proveedorId))?.nombre ?? f.proveedorId;

async function detener(f: FilaCambio, motivo: string, deps: DepsCambios): Promise<ResultadoCambio> {
  await deps.repo.guardar(f.id, { estado: "propuesta", motivo, precios: null, avisoPendiente: textoDetenido(f, await nombreDe(f, deps), motivo) }, deps.hoy);
  await deps.repo.anotar(f.id, "detenido", "Mila", motivo, deps.hoy);
  return { ok: false, motivo };
}

async function aplicarUno(f: FilaCambio, deps: DepsCambios): Promise<ResultadoCambio> {
  if (!f.tripId || !f.optionId || !f.concepto || !f.netoAntes || !f.netoNuevo) return detener(f, "faltan datos para calcular el precio", deps);
  const v = await deps.viaje(f.tripId);
  if (!v) return detener(f, "no encontré el viaje", deps);
  if (!f.precios) {
    // Otro cambio pudo aplicarse desde que llegó este: se vuelve a comparar con el neto vigente.
    const { vigente } = referencia(await deps.repo.delProveedor(f.proveedorId), f);
    if (vigente && Math.abs(vigente - f.netoAntes) > 0.005) return detener(f, "el neto anterior no coincide con el último aplicado", deps);
    const plan = planPrecios(v, f.optionId, [{ concepto: f.concepto, nombre: f.nombre ?? undefined, netoAntes: f.netoAntes, netoNuevo: f.netoNuevo }], f.moneda);
    if (!plan.ok) return detener(f, plan.motivo, deps);
    // Se guarda antes de tocar el viaje: si algo se corta, la siguiente vuelta no calcula sobre un precio ya cambiado.
    f = { ...f, precios: JSON.stringify(plan.cambios) };
    await deps.repo.guardar(f.id, { precios: f.precios }, deps.hoy);
  }
  const r = aplicarPlan(v, f.optionId!, preciosDe(f));
  if (!r.ok) return detener(f, r.motivo, deps);
  if (!r.yaAplicado) await deps.guardarViaje(f.tripId!, r.viaje);
  await deps.repo.guardar(f.id, { estado: "aplicado", aplicadoEn: deps.hoy, avisoPendiente: textoAplicado(f, await nombreDe(f, deps), preciosDe(f)) }, deps.hoy);
  await deps.repo.anotar(f.id, "aplicado", f.autorizadoPor ?? "Mila", "", deps.hoy);
  return { ok: true, estado: "aplicado" };
}

async function mandarAvisos(deps: DepsCambios, errores: string[]) {
  for (const f of await deps.repo.conAviso()) {
    try {
      await deps.avisar(f.avisoPendiente!);
      await deps.repo.guardar(f.id, { avisoPendiente: null }, deps.hoy);
    } catch (e) { errores.push(`${codigoCambio(f.numero)}: no salió el aviso (${(e as Error).message})`); }
  }
}

/** Al recibir la lista y en la revisión de cada hora: aplica lo que ya rige y manda los avisos y solicitudes pendientes. */
// REQ-10684
export async function aplicarCambios(deps: DepsCambios): Promise<{ aplicados: number; errores: string[] }> {
  const out = { aplicados: 0, errores: [] as string[] };
  for (const f of await deps.repo.porEstado("por_aplicar")) {
    if (!f.desde || !yaRige(f.desde, deps.hoy)) continue;
    // Un cambio que falla no detiene a los demás; sigue «por aplicar» y se reintenta en la siguiente vuelta.
    const r = await aplicarUno(f, deps).catch((e: Error): ResultadoCambio => ({ ok: false, motivo: e.message }));
    if (r.ok) out.aplicados++;
    else out.errores.push(`${codigoCambio(f.numero)}: ${r.motivo}`);
  }
  await mandarAvisos(deps, out.errores);
  return out;
}

/** Adri o Claudia autoriza un cambio de más de 20 %; el aviso va a los dos, así se entera el otro. */
// REQ-10684
export async function autorizarCambio(numero: number, quien: string, deps: DepsCambios): Promise<ResultadoCambio> {
  const f = await deps.repo.porNumero(numero);
  if (!f) return { ok: false, motivo: "no existe ese cambio" };
  if (f.estado !== "por_autorizar") return { ok: false, motivo: `el cambio está «${f.estado}»` };
  const a = { ...f, estado: "por_aplicar" as const, autorizadoPor: quien };
  await deps.repo.guardar(f.id, { estado: a.estado, autorizadoPor: quien, motivo: "", avisoPendiente: textoAutorizado(a, await nombreDe(f, deps)) }, deps.hoy);
  await deps.repo.anotar(f.id, "autorizado", quien, "", deps.hoy);
  const r: ResultadoCambio = f.desde && yaRige(f.desde, deps.hoy) ? await aplicarUno(a, deps) : { ok: true, estado: "por_aplicar" };
  await avisarYRegistrar(deps);
  return r;
}

/** Regresa el precio anterior en un paso. Si alguien ya cambió ese precio, no lo toca y lo dice. */
// REQ-10678
export async function revertirCambio(numero: number, quien: string, deps: DepsCambios): Promise<ResultadoCambio> {
  const f = await deps.repo.porNumero(numero);
  if (!f) return { ok: false, motivo: "no existe ese cambio" };
  if (f.estado !== "aplicado" || !f.tripId || !f.optionId) return { ok: false, motivo: `el cambio está «${f.estado}»` };
  const v = await deps.viaje(f.tripId);
  if (!v) return { ok: false, motivo: "no encontré el viaje" };
  const regreso = preciosDe(f).map((c) => ({ ...c, antes: c.despues, despues: c.antes }));
  const r = aplicarPlan(v, f.optionId, regreso);
  if (!r.ok) return r;
  if (!r.yaAplicado) await deps.guardarViaje(f.tripId, r.viaje);
  await deps.repo.guardar(f.id, { estado: "revertido", avisoPendiente: textoRevertido(f, await nombreDe(f, deps), quien, regreso) }, deps.hoy);
  await deps.repo.anotar(f.id, "revertido", quien, "", deps.hoy);
  await avisarYRegistrar(deps);
  return { ok: true, estado: "revertido" };
}

async function avisarYRegistrar(deps: DepsCambios) {
  const errores: string[] = [];
  await mandarAvisos(deps, errores);
  for (const e of errores) deps.log?.(`[cambios] ${e}`);
}
