import { describe, it, expect } from "vitest";
import { leerArchivoEnv, aplicarEnv } from "./env-file.js";

describe("REQ-11315: banderas.env de la pasarela", () => {
  it("REQ-11315: lee CLAVE=valor, ignora comentarios y quita comillas", () => {
    expect(leerArchivoEnv("# comentario\nTANGOL_BOOKING_LIVE=true\nX = \"y\"\n\nminuscula=no\n")).toEqual({ TANGOL_BOOKING_LIVE: "true", X: "y" });
  });
  it("REQ-11315: no pisa una variable ya definida en cPanel", () => {
    const env = { TANGOL_BOOKING_LIVE: "false" };
    expect(aplicarEnv(env, "TANGOL_BOOKING_LIVE=true\nOTRA=1")).toEqual(["OTRA"]);
    expect(env).toEqual({ TANGOL_BOOKING_LIVE: "false", OTRA: "1" });
  });
});
