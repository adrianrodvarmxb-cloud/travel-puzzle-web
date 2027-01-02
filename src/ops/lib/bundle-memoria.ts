/**
 * REQ-12545: V8 guarda el código fuente en 1 byte por carácter, o en 2 si hay uno solo
 * arriba de U+00FF. Escaparlos a \uXXXX baja el código del Worker a la mitad.
 */
export function compactarCodigo(codigo: string): string {
  return codigo
    .replace(/^\ufeff/, "")
    // Con un número impar de barras delante, la última ya escapaba al carácter y sobra.
    .replace(/(\\*)([\u0100-\uffff])/g, (_, barras: string, c: string) =>
      `${barras.slice(barras.length % 2)}\\u${c.charCodeAt(0).toString(16).padStart(4, "0")}`,
    );
}
