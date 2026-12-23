/** Video de la portada: montaje de 12 destinos que vendemos (Singapur, Tokio, Pirámides, Dubái, Estambul, Machu Picchu, Cancún, Perito Moreno, Coliseo, Muralla China, Iguazú, París); créditos en public/home/video/CREDITOS.md. */
export const HERO_VIDEO = { wide: "/home/video/inicio-12-destinos.mp4", narrow: "/home/video/inicio-12-destinos-celular.mp4" };

/** REQ-11785: primer cuadro de cada video; se pinta de inmediato mientras el video llega. */
export const HERO_POSTER = { wide: "/home/video/inicio-12-destinos.webp", narrow: "/home/video/inicio-12-destinos-celular.webp" };

/**
 * REQ-11785: el <video> va en el HTML del servidor para que arranque sin esperar a JavaScript (React no escribe `muted`
 * en el servidor y sin él no hay autoplay). Cada pantalla baja solo su archivo; con «reducir movimiento», ninguno.
 */
export function heroVideoHtml(): string {
  const source = (src: string, width: string) => `<source src="${src}" type="video/mp4" media="(${width}) and (prefers-reduced-motion: no-preference)">`;
  return `<video autoplay muted loop playsinline preload="auto" class="h-full w-full object-cover">${source(HERO_VIDEO.narrow, "max-width: 767px")}${source(HERO_VIDEO.wide, "min-width: 768px")}</video>`;
}
