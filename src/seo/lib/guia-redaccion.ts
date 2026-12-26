/**
 * REQ-11757: las reglas de docs/linea-comunicacion.md que se pueden revisar solas. Puro. Lo demás (el viajero como
 * héroe, valor primero, resultados) lo juzga quien redacta.
 */
const REGLAS: [string, RegExp][] = [
  ["urgencia", /última oportunidad|solo (por )?hoy|quedan (solo )?\d+|no te lo (puedes )?pierdas|date prisa|last chance|only today|hurry/i],
  ["gratis", /(tours?|experiencias?|recorridos?|paseos?|visitas?) (totalmente )?(gratis|gratuit[oa]s?)\b/i], // «cancelación gratis» sí (REQ de «Free tour»)
  ["descuento", /descuento|rebaja|discount|\d+ ?% ?(off|dto)|antes y ahora/i],
  ["inflado", /increíble|\bamazing\b|el mejor|los mejores|the best|(?<!\p{L})(?:incrível|incríveis|o melhor|os melhores|incroyables?|le meilleur|les meilleurs|incredibil[ei]|il migliore|i migliori|unglaublich(?:e[nrms]?)?|der beste|die besten)(?!\p{L})|(?<!no está |not )(?<![\p{L}])(garantizad[oa]s?|guaranteed)(?![\p{L}])/iu],
];

export function revisarTexto(texto: string): string[] {
  return REGLAS.filter(([, r]) => r.test(texto)).map(([nombre]) => nombre);
}
