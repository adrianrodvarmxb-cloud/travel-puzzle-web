/**
 * REQ-10802: huella del texto en español del que salió cada traducción. Puro.
 * Si el español cambia y la traducción no se rehízo, la huella ya no coincide y el sitio muestra el español (el que manda).
 */
// REQ-10802
export function huella(texto: string): string {
  let h = 0x811c9dc5;
  for (let i = 0; i < texto.length; i++) {
    h ^= texto.charCodeAt(i);
    h = Math.imul(h, 0x01000193) >>> 0;
  }
  return h.toString(16).padStart(8, "0");
}
