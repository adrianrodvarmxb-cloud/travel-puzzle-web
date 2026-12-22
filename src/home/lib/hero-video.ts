/** Video de la portada: montaje de 12 destinos que vendemos (Singapur, Tokio, Pirámides, Dubái, Estambul, Machu Picchu, Cancún, Perito Moreno, Coliseo, Muralla China, Iguazú, París); créditos en public/home/video/CREDITOS.md. */
export const HERO_VIDEO = { wide: "/home/video/inicio-12-destinos.mp4", narrow: "/home/video/inicio-12-destinos-celular.mp4" };

/** REQ-11785: primer cuadro de cada video; se pinta de inmediato mientras el video llega. */
export const HERO_POSTER = { wide: "/home/video/inicio-12-destinos.webp", narrow: "/home/video/inicio-12-destinos-celular.webp" };

// REQ-11772: null = se queda la imagen de arranque.
export function heroVideoSrc({ width, reducedMotion, saveData }: { width: number; reducedMotion: boolean; saveData: boolean }): string | null {
  if (reducedMotion || saveData) return null;
  return width < 768 ? HERO_VIDEO.narrow : HERO_VIDEO.wide;
}
