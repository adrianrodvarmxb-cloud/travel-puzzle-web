/** Video de la portada: montaje de 6 clips de 4 s (Los Cabos, Venecia, París, Tokio, islas, Londres); créditos en public/home/video/CREDITOS.md. */
export const HERO_VIDEO = { wide: "/home/video/inicio.mp4", narrow: "/home/video/inicio-celular.mp4" };

// REQ-11772: null = se queda la foto.
export function heroVideoSrc({ width, reducedMotion, saveData }: { width: number; reducedMotion: boolean; saveData: boolean }): string | null {
  if (reducedMotion || saveData) return null;
  return width < 768 ? HERO_VIDEO.narrow : HERO_VIDEO.wide;
}
