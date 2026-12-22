/**
 * REQ-11728 · Lo que el viajero ya eligió en el formulario de la ficha (boleto, fecha, personas y adicionales), para que
 * «Agregar a mi viaje» no se lo pida otra vez. Solo se escribe en el navegador (efecto de React), nunca en el servidor.
 */
export interface EleccionFicha { date: string; optionId: string; adults: number; children: number; addonIds: string[] }

let actual: EleccionFicha | null = null;

// REQ-11728
export const guardarEleccion = (e: EleccionFicha | null) => { actual = e; };
export const leerEleccion = () => actual;
