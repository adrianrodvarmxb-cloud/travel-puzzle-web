// REQ-10934: recorridos de compra que se prueban en preview. Cada paso es un enlace que se sigue; nunca se envía un
// formulario (el preview comparte la base de producción: nada se solicita ni se cobra). Faltan FREETOUR, viaje y Big Bus.
export const RECORRIDOS = [
  { nombre: "tangol", inicio: "/reservar/minitrekking-glaciar-perito-moreno", pasos: ["[data-calendario] a[href]", "[data-opcion] a", "a[data-siguiente]"] },
];
