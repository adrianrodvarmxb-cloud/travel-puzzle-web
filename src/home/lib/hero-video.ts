/** Video de la portada: montaje de 7 clips de 3.5 s de destinos que vendemos (Machu Picchu, Cancún, Perito Moreno, Coliseo, Muralla China, Iguazú, París); créditos en public/home/video/CREDITOS.md. */
export const HERO_VIDEO = { wide: "/home/video/inicio-7-destinos.mp4", narrow: "/home/video/inicio-7-destinos-celular.mp4" };

// REQ-11772: null = se queda la foto.
export function heroVideoSrc({ width, reducedMotion, saveData }: { width: number; reducedMotion: boolean; saveData: boolean }): string | null {
  if (reducedMotion || saveData) return null;
  return width < 768 ? HERO_VIDEO.narrow : HERO_VIDEO.wide;
}
