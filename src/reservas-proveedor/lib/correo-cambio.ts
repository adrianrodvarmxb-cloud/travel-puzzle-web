/** Puro · REQ-12533: ¿el proveedor habla de mover o cancelar una reserva ya confirmada? Solo decide si avisar al equipo. */
import { textoPropio } from "./respuesta";

const CAMBIO = /\b(resched\w*|postpon\w*|cancel\w*|reprogram\w*|reagend\w*|aplaz\w*|pospon\w*|suspend\w*|(new|another|different) (date|time)|(nueva|otra) (fecha|hora)|chang\w+ (the |of )?(date|time)|(date|time) (has )?chang\w+|cambi\w+ (de )?(la )?(fecha|hora))\b/i;

// shortcut: palabras en inglés y español; agregar otro idioma cuando un proveedor conteste en él.
export const pareceCambio = (texto: string): boolean => CAMBIO.test(textoPropio(texto));
