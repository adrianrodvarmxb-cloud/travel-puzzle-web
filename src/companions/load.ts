/**
 * REQ-121: ciudades donde opera un proveedor de complementos, leídas del gestor de viajes
 * (viajes publicados de su agencia; REQ-147: un borrador u oculto no anuncia su ciudad).
 * Solo lectura; la base se inyecta. Si falla, lista vacía (la tarjeta cae a WhatsApp).
 */
export interface TripCitiesDb {
  trip: {
    findMany(args: {
      where: { agency: { name: { contains: string } }; status: "published" };
      select: { cities: true };
    }): Promise<{ cities: unknown }[]>;
  };
}

/**
 * REQ-11454: memo compartido de las ciudades por proveedor (lo arma la raíz, p. ej. `cities-cache.ts`). Si la lectura
 * falla, el memo no guarda nada y la excepción sube: aquí se convierte en lista vacía.
 */
export type CitiesMemo = (provider: string, load: () => Promise<string[]>) => Promise<string[]>;

// REQ-121, REQ-147
async function readCities(db: TripCitiesDb, provider: string): Promise<string[]> {
  const rows = await db.trip.findMany({ where: { agency: { name: { contains: provider } }, status: "published" }, select: { cities: true } });
  const all = rows.flatMap((r) => (Array.isArray(r.cities) ? r.cities.filter((c): c is string => typeof c === "string" && c.trim() !== "") : []));
  return [...new Set(all.map((c) => c.trim()))];
}

// REQ-121, REQ-147, REQ-11454
export async function providerCities(db: TripCitiesDb, provider: string, memo?: CitiesMemo): Promise<string[]> {
  try {
    const load = () => readCities(db, provider);
    return await (memo ? memo(provider, load) : load());
  } catch (error) {
    console.error("[complementos] no se pudieron leer las ciudades de", provider, (error as Error).message);
    return [];
  }
}
