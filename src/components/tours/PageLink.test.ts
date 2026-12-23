import { createElement as h } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";
import { PageLink } from "./PageLink";
import { paginaCanonica } from "@/tours/lib/pagina-canonica";

const props = { total: 3, href: (n: number) => `/tours?page=${n}`, onGo: () => {}, children: "Siguiente" };

describe("REQ-12001: paginación de /tours rastreable", () => {
  it("REQ-12001: es un enlace con la URL de la página; fuera de rango no enlaza", () => {
    expect(renderToStaticMarkup(h(PageLink, { ...props, page: 2 }))).toContain('<a href="/tours?page=2"');
    for (const page of [0, 4]) expect(renderToStaticMarkup(h(PageLink, { ...props, page }))).not.toContain("<a ");
  });
  it("REQ-12001: el clic normal pagina sin recargar; con Ctrl se abre la pestaña", () => {
    const onGo = vi.fn(), preventDefault = vi.fn();
    const clic = PageLink({ ...props, page: 2, onGo }).props.onClick;
    clic({ preventDefault, ctrlKey: true });
    expect(onGo).not.toHaveBeenCalled();
    clic({ preventDefault });
    expect(onGo).toHaveBeenCalledWith(2);
    expect(preventDefault).toHaveBeenCalledTimes(1);
  });
  it("REQ-12001: la página 2 en adelante es su propia canonical; con filtros, no", () => {
    expect(paginaCanonica(new URLSearchParams("page=3"))).toBe(3);
    for (const q of ["", "page=1", "page=x", "page=2.5", "page=3&search=roma"]) expect(paginaCanonica(new URLSearchParams(q)), q).toBeNull();
  });
});
