/** Video de la portada: montaje de 12 destinos que vendemos (Singapur, Tokio, Pirámides, Dubái, Estambul, Machu Picchu, Cancún, Perito Moreno, Coliseo, Muralla China, Iguazú, París); créditos en public/home/video/CREDITOS.md. */
export const HERO_VIDEO = { wide: "/home/video/inicio-12-destinos.mp4", narrow: "/home/video/inicio-12-destinos-celular.mp4" };

// REQ-11772: en celular el video es más grande que la foto y Chrome lo contaría como LCP (10 s en red lenta); con el
// primer toque o desplazamiento Chrome deja de medir, así que se pide hasta entonces.
export function esperaToque(width: number): boolean {
  return width < 768;
}

// REQ-11772: null = se queda la foto.
export function heroVideoSrc({ width, reducedMotion, saveData }: { width: number; reducedMotion: boolean; saveData: boolean }): string | null {
  if (reducedMotion || saveData) return null;
  return esperaToque(width) ? HERO_VIDEO.narrow : HERO_VIDEO.wide;
}
