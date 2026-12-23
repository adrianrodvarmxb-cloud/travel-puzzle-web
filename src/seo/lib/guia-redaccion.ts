/**
 * REQ-11757: las reglas de docs/linea-comunicacion.md que se pueden revisar solas. Puro. Lo demás (el viajero como
 * héroe, valor primero, resultados) lo juzga quien redacta.
 */
const REGLAS: [string, RegExp][] = [
  ["urgencia", /última oportunidad|solo (por )?hoy|quedan (solo )?\d+|no te lo (puedes )?pierdas|date prisa|last chance|only today|hurry/i],
  ["gratis", /(tours?|experiencias?|recorridos?|paseos?|visitas?) (totalmente )?(gratis|gratuit[oa]s?)\b/i], // «cancelación gratis» sí (REQ de «Free tour»)
  ["descuento", /descuento|rebaja|discount|\d+ ?% ?(off|dto)|antes y ahora/i],
  ["inflado", /increíble|\bamazing\b|el mejor|los mejores|the best|incrível|o melhor|os melhores|incroyable|le meilleur|les meilleurs|incredibile|il migliore|i migliori|unglaublich|der beste|die besten|(?<!no está |not )(?<![\p{L}])(garantizad[oa]s?|guaranteed)(?![\p{L}])/iu],
];

export function revisarTexto(texto: string): string[] {
  return REGLAS.filter(([, r]) => r.test(texto)).map(([nombre]) => nombre);
}
