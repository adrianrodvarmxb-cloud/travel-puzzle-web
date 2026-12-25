/** REQ-11907: invitación a la encuesta. Textos e imagen aprobados por el PO (tarjetas del 23-12-2026, 05:01 y 05:24 UTC); no cambiarlos sin su OK. */
import type { PiezaSuelta } from "../run";
import type { RedName, RedesConfig } from "./api";

const CREDITO = "Foto: Gabriella Clare Marino / Unsplash";

export function piezaEncuesta(sitio: string): PiezaSuelta {
  const url = `${sitio}/encuesta`;
  return {
    url, imagen: `${sitio}/encuesta/invitacion.jpg`,
    titulo: "¿Cómo quieres viajar en 2027?",
    resumen: "Diez preguntas anónimas, unos tres minutos.",
    alt: "Invitación a la encuesta de viajes 2027 de Travel Puzzle",
    textos: {
      facebook: `¿Cómo quieres viajar en 2027?

Estamos preparando un informe sobre cómo planean sus viajes las personas que viven en México: a dónde quieren ir, con quién y qué les frena para reservar.

Son diez preguntas y toma unos tres minutos. Es anónima: no pedimos nombre, correo ni teléfono. Cuando esté el informe, lo publicamos aquí con el número de personas que respondieron.

Contesta aquí: ${url}?utm_source=facebook

${CREDITO}`,
      instagram: `¿Cómo quieres viajar en 2027?

Playa, comida local, museos o descanso. Cuéntanos a dónde irías y qué te frena para reservar.

Diez preguntas, unos tres minutos, sin nombre ni correo. El enlace está en nuestro perfil.

${CREDITO}`,
      linkedin: `¿Qué frena a los viajeros mexicanos para reservar?

En Travel Puzzle queremos responderlo con datos propios. Abrimos una encuesta anónima de diez preguntas para personas de 18 años o más que viven en México. Pregunta por destinos, compañía, dónde buscan ideas y con cuánto tiempo reservan.

Publicaremos los resultados con el número de respuestas y la forma en que se hizo, para que cualquiera pueda consultarlos.

Contéstala y compártela con tu equipo: ${url}?utm_source=linkedin

${CREDITO}`,
    },
  };
}

/** Solo las redes pedidas publican; las demás quedan «manual» (Instagram espera a que el enlace esté en el perfil). */
export function soloRedes(config: RedesConfig, pedidas: string): RedesConfig {
  const si = new Set(pedidas.split(",").map((r) => r.trim()));
  const out = { ...config };
  for (const red of Object.keys(out) as RedName[]) if (!si.has(red)) Object.assign(out, { [red]: { mode: "manual", motivo: "no se pidió en esta corrida" } });
  return out;
}
