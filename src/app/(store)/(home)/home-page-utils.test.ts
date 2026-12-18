import { describe, expect, it } from "vitest";
import {
  buildProductFiltersQuery,
  buildProductsQuery,
  resolveRequestedPage,
} from "./home-page-utils";

describe("home-page-utils", () => {
  it("constrói a query de produtos com filtros e página", () => {
    const query = buildProductsQuery(
      {
        categoria: "eletrônicos",
        preco_max: "500",
        page: "3",
      },
      2,
    );

    expect(query.get("categoria")).toBe("eletrônicos");
    expect(query.get("preco_max")).toBe("500");
    expect(query.get("page")).toBe("2");
  });

  it("monta os filtros da listagem sem incluir a página", () => {
    const query = buildProductFiltersQuery({
      q: "moletom",
      categoria: "roupas",
      page: "4",
    });

    expect(query.get("q")).toBe("moletom");
    expect(query.get("categoria")).toBe("roupas");
    expect(query.has("page")).toBe(false);
  });

  it("respeita a página solicitada sem carregar uma página inexistente", () => {
    expect(resolveRequestedPage({ page: "9" }, 4)).toBe(4);
    expect(resolveRequestedPage({ page: "0" }, 4)).toBe(1);
    expect(resolveRequestedPage({}, 4)).toBe(1);
  });
});
