/** REQ-255: fecha legible sin Intl ni Date (render determinista, INC-001). Puro. */
const ES = ["enero", "febrero", "marzo", "abril", "mayo", "junio", "julio", "agosto", "septiembre", "octubre", "noviembre", "diciembre"];
const EN = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];

// REQ-11520
const PT = ["janeiro", "fevereiro", "março", "abril", "maio", "junho", "julho", "agosto", "setembro", "outubro", "novembro", "dezembro"];
const FR = ["janvier", "février", "mars", "avril", "mai", "juin", "juillet", "août", "septembre", "octobre", "novembre", "décembre"];
const DE = ["Januar", "Februar", "März", "April", "Mai", "Juni", "Juli", "August", "September", "Oktober", "November", "Dezember"];
const IT = ["gennaio", "febbraio", "marzo", "aprile", "maggio", "giugno", "luglio", "agosto", "settembre", "ottobre", "novembre", "dicembre"];

export function formatDate(iso: string, lang: string): string {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(iso);
  if (!m) return iso;
  const [y, mo, d] = [m[1], Number(m[2]), Number(m[3])];
  if (lang === "es") return `${d} de ${ES[mo - 1]} de ${y}`;
  if (lang === "pt") return `${d} de ${PT[mo - 1]} de ${y}`;
  if (lang === "fr") return `${d === 1 ? "1er" : d} ${FR[mo - 1]} ${y}`;
  if (lang === "de") return `${d}. ${DE[mo - 1]} ${y}`;
  if (lang === "it") return `${d === 1 ? "1º" : d} ${IT[mo - 1]} ${y}`;
  return `${EN[mo - 1]} ${d}, ${y}`;
}
