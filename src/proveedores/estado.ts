// I/O · REQ-11289: «estado <proveedor>» que Adri le escribe a Mila por WhatsApp. Lee proveedores, su último mensaje y los
// borradores pendientes (repos por parámetro) y arma el resumen con la lógica pura de ./lib/estado.
import { buscarProveedor, leerComandoEstado, textoEstado } from "./lib/estado";
import { loQuePide } from "./lib/aviso-respuesta";
import type { ProveedoresRepo } from "./repository";
import type { BorradoresRepo } from "./borrador-repo";

export interface DepsEstado {
  repo: Pick<ProveedoresRepo, "todos" | "ultimoMensaje">;
  /** Sin la bandeja de borradores (PROVEEDORES_BORRADORES_ON apagada) el resumen sale sin borradores. */
  borradores?: Pick<BorradoresRepo, "porEstado">;
  hoy: string;
  /** REQ-12268 */
  traducir?: (texto: string) => Promise<string>;
}

/** REQ-11289: devuelve el texto que Mila le contesta a Adri. Solo lectura: no cambia nada. */
export async function estadoPorWhatsApp(texto: string, deps: DepsEstado): Promise<{ ok: boolean; respuesta: string }> {
  const consulta = leerComandoEstado(texto);
  if (!consulta) return { ok: false, respuesta: "Escribe «estado <proveedor>», por ejemplo «estado Exotic»." };
  const hallado = buscarProveedor(await deps.repo.todos(), consulta);
  if (!hallado.ok) return { ok: false, respuesta: hallado.respuesta };
  const p = hallado.proveedor;
  const [ultimo, borradores] = await Promise.all([deps.repo.ultimoMensaje(p.id), deps.borradores ? deps.borradores.porEstado(["programado"]) : Promise.resolve([])]);
  const citado = ultimo && deps.traducir ? { ...ultimo, resumen: await deps.traducir(loQuePide(ultimo.resumen.replace(/^\[gmail\]\s*/, ""))) } : ultimo; // REQ-12268
  return { ok: true, respuesta: textoEstado({ proveedor: p, ultimo: citado ?? undefined, borradores, hoy: deps.hoy }) };
}
