// REQ-11405 REQ-11406: reseñas propias de viajes (dominio con dependencias falsas). npx vitest run src/reviews/trip.test.ts
import { describe, expect, it } from "vitest";
import { loadTripReviews, signTripReviewLink, submitTripReview, tripReviewPageState, type TripRequestForReview, type TripReviewDeps } from "./trip";
import type { ReviewDraft, StoredReview } from "./customer";

const now = new Date("2026-12-13T18:00:00Z");
const pagada: TripRequestForReview = {
  ref: "SOL-20261201-AB12", tripId: "trip1", tripTitle: "Malasia Esencial", status: "paid", date: "2026-12-05", endDate: "2026-12-10",
  firstName: "ana", lastName: "gómez", email: "ana@example.com", phone: "+525500000000", language: "es",
};

function deps(over: Partial<TripReviewDeps> = {}) {
  const saved: ReviewDraft[] = [];
  const mails: { subject: string }[] = [];
  const d: TripReviewDeps = {
    now, secret: "s3cr3t", siteUrl: "https://travelpuzzle.com.mx",
    findRequest: async (ref) => (ref === pagada.ref ? pagada : null),
    findReviewByRef: async () => null,
    saveReview: async (data) => { saved.push(data); return { ...data, id: "rev1", status: "pending" } as StoredReview; },
    notify: async (m) => { mails.push(m); },
    listRefsForTrip: async () => [],
    listPublishedByRefs: async () => [],
    ...over,
  };
  return { d, saved, mails };
}

async function link(d: TripReviewDeps, ref = pagada.ref) {
  const u = new URL(await signTripReviewLink(ref, d, 5));
  return { ref: u.searchParams.get("ref")!, exp: Number(u.searchParams.get("exp")), sig: u.searchParams.get("sig")! };
}

describe("REQ-11405: página y guardado de la reseña de un viaje", () => {
  it("REQ-11405: con el enlace firmado de una reserva pagada y terminada, la página está lista", async () => {
    const { d } = deps();
    const q = await link(d);
    const st = await tripReviewPageState(q, d);
    expect(st.kind).toBe("ready");
  });
  it("REQ-11405: firma alterada, vencida o de otro folio → no encontrada (nadie reseña sin reserva)", async () => {
    const { d } = deps();
    const q = await link(d);
    expect((await tripReviewPageState({ ...q, sig: q.sig.slice(1) + "x" }, d)).kind).toBe("not_found");
    expect((await tripReviewPageState({ ...q, ref: "SOL-20261201-ZZ99" }, d)).kind).toBe("not_found");
    const later = deps({ now: new Date(now.getTime() + 61 * 86_400_000) }).d;
    expect((await tripReviewPageState(q, later)).kind).toBe("not_found");
  });
  it("REQ-11405: viaje aún en curso → «todavía no»; solicitud no pagada → no permitida", async () => {
    const enCurso = deps({ findRequest: async () => ({ ...pagada, endDate: "2026-12-20" }) }).d;
    expect((await tripReviewPageState(await link(enCurso), enCurso)).kind).toBe("too_early");
    const cotizada = deps({ findRequest: async () => ({ ...pagada, status: "quoted" }) }).d;
    expect((await tripReviewPageState(await link(cotizada), cotizada)).kind).toBe("not_allowed");
  });
  it("REQ-11405: guarda «pendiente» con el folio, nombre público corto y avisa al equipo con publicar/ocultar", async () => {
    const { d, saved, mails } = deps();
    const q = await link(d);
    expect(await submitTripReview({ ...q, rate: 5, content: "Todo perfecto", consent: true }, d)).toBe("saved");
    expect(saved[0]).toMatchObject({ refNumber: pagada.ref, tourExternalId: null, rate: 5, content: "Todo perfecto", displayName: "Ana G.", consent: true, tourDate: "2026-12-05" });
    expect(mails[0].subject).toContain("Malasia Esencial");
  });
  it("REQ-11405: si el aviso falla, la reseña igual queda guardada", async () => {
    const { d, saved } = deps({ notify: async () => { throw new Error("resend caído"); } });
    expect(await submitTripReview({ ...(await link(d)), rate: 4, content: "", consent: true }, d)).toBe("saved");
    expect(saved).toHaveLength(1);
  });
  it("REQ-11405: sin enlace válido o sin poder reseñar, no guarda nada", async () => {
    const { d, saved } = deps({ findRequest: async () => ({ ...pagada, status: "new" }) });
    expect(await submitTripReview({ ...(await link(d)), rate: 5, content: "", consent: true }, d)).toBe("not_allowed");
    expect(await submitTripReview({ ref: pagada.ref, exp: 1, sig: "x", rate: 5, content: "", consent: true }, d)).toBe("not_found");
    expect(saved).toHaveLength(0);
  });
});

describe("REQ-11406: reseñas propias de la ficha del viaje", () => {
  it("REQ-11406: lee los folios del viaje y devuelve solo las publicadas con permiso", async () => {
    const asked: string[][] = [];
    const { d } = deps({
      listRefsForTrip: async (id) => (id === "trip1" ? ["SOL-1", "SOL-2"] : []),
      listPublishedByRefs: async (refs) => {
        asked.push(refs);
        return [
          { id: "a", status: "published", consent: true, rate: 5, content: "Gran viaje", displayName: "Luis P.", createdAt: new Date("2026-12-11T00:00:00Z") },
          { id: "b", status: "pending", consent: true, rate: 1, content: "x", displayName: "X", createdAt: new Date("2026-12-12T00:00:00Z") },
        ];
      },
    });
    const out = await loadTripReviews("trip1", d);
    expect(asked).toEqual([["SOL-1", "SOL-2"]]);
    expect(out).toEqual({ items: [{ id: "a", verified: true, reviewerName: "Luis P.", title: null, content: "Gran viaje", rate: 5, addedAt: "2026-12-11T00:00:00.000Z" }], total: 1 });
  });
  it("REQ-11406: un viaje sin solicitudes no consulta reseñas y queda vacío (el bloque no sale)", async () => {
    let calls = 0;
    const { d } = deps({ listPublishedByRefs: async () => { calls++; return []; } });
    expect(await loadTripReviews("trip1", d)).toEqual({ items: [], total: 0 });
    expect(calls).toBe(0);
  });
});
