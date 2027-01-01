import { describe, it, expect } from "vitest";
import { pasesTourcms } from "./pases";
import { parseTourcmsXml, type XmlNode } from "./xml";

const booking = (xml: string) => (parseTourcmsXml(`<response><error>OK</error><booking>${xml}</booking></response>`).booking ?? {}) as XmlNode;

describe("pases de TourCMS", () => {
  it("REQ-11187: lee tickets por pasajero, asiento, simbología y urls de voucher del componente", () => {
    const e = pasesTourcms(booking(`<components><component><component_name>Louvre</component_name><operator_reference>OPR9</operator_reference>
      <barcode_symbology>CODE_128</barcode_symbology>
      <tickets><ticket><value>T1</value><label>Entrada</label><seat><section>A</section><row>3</row><seat>10</seat></seat></ticket><ticket><value>T2</value><seat></seat></ticket></tickets>
      <urls><url><type>voucher</type><mime_type>application/pdf</mime_type><link>https://sub.example/v.pdf</link><label>Pase</label></url></urls>
    </component></components>`));
    expect(e.servicios).toHaveLength(1);
    const s = e.servicios[0];
    expect(s.referenciaProveedor).toBe("OPR9");
    expect(s.simbologia).toBe("CODE_128");
    expect(s.codigos).toEqual([{ valor: "T1", etiqueta: "Entrada", asiento: "Sección A · Fila 3 · 10", pasajero: null }, { valor: "T2", etiqueta: null, asiento: null, pasajero: null }]);
    expect(s.enlaces).toEqual([{ url: "https://sub.example/v.pdf", formato: "pdf", etiqueta: "Pase" }]);
  });
  it("REQ-11187: sin tickets ni urls ni referencia no hay pases (QR_CODE por omisión)", () => {
    expect(pasesTourcms(booking(`<components><component><component_name>X</component_name></component></components>`)).servicios).toEqual([]);
    const e = pasesTourcms(booking(`<components><component><component_name>X</component_name><tickets><ticket><value>Q</value></ticket></tickets></component></components>`));
    expect(e.servicios[0].simbologia).toBe("QR_CODE");
  });
  it("REQ-12493: sin tickets ni urls, el código es el barcode_data de la reserva", () => {
    const e = pasesTourcms(booking(`<barcode_data>TOURCMS|4069|77400</barcode_data><components><component><component_name>Freesale</component_name></component></components>`));
    expect(e.servicios).toEqual([{ servicio: "Freesale", referenciaProveedor: null, simbologia: "QR_CODE", codigos: [{ valor: "TOURCMS|4069|77400", etiqueta: null, asiento: null, pasajero: null }], enlaces: [] }]);
  });
  it("REQ-12493: con tickets del componente no se duplica con barcode_data", () => {
    const e = pasesTourcms(booking(`<barcode_data>B</barcode_data><components><component><tickets><ticket><value>T</value></ticket></tickets></component></components>`));
    expect(e.servicios.flatMap((s) => s.codigos.map((c) => c.valor))).toEqual(["T"]);
  });
  it("REQ-12493: el barcode_data no borra los demás componentes con referencia del operador", () => {
    const e = pasesTourcms(booking(`<barcode_data>B</barcode_data><components><component><component_name>Uno</component_name></component><component><component_name>Dos</component_name><operator_reference>R2</operator_reference></component></components>`));
    expect(e.servicios.map((s) => s.servicio)).toEqual(["Uno", "Dos"]);
  });
});
