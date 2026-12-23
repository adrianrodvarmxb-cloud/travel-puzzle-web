import { checkProviderMessage } from "./provider-message";

// REQ-12273: la prueba en vivo de mensajes solo puede tocar reservas del tour de prueba de Mpika (6782).
export function validarPrueba(p: { accion: string; ref: string; texto?: string }): string | null {
  if (p.accion !== "leer" && p.accion !== "enviar") return "acción no permitida (leer o enviar)";
  if (!/^6782-[0-9-]{1,40}$/.test(p.ref)) return "solo reservas del tour de prueba 6782";
  if (p.accion === "enviar" && !checkProviderMessage(p.texto).ok) return "texto vacío, con enlace o muy largo";
  return null;
}
