import { describe, expect, it } from "vitest";
import { correoAntesDelCobro, correoCargoNoAutorizado } from "./correos-cargo";

describe("correos del cobro por pieza (dictamen 21-12-2026)", () => {
  it("REQ-11701: condición 3, el correo antes de cada cobro dice prestador, servicio, monto, tarjeta, fecha de autorización, folio y política", () => {
    const c = correoAntesDelCobro({
      prestador: "Tangol", servicio: "Tango show", fecha: "10 de enero de 2027", montoMxn: 2500.5, ultimos4: "1234",
      autorizadaEl: "21 de diciembre de 2026", folio: "TP-1", politica: "Gratis hasta 24 h antes", urlReserva: "https://travelpuzzle.com.mx/r/abc",
    });
    expect(c.asunto).toBe("Tangol confirmó Tango show: vamos a cobrar $2,500.50 MXN");
    expect(c.texto).toBe(
      "Tangol confirmó tu lugar en Tango show, 10 de enero de 2027. Haremos el cargo de $2,500.50 MXN a tu tarjeta •••• 1234, como lo autorizaste el 21 de diciembre de 2026 en tu viaje TP-1. Tu lugar queda firme cuando pase el cargo; te enviaremos el comprobante. Cancelación: Gratis hasta 24 h antes. ¿Algo no está bien? Ver mi reserva: https://travelpuzzle.com.mx/r/abc",
    );
  });

  it("REQ-11701: condición 4, el correo de cargo no autorizado lleva el enlace y la hora límite, y dice que no se cobró nada", () => {
    const c = correoCargoNoAutorizado({ servicio: "Tango show", montoMxn: 900, limite: "22 de diciembre, 20:00", urlPago: "https://travelpuzzle.com.mx/pagar/x" });
    expect(c.texto).toBe(
      "Tu banco no autorizó el cargo de $900.00 MXN por Tango show. No se cobró nada. Para conservar tu lugar, paga aquí antes del 22 de diciembre, 20:00: https://travelpuzzle.com.mx/pagar/x. Los demás servicios de tu viaje siguen igual.",
    );
  });
});
