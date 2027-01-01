// REQ-12363: compra en celular y escritorio (auditoría 24-12, compra 3 a 6). npx vitest run src/cart/compra-un-formulario.test.ts
import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { addFormCopy, pasoAgregar } from "./lib/add-form";

const eleccion = { date: "2027-02-10", optionId: "a", adults: 2, children: 0, addonIds: [] };

describe("REQ-12363: la ficha no pide dos veces fecha y personas", () => {
    it("REQ-12363: sin formulario de solicitud en la ficha se pide como siempre", () => {
        expect(pasoAgregar(null)).toBe("pedir");
    });
    it("REQ-12363: con fecha elegida y sin menores se agrega directo", () => {
        expect(pasoAgregar(eleccion)).toBe("directo");
    });
    it("REQ-12363: con menores solo falta la casilla del padre, madre o tutor", () => {
        expect(pasoAgregar({ ...eleccion, children: 1 })).toBe("tutor");
    });
    it("REQ-12363: sin fecha se manda al campo de fecha del formulario, con aviso en los dos idiomas", () => {
        expect(pasoAgregar({ ...eleccion, date: "" })).toBe("falta-fecha");
        expect(addFormCopy("es").pickAbove).toContain("formulario de arriba");
        expect(addFormCopy("en").pickAbove).toContain("form above");
    });
});

describe("REQ-12363: el panel fijo de la ficha cabe en la pantalla", () => {
    const vista = readFileSync("src/components/ficha/FichaView.tsx", "utf8");
    it("REQ-12363: las dos columnas fijas van bajo el encabezado y con alto máximo y desplazamiento propio", () => {
        const fijas = vista.match(/className="[^"]*sticky[^"]*"/g) ?? [];
        expect(fijas).toHaveLength(2);
        for (const c of fijas) expect(c).toMatch(/top-20 .*max-h-\[calc\(100dvh-6rem\)\] .*overflow-y-auto/);
    });
});
