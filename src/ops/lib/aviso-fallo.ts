/** REQ-11055: texto del aviso al PO cuando un workflow de datos falla (antes solo quedaba `exit(1)` en Actions). */
// REQ-11055
export function avisoFalloWorkflow(p: { proceso: string; repo?: string; runId?: string; server?: string }): { asunto: string; texto: string } {
  const enlace = p.repo && p.runId ? `${p.server ?? "https://github.com"}/${p.repo}/actions/runs/${p.runId}` : null;
  return {
    asunto: `Falló: ${p.proceso}`,
    texto: [
      `${p.proceso} no terminó.`,
      "El sitio sigue mostrando el catálogo anterior; nada se borró.",
      enlace ? `Detalle de la corrida: ${enlace}` : "Revisa la corrida en GitHub Actions.",
    ].join("\n"),
  };
}
