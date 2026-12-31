// REQ-11996: hubo errores y no salió nada bien; la corrida debe marcarse como fallida.
export const falloTotal = (logrados: number, errores: readonly unknown[]): boolean => errores.length > 0 && logrados === 0;

// REQ-11996: en Gmail «nada guardado» es normal si no había nada de un proveedor; rojo solo si no se leyó nada o falló todo lo enviado.
export const falloGmail = (r: { hilos: number; registrados: number; historicos: number; noGuardados: number; errores: readonly unknown[] }): boolean =>
  r.errores.length > 0 && (r.hilos === 0 || (r.noGuardados > 0 && r.registrados + r.historicos === 0));
