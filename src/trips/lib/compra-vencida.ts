/**
 * REQ-11963: tarifa con «comprar hasta el <fecha>» ya pasada. Mientras el proveedor no confirme otra, el viaje
 * queda «a cotizar»: sin precios que mostrar ni cobrar. Vale para cualquier proveedor. Puro.
 */
const MESES = ["enero", "febrero", "marzo", "abril", "mayo", "junio", "julio", "agosto", "septiembre", "octubre", "noviembre", "diciembre"];

export function compraVencida(texto: string | null | undefined, hoy: Date): boolean {
  const m = /comprar hasta el (\d{1,2}) de ([a-z]+) de (\d{4})/i.exec(texto ?? "");
  const mes = m ? MESES.indexOf(m[2].toLowerCase()) : -1;
  if (!m || mes < 0) return false;
  const limite = `${m[3]}-${String(mes + 1).padStart(2, "0")}-${m[1].padStart(2, "0")}`;
  return hoy.toLocaleDateString("en-CA", { timeZone: "America/Mexico_City" }) > limite;
}

type Opcion = { adult: number | null; child: number | null; infant: number | null };

// REQ-11963
export function sinPrecioVencido<T extends { importantInfo?: string | null; priceFrom?: number | null; priceNote?: string | null; options?: Opcion[]; extras?: { price: number | null }[] }>(t: T, hoy: Date = new Date()): T {
  if (!compraVencida(t.importantInfo, hoy)) return t;
  return {
    ...t,
    priceFrom: null,
    priceNote: "",
    importantInfo: t.importantInfo!.split("\n").filter((l) => !/comprar hasta|\d\s*USD|USD\s*\$?\d/i.test(l)).join("\n"),
    ...(t.options && { options: t.options.map((o) => ({ ...o, adult: null, child: null, infant: null })) }),
    ...(t.extras && { extras: t.extras.filter((e) => !e.price) }),
  };
}
