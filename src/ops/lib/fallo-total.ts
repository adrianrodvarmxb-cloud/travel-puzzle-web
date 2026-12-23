// REQ-11996: hubo errores y no salió nada bien; la corrida debe marcarse como fallida.
export const falloTotal = (logrados: number, errores: readonly unknown[]): boolean => errores.length > 0 && logrados === 0;
