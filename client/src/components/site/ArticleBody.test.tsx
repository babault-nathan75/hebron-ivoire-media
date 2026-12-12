import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { ArticleBody } from "./ArticleBody";

describe("ArticleBody inline emphasis", () => {
  it("renders italic text", () => {
    const markup = renderToStaticMarkup(createElement(ArticleBody, { source: "*ERT*" }));

    expect(markup).toContain("<em>ERT</em>");
  });

  it("renders text that is both bold and italic", () => {
    const markup = renderToStaticMarkup(createElement(ArticleBody, { source: "***ERT***" }));

    expect(markup).toContain("<strong><em>ERT</em></strong>");
  });
});
