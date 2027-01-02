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

// REQ-12545: hoy son 35.6 M; el tope es el criterio firmado (45 MB a 1 byte por carácter).
export const TOPE_CARACTERES = 45_000_000;

/** REQ-12545: motivos para no publicar el paquete; vacío = pasa. */
export function revisarPaquete(codigo: string): string[] {
  const anchos = codigo.match(/[\u0100-\uffff]/g)?.length ?? 0;
  return [
    ...(anchos ? [`El paquete tiene ${anchos} caracteres de 2 bytes: ocuparía el doble en memoria.`] : []),
    ...(codigo.length > TOPE_CARACTERES ? [`El paquete mide ${codigo.length} caracteres, sobre el tope de ${TOPE_CARACTERES}.`] : []),
  ];
}
