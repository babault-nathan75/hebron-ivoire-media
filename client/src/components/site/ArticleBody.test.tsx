import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { ArticleBody } from "./ArticleBody";
import { markdownToEditorHtml } from "@/components/admin/richTextMarkup";

describe("ArticleBody inline emphasis", () => {
  it("renders italic text", () => {
    const markup = renderToStaticMarkup(createElement(ArticleBody, { source: "*ERT*" }));

    expect(markup).toContain("<em>ERT</em>");
  });

  it("renders text that is both bold and italic", () => {
    const markup = renderToStaticMarkup(createElement(ArticleBody, { source: "***ERT***" }));

    expect(markup).toContain("<strong><em>ERT</em></strong>");
  });

  it("shows italic Markdown as italic text in the editor", () => {
    expect(markdownToEditorHtml("Un *mot*")).toBe("<p>Un <em>mot</em></p>");
  });
});
