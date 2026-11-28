/**
 * Tests for what search engines and link previews read from the two index pages: the learner
 * site's title, description, canonical address and Open Graph tags, and Create's noindex.
 * The reference is the copy agreed with the owner (docs/SPEC.md §5, "Search and link previews").
 */
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { describe, expect, test } from "vitest";

const learnerIndexPage = readFileSync(
  fileURLToPath(new URL("./index.html", import.meta.url)),
  "utf-8",
);
const createIndexPage = readFileSync(
  fileURLToPath(new URL("../../../create/reactionEditor/app/index.html", import.meta.url)),
  "utf-8",
);
const siteAddress = "https://arrowpushing.com/";
// Google shows about 155–160 characters of a description before cutting it off.
const longestDescriptionLength = 160;

function titleOf(indexPage: string): string | null {
  return indexPage.match(/<title>([^<]*)<\/title>/)?.[1] ?? null;
}

/** The content of the <meta> tag whose name or property attribute is `nameOrProperty`. */
function metaContent(indexPage: string, nameOrProperty: string): string | null {
  const metaTags = indexPage.match(/<meta\b[^>]*>/g) ?? [];
  const matching = metaTags.find(
    (metaTag) =>
      metaTag.includes(`name="${nameOrProperty}"`) ||
      metaTag.includes(`property="${nameOrProperty}"`),
  );
  return matching?.match(/content="([^"]*)"/)?.[1] ?? null;
}

describe("the learner site's index page", () => {
  test("titles the site with an en dash, not an em dash", () => {
    expect(titleOf(learnerIndexPage)).toBe("ArrowPush – practise organic reaction mechanisms");
    expect(learnerIndexPage).not.toContain("—");
  });

  test("describes what the site does in a search-result-sized description", () => {
    const description = metaContent(learnerIndexPage, "description") ?? "";
    expect(description.length).toBeGreaterThan(0);
    expect(description.length).toBeLessThanOrEqual(longestDescriptionLength);
    expect(description).toMatch(/curved arrows/);
    expect(description).toMatch(/mechanisms/);
  });

  test("names its canonical address", () => {
    expect(learnerIndexPage).toContain(`<link rel="canonical" href="${siteAddress}" />`);
  });

  test("gives link previews the same title, description and address", () => {
    const title = titleOf(learnerIndexPage);
    const description = metaContent(learnerIndexPage, "description");
    expect(metaContent(learnerIndexPage, "og:title")).toBe(title);
    expect(metaContent(learnerIndexPage, "og:description")).toBe(description);
    expect(metaContent(learnerIndexPage, "og:url")).toBe(siteAddress);
    expect(metaContent(learnerIndexPage, "og:type")).toBe("website");
    expect(metaContent(learnerIndexPage, "og:site_name")).toBe("ArrowPush");
    expect(metaContent(learnerIndexPage, "twitter:card")).toBe("summary");
  });

  test("tells crawlers without JavaScript what the site is", () => {
    const noscript = learnerIndexPage.match(/<noscript>([\s\S]*?)<\/noscript>/)?.[1] ?? "";
    expect(noscript).toContain("ArrowPush");
    expect(noscript).toMatch(/curved arrows/);
  });
});

describe("Create's index page", () => {
  test("titles the editor with an en dash, not an em dash", () => {
    expect(titleOf(createIndexPage)).toBe("ArrowPush – reaction editor");
    expect(createIndexPage).not.toContain("—");
  });

  test("keeps the authoring tool out of search results", () => {
    expect(metaContent(createIndexPage, "robots")).toBe("noindex");
  });
});
