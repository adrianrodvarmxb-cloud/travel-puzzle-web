import { describe, expect, it } from "vitest";
import { htmlToLines, htmlToText } from "./text";

describe("REQ-10996 (pedido de ficha D4 y D5): texto del proveedor limpio", () => {
  it("REQ-10996: una negrita partida a media palabra no mete un espacio («navegació n»)", () => {
    expect(htmlToText("consiste en una <b>navegació</b>n de medio día por el <b>Canal de Beagle</b>")).toBe("consiste en una navegación de medio día por el Canal de Beagle");
    expect(htmlToText("<span>podremos ver<b> </b></span><span><b>increíbles vistas</b></span><span>, destacando</span>")).toBe("podremos ver increíbles vistas, destacando");
  });

  it("REQ-10996: las etiquetas de bloque siguen separando palabras y los dobles espacios se colapsan", () => {
    expect(htmlToText("<p>Uno</p><p>Dos</p><div>Tres  cuatro</div>")).toBe("Uno Dos Tres cuatro");
    expect(htmlToText("<li>Uno</li><li>Dos</li>")).toBe("Uno Dos");
  });

  it("REQ-10996: las viñetas del proveedor con «*», «-» o «•» pierden la marca (la lista real la pone la página)", () => {
    expect(htmlToLines("*Ropa cómoda.\r\n*Lentes de sol.\r\n*Protector solar.")).toEqual(["Ropa cómoda.", "Lentes de sol.", "Protector solar."]);
    expect(htmlToLines("- Faro Les Eclaireurs\n• Isla de los Lobos\n· Isla de los Pájaros\n– Estancia Túnel")).toEqual(["Faro Les Eclaireurs", "Isla de los Lobos", "Isla de los Pájaros", "Estancia Túnel"]);
    expect(htmlToLines("<ul><li>* Doble marca</li></ul>")).toEqual(["Doble marca"]);
    expect(htmlToLines("Texto normal")).toEqual(["Texto normal"]);
  });
});
