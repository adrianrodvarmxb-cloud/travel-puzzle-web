/** I/O · REQ-11252: arma y manda el aviso al PO por tarjeta retenida. Dependencias por parámetro. */
import { buildHeldPOAviso, type HeldPOInput } from "./lib/held-po";

export interface HeldPODeps {
  adminUrl: string;
  /** Solicitud con su viaje y proveedor; null si no existe. */
  loadRequest(requestId: string): Promise<Omit<HeldPOInput, "centavos" | "heldAt" | "adminUrl"> | null>;
  avisar(asunto: string, texto: string): Promise<unknown>;
}

// REQ-11252
export async function avisarPORetencion(held: { requestId: string; amountCentavos: number; heldAt: Date }, d: HeldPODeps): Promise<boolean> {
  const req = await d.loadRequest(held.requestId);
  if (!req) return false;
  const { asunto, texto } = buildHeldPOAviso({ ...req, centavos: held.amountCentavos, heldAt: held.heldAt, adminUrl: d.adminUrl });
  await d.avisar(asunto, texto);
  return true;
}
