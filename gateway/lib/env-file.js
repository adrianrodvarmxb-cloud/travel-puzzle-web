// Archivos de variables de la pasarela (sin red): `.env` (local, no se sube) y `banderas.env` (en el repo, solo banderas
// no secretas). Ninguno pisa una variable ya definida en cPanel.
// REQ-11315
export function leerArchivoEnv(text) {
  const out = {};
  for (const line of String(text ?? "").split(/\r?\n/)) {
    const m = line.match(/^\s*([A-Z0-9_]+)\s*=\s*(.*?)\s*$/);
    if (m) out[m[1]] = m[2].replace(/^["']|["']$/g, "");
  }
  return out;
}

// REQ-11315: aplica sobre `env` solo las claves que aún no existen; devuelve las que puso.
export function aplicarEnv(env, text) {
  const puestas = [];
  for (const [k, v] of Object.entries(leerArchivoEnv(text))) {
    if (env[k] === undefined) { env[k] = v; puestas.push(k); }
  }
  return puestas;
}
