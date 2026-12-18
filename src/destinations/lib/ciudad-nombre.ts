/**
 * REQ-11575 · Nombres de ciudad con su ortografía (hallazgo 7 de la revisión SEO del 17-12-2026: «Logrono», «Guatape»).
 * El proveedor manda algunos nombres sin tildes, eñes ni cedillas. Se corrigen al pintar el árbol de destinos (H1,
 * <title>, migas, marcado), como los escriben Civitatis y GetYourGuide (regla de referentes del PO, 10-12-2026). La base
 * y los slugs no cambian. Solo nombres de uso estable en español; los demás quedan como llegan. Pura.
 */
export const ORTOGRAFIA: Record<string, string> = {
  // España
  "Logrono": "Logroño", "Javea": "Jávea", "Jerica": "Jérica", "Siguenza": "Sigüenza", "Alcudia": "Alcúdia", "Pollenca": "Pollença", "Cadiz": "Cádiz", "Malaga": "Málaga", "Cordoba (ES)": "Córdoba (ES)", "Leon": "León", "Avila": "Ávila", "Caceres": "Cáceres", "Almeria": "Almería", "Jaen": "Jaén",
  // México y Centroamérica
  "San Juan Teotihuacan": "San Juan Teotihuacán", "Juayua": "Juayúa", "Samana": "Samaná", "Merida": "Mérida", "Queretaro": "Querétaro", "Cancun": "Cancún",
  // Sudamérica
  "Guatape": "Guatapé", "Bogota": "Bogotá", "Medellin": "Medellín", "Popayan": "Popayán", "Cucuta": "Cúcuta",
  "Mancora": "Máncora", "Banos": "Baños", "Montanita": "Montañita", "Islas Galapagos": "Islas Galápagos",
  "Cordoba": "Córdoba", "Tucuman": "Tucumán", "Iguazu": "Iguazú", "Esteros Del Ibera": "Esteros del Iberá", "El Chalten": "El Chaltén",
  "San Martin De Los Andes": "San Martín de los Andes", "El Bolson": "El Bolsón", "Lujan De Cuyo": "Luján de Cuyo", "Maipu": "Maipú",
  "Fiambala": "Fiambalá", "Villa Rio Hondo": "Villa Río Hondo", "El Penon": "El Peñón", "Valle De Uco": "Valle de Uco",
  "San Salvador De Jujuy": "San Salvador de Jujuy", "San Miguel Del Monte": "San Miguel del Monte", "San Antonio De Areco": "San Antonio de Areco",
  "Antofagasta De La Sierra": "Antofagasta de la Sierra", "Paysandu": "Paysandú", "Garzon": "Garzón",
  "Santiago De Chile": "Santiago de Chile", "Torres Del Paine": "Torres del Paine", "Pucon": "Pucón", "Chiloe": "Chiloé",
  "Puerto Rio Tranquilo": "Puerto Río Tranquilo", "Futaleufu": "Futaleufú", "Villa De Leyva": "Villa de Leyva",
  // Brasil y Portugal
  "Sao Paulo": "São Paulo", "Belem": "Belém", "Maceio": "Maceió", "Buzios": "Búzios", "Angra Dos Reis": "Angra dos Reis",
  "Porto De Galinhas": "Porto de Galinhas", "Fernando De Noronha": "Fernando de Noronha",
  "Evora": "Évora", "Obidos": "Óbidos", "Guimaraes": "Guimarães", "Portimao": "Portimão", "Olhao": "Olhão", "Alcobaca": "Alcobaça",
  // Europa (forma usual en español)
  "Zurich": "Zúrich", "Malmo": "Malmö", "Lubeck": "Lübeck", "Fussen": "Füssen", "Nimes": "Nîmes",
  "Chambery": "Chambéry", "Cesky Krumlov": "Český Krumlov", "Tromso": "Tromsø", "Goreme": "Göreme", "Cefalu": "Cefalù",
};

// REQ-11575
export function nombreCiudad(name: string): string {
  return ORTOGRAFIA[name] ?? name;
}
