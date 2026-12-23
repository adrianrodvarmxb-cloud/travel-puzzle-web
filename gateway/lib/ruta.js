// REQ-12235: la ruta sale del texto, sin `new URL` («//» se leía como otro servidor y tumbaba el proceso).
// cPanel puede montar la app bajo una ruta (p. ej. /pasarela); solo cuenta el final.
export function rutaDe(url) {
  return String(url ?? "").split(/[?#]/)[0].replace(/\/+$/, "").replace(/^.*(\/health|\/freetour|\/tangol)$/, "$1");
}
