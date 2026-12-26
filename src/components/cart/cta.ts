// REQ-12398: el botón rojo del carrito. Va aparte de AutorizarViaje ('use client'): un valor que un componente de servidor
// importa de ahí llega como referencia, no como texto, y el botón sale sin estilo.
export const CTA = 'inline-flex min-h-12 items-center justify-center rounded-full bg-[#C12909] px-6 text-base font-semibold text-white hover:bg-[#A32207] disabled:opacity-60';
