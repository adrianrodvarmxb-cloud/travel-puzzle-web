import { describe, expect, it } from "vitest";
import { SIGN_IN, signInCopy } from "./sign-in-copy";
import { piezaCopy } from "@/destinations/lib/primera-pieza-copy";

const L = ["es", "en", "pt", "fr", "de", "it"];

describe("Mi cuenta y La Primera Pieza en 6 idiomas", () => {
  it("REQ-11930: cada idioma tiene todos los textos y son distintos", () => {
    const keys = Object.keys(SIGN_IN.es).sort();
    for (const l of L) expect(Object.keys(signInCopy(l)).sort()).toEqual(keys);
    for (const l of L) expect(Object.values(signInCopy(l)).every(Boolean)).toBe(true);
    for (const f of [(l: string) => signInCopy(l).send, (l: string) => piezaCopy(l).intro, (l: string) => piezaCopy(l).faq[0].a]) expect(new Set(L.map(f)).size).toBe(6);
    for (const l of L) expect([piezaCopy(l).blocks.length, piezaCopy(l).faq.length]).toEqual([3, 4]);
  });
});
