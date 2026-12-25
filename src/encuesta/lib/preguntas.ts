/** REQ-11905: preguntas y validación de la encuesta de viajes 2027. Puro: lo usan la página y la API. */
import { z } from "zod";

export const ENCUESTA = "viajes-2027";

export interface Opcion { id: string; texto: string; termina?: true; sola?: true }
export interface Pregunta { id: string; texto: string; max: number; opciones: Opcion[]; lista?: true }

const ESTADOS = ["Aguascalientes", "Baja California", "Baja California Sur", "Campeche", "Chiapas", "Chihuahua", "Ciudad de México", "Coahuila", "Colima", "Durango", "Estado de México", "Guanajuato", "Guerrero", "Hidalgo", "Jalisco", "Michoacán", "Morelos", "Nayarit", "Nuevo León", "Oaxaca", "Puebla", "Querétaro", "Quintana Roo", "San Luis Potosí", "Sinaloa", "Sonora", "Tabasco", "Tamaulipas", "Tlaxcala", "Veracruz", "Yucatán", "Zacatecas"];
const slug = (s: string) => s.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/[^a-z0-9]+/g, "-");
const ops = (...textos: string[]): Opcion[] => textos.map((texto) => ({ id: slug(texto), texto }));

export const PASOS: { titulo: string; preguntas: Pregunta[] }[] = [
  { titulo: "Sobre ti", preguntas: [
    { id: "pais", texto: "¿Vives en México?", max: 1, opciones: [{ id: "si", texto: "Sí" }, { id: "no", texto: "No", termina: true }] },
    { id: "edad", texto: "¿Qué edad tienes?", max: 1, opciones: [{ id: "menor", texto: "Menos de 18", termina: true }, ...ops("18 a 24", "25 a 34", "35 a 44", "45 a 54", "55 a 64", "65 o más")] },
    { id: "estado", texto: "¿En qué estado vives?", max: 1, lista: true, opciones: ops(...ESTADOS) },
  ] },
  { titulo: "Tu viaje", preguntas: [
    { id: "viajes", texto: "¿Cuántos viajes de placer piensas hacer en 2027?", max: 1, opciones: ops("Ninguno", "1", "2", "3 o más", "Aún no sé") },
    { id: "destinos", texto: "¿A dónde te gustaría ir en 2027?", max: 3, opciones: ops("México", "Estados Unidos o Canadá", "Centroamérica o el Caribe", "Sudamérica", "Europa", "Asia", "África o Medio Oriente", "Oceanía").concat({ id: "aun-no-se", texto: "Aún no sé", sola: true }) },
    { id: "compania", texto: "¿Con quién viajarías?", max: 1, opciones: ops("Solo o sola", "En pareja", "Con hijos", "Con otros familiares", "Con amistades", "En grupo organizado") },
    { id: "experiencias", texto: "¿Qué quieres vivir en ese viaje?", max: 3, opciones: ops("Comida local", "Naturaleza y animales", "Historia y museos", "Playa", "Vida nocturna", "Fiestas y tradiciones", "Aventura", "Descanso") },
  ] },
  { titulo: "Cómo lo planeas", preguntas: [
    { id: "ideas", texto: "¿Dónde buscas ideas para viajar?", max: 3, opciones: ops("Google", "Instagram", "TikTok", "YouTube", "Un asistente de IA", "Familia y amistades", "Agencia de viajes", "Blogs y revistas") },
    { id: "freno", texto: "¿Qué es lo que más te frena para reservar?", max: 1, opciones: ops("El precio total", "No entender qué incluye", "Miedo a un fraude", "La visa o el pasaporte", "El idioma", "Falta de tiempo para organizar", "Nada en especial") },
    { id: "anticipacion", texto: "¿Con cuánto tiempo reservas tus tours?", max: 1, opciones: ops("Antes de comprar el vuelo", "Entre el vuelo y un mes antes", "En el último mes", "Ya en el destino", "No reservo tours") },
  ] },
];

export const PREGUNTAS = PASOS.flatMap((p) => p.preguntas);

export type Respuestas = Record<string, string[]>;

/** Preguntas del paso sin contestar. */
export const faltantes = (paso: number, r: Respuestas): string[] => PASOS[paso].preguntas.filter((p) => !r[p.id]?.length).map((p) => p.id);

/** true si vive fuera de México o es menor de edad: la encuesta termina y no se guarda nada. */
export const termina = (r: Respuestas): boolean => PREGUNTAS.some((p) => p.opciones.some((o) => o.termina && r[p.id]?.includes(o.id)));

const sola = (p: Pregunta, id: string) => p.opciones.some((o) => o.sola && o.id === id);

/** Marca o quita una opción respetando el máximo. Con una sola respuesta, o con «Aún no sé», la nueva reemplaza a las anteriores. */
export function elegir(p: Pregunta, actual: string[] = [], id: string): string[] {
  if (p.max === 1) return [id];
  if (actual.includes(id)) return actual.filter((x) => x !== id);
  if (sola(p, id)) return [id];
  const resto = actual.filter((x) => !sola(p, x));
  return resto.length < p.max ? [...resto, id] : actual;
}

const campo = (p: Pregunta) => {
  const validas = new Set(p.opciones.filter((o) => !o.termina).map((o) => o.id));
  return z.array(z.string()).min(1).max(p.max).refine((v) => new Set(v).size === v.length && v.every((x) => validas.has(x)) && (v.length === 1 || !v.some((x) => sola(p, x))));
};

// REQ-11905: lo que acepta la API. Las opciones que terminan la encuesta no se aceptan.
export const envioSchema = z.object({
  id: z.uuid(),
  origen: z.string().regex(/^[a-z0-9_-]{1,30}$/).catch("directo"),
  respuestas: z.strictObject(Object.fromEntries(PREGUNTAS.map((p) => [p.id, campo(p)]))),
});
export type Envio = z.infer<typeof envioSchema>;
