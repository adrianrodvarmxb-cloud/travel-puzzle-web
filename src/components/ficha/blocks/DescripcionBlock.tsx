/**
 * REQ-11067 (pedido de ficha M4): interlineado 1.6, columna de 65–75 caracteres (`70ch`), más aire entre bloques (párrafos,
 * listas) que dentro de ellos y el título con más espacio arriba que abajo. Clases literales (Tailwind no las compone).
 */
const TEXTO = 'max-w-[70ch] text-base leading-[1.6] text-[#E3E9F7] [&_p]:mb-4 [&_ul]:mb-4 [&_ul]:list-disc [&_ul]:pl-5 [&_ol]:mb-4 [&_ol]:list-decimal [&_ol]:pl-5 [&_li]:mb-1.5 [&_strong]:font-semibold [&_strong]:text-white';

/**
 * REQ-10818 · Bloque 8 «Descripción» de la ficha única. Recibe el HTML ya saneado por `descriptionHtml` (solo p, br,
 * strong, em, b, i, ul, ol, li, sin atributos) y su título (ISP); sin texto no pinta nada. Sin hooks (DIP).
 */
export function DescripcionBlock({ html, heading }: { html: string | null; heading: string }) {
    if (!html) return null;
    return (
        <section data-bloque="descripcion" className="mb-10">
            <h2 className="mb-3 mt-2 font-display text-xl font-bold text-white">{heading}</h2>
            <div className={TEXTO} dangerouslySetInnerHTML={{ __html: html }} />
        </section>
    );
}
