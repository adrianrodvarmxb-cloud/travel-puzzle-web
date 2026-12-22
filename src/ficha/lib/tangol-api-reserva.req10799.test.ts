/**
 * REQ-10799 (dictamen del abogado, punto 15; cl. 7.1 y 7.3 de Tangol): las reservas desde fichas del catálogo de Tangol van
 * por su API, y ninguna ficha muestra logos de terceros salvo la mención del operador. Prueba de caracterización: ejerce
 * la cadena real (adaptador → plan del panel → botón «Reservar» → flujo de reserva → bandera de reserva automática) con
 * el fixture real de Tangol y los valores de producción de wrangler.jsonc. Sin cambios de lógica.
 */
import { describe, expect, it } from "vitest";
import { readFileSync, readdirSync, statSync } from "node:fs";
import { join } from "node:path";
import fixture from "../../../tests/fixtures/tangol/tour-43-glaciar-perito-moreno.json";
import { tangolToFicha, type TangolInput } from "../adapters/tangol";
import { panelPlan } from "./panel-plan";
import { tangolReserveLink } from "./reserve-link";
import { operatorLine, sellerFor } from "./operator";
import { bookingFlow, bookingFlowUnicoOn } from "@/booking/lib/flow";
import { isTangolReserveOn } from "@/tangol/lib/reserve-flag";

import { expandirWrangler } from "@/site/lib/banderas";
const wrangler = expandirWrangler(readFileSync("wrangler.jsonc", "utf8"));
const valor = (k: string) => wrangler.match(new RegExp(`"${k}":\\s*"([^"]*)"`))?.[1];

const fichaTangol = () =>
  tangolToFicha({
    row: fixture as unknown as TangolInput["row"],
    translation: fixture.translation,
    city: { slug: fixture.city.slug, name: fixture.city.name },
    country: fixture.country,
    lang: "es",
    taxonomy: { tipo: { slug: "excursion-de-un-dia", label: "Excursión de un día" }, temas: [], atributos: [] },
    map: null,
  });

/** Todos los archivos de código (sin pruebas) de una carpeta, recursivo. */
const fuentes = (dir: string): string[] =>
  readdirSync(dir).flatMap((n) => {
    const p = join(dir, n);
    if (statSync(p).isDirectory()) return fuentes(p);
    return /\.(ts|tsx)$/.test(n) && !/\.test\./.test(n) ? [p] : [];
  });

describe("REQ-10799: fichas de Tangol reservan por su API y sin logos de terceros", () => {
  it("REQ-10799: con los valores de producción, la ficha de Tangol lleva el botón «Reservar» a /reservar y la reserva entra por la API de Tangol", () => {
    const f = fichaTangol();
    expect(f.provider).toBe("tangol");
    expect(f.booking.mode).toBe("request");
    // Producción (wrangler.jsonc): paso de reserva único y reserva automática en Tangol encendidos.
    const flowOn = bookingFlowUnicoOn({ BOOKING_FLOW_UNICO_ENABLED: valor("BOOKING_FLOW_UNICO_ENABLED") }, "travelpuzzle.com.mx");
    expect(flowOn).toBe(true);
    expect(isTangolReserveOn(valor("TANGOL_RESERVA_AUTO_ENABLED"))).toBe(true);
    // Panel: control `request-form` (cobra Travel Puzzle en línea), registrado como botón a /reservar/<slug>.
    const plan = panelPlan(f, { bookings: true, paidTours: true, directPurchase: true, onlineRequest: flowOn });
    expect(plan).toMatchObject({ control: "request-form", chargedBy: "travelpuzzle", paymentNote: "pay-online-instant", fellBackToAdvisor: false });
    expect(tangolReserveLink(f, flowOn)).toEqual({ href: "/reservar/glaciar-perito-moreno", label: "Lo quiero", sigue: "Eliges fecha y personas en el siguiente paso." });
    // Flujo tras el botón: canal API de Tangol, con nuestro Stripe.
    expect(bookingFlow(f, plan, { unified: flowOn })).toMatchObject({ channel: "tangol-api", payment: "stripe-travelpuzzle" });
    // Otro proveedor nunca recibe el botón de la API de Tangol (INC-020).
    expect(tangolReserveLink({ ...f, provider: "exotic-escapes" }, flowOn)).toBeNull();
  });

  it("REQ-10799: ningún componente ni vista de la ficha pinta logos; del operador solo sale su mención en texto", () => {
    const archivos = [...fuentes("src/components/ficha"), ...fuentes("src/ficha/lib"), ...fuentes("src/ficha/adapters"), "src/ficha/schemas/ficha.ts"];
    expect(archivos.length).toBeGreaterThan(30);
    const conLogo = archivos.filter((p) => /(?<!\p{L})logo|Logo/u.test(readFileSync(p, "utf8"))); // «catálogo» no cuenta; «providerLogo» sí
    expect(conLogo).toEqual([]);
    // Las únicas imágenes de la ficha son las fotos de la galería y de «otras experiencias».
    const conImg = archivos.filter((p) => /<img\b|<Image\b|<CardImage\b/.test(readFileSync(p, "utf8"))).map((p) => p.split("/").pop()).sort();
    expect(conImg).toEqual(["GaleriaBlock.tsx", "OtrasExperienciasBlock.tsx"]);
    const f = fichaTangol();
    expect(f.gallery.every((g) => !/logo/i.test(JSON.stringify(g)))).toBe(true);
    // Mención del operador: texto («Operado por …»), y la marca que vende es Travel Puzzle.
    expect(sellerFor("tangol", "Tangol Tours")).toBe("Travel Puzzle");
    expect(operatorLine("tangol", "Tangol Tours")).toBe("Tangol Tours");
  });
});
