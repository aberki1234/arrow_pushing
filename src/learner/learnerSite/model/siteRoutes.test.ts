/** Tests for siteRoutes.ts. */
import { expect, test } from "vitest";
import { type SiteRoute, parseSiteRoute, siteRouteHash } from "./siteRoutes.js";

test("the play route carries a reaction version ref", () => {
  expect(parseSiteRoute("#/play/aldol-addition-base@3")).toEqual({
    routeName: "play",
    reactionVersionRef: "aldol-addition-base@3",
  });
});

test("an empty, unknown or malformed hash is home", () => {
  for (const hash of ["", "#", "#/", "#/nowhere", "#/play/", "#/play/Aldol@1", "#/play/aldol"]) {
    expect(parseSiteRoute(hash)).toEqual({ routeName: "home" });
  }
});

test("daily, progress, about, and practice with or without its filter query", () => {
  expect(parseSiteRoute("#/daily")).toEqual({ routeName: "daily" });
  expect(parseSiteRoute("#/progress")).toEqual({ routeName: "progress" });
  expect(parseSiteRoute("#/review")).toEqual({ routeName: "review" });
  expect(parseSiteRoute("#/about")).toEqual({ routeName: "about" });
  expect(parseSiteRoute("#/practice")).toEqual({ routeName: "practice", practiceQuery: "" });
  expect(parseSiteRoute("#/practice?type=carbonyl&status=new")).toEqual({
    routeName: "practice",
    practiceQuery: "type=carbonyl&status=new",
  });
});

test("routes print back to hashes", () => {
  const routes = [
    { routeName: "home" },
    { routeName: "daily" },
    { routeName: "progress" },
    { routeName: "review" },
    { routeName: "about" },
    { routeName: "practice", practiceQuery: "" },
    { routeName: "practice", practiceQuery: "type=carbonyl" },
    { routeName: "play", reactionVersionRef: "sn2-hydroxide-bromomethane@1" },
  ] as const;
  expect(routes.map(siteRouteHash)).toEqual([
    "#/",
    "#/daily",
    "#/progress",
    "#/review",
    "#/about",
    "#/practice",
    "#/practice?type=carbonyl",
    "#/play/sn2-hydroxide-bromomethane@1",
  ]);
  for (const route of routes) {
    expect(parseSiteRoute(siteRouteHash(route))).toEqual(route);
  }
});

test("the Learn routes: tracks, a track, a problem set, and a reaction played from it", () => {
  const learnRoute = (
    trackSlug: string | null,
    problemSetSlug: string | null,
    reactionSlug: string | null,
  ): SiteRoute => ({ routeName: "learn", trackSlug, problemSetSlug, reactionSlug });
  const hashToRoute: [string, SiteRoute][] = [
    ["#/learn", learnRoute(null, null, null)],
    ["#/learn/aromatic-chemistry", learnRoute("aromatic-chemistry", null, null)],
    [
      "#/learn/aromatic-chemistry/arenium-ion",
      learnRoute("aromatic-chemistry", "arenium-ion", null),
    ],
    [
      "#/learn/aromatic-chemistry/arenium-ion/bromination-benzene",
      learnRoute("aromatic-chemistry", "arenium-ion", "bromination-benzene"),
    ],
  ];
  for (const [hash, route] of hashToRoute) {
    expect(parseSiteRoute(hash)).toEqual(route);
    expect(siteRouteHash(route)).toBe(hash);
  }
});

test("a malformed Learn hash is home", () => {
  for (const hash of ["#/learn/", "#/learn/Aromatic", "#/learn/a/b/c/d", "#/learnt"]) {
    expect(parseSiteRoute(hash)).toEqual({ routeName: "home" });
  }
});

test("deck routes (SPEC §5, Decks)", () => {
  const hashToRoute: [string, SiteRoute][] = [
    ["#/practice/decks", { routeName: "decks" }],
    ["#/practice/deck/k3f9q2ab", { routeName: "deck", deckId: "k3f9q2ab", addingQuery: null }],
    ["#/practice/deck/k3f9q2ab?add", { routeName: "deck", deckId: "k3f9q2ab", addingQuery: "" }],
    [
      "#/practice/deck/k3f9q2ab?add&type=carbonyl",
      { routeName: "deck", deckId: "k3f9q2ab", addingQuery: "type=carbonyl" },
    ],
    [
      "#/practice/deck/k3f9q2ab/aldol-addition-base",
      { routeName: "deckPlay", deckId: "k3f9q2ab", reactionSlug: "aldol-addition-base" },
    ],
    ["#/practice/deck?name=X&r=a,b", { routeName: "deckLink", deckLinkQuery: "name=X&r=a,b" }],
    [
      "#/practice/starter/pericyclic-warm-up",
      { routeName: "starterDeck", starterDeckSlug: "pericyclic-warm-up" },
    ],
  ];
  for (const [hash, route] of hashToRoute) {
    expect(parseSiteRoute(hash)).toEqual(route);
    expect(siteRouteHash(route)).toBe(hash);
  }
});

test("a malformed deck hash is home", () => {
  for (const hash of [
    "#/practice/deck/",
    "#/practice/deck/BAD",
    "#/practice/starter/",
    "#/practice/deck/abcdef12/BAD",
    "#/practice/decksx",
  ]) {
    expect(parseSiteRoute(hash)).toEqual({ routeName: "home" });
  }
});

test("Start here's routes, and the suggestion marked on My decks and Learn (SPEC §5)", () => {
  const routes: readonly SiteRoute[] = [
    { routeName: "startTutorial" },
    { routeName: "startLevel" },
    { routeName: "decks", suggestedStarterDeckSlug: "enolates-in-one-week" },
    {
      routeName: "learn",
      trackSlug: null,
      problemSetSlug: null,
      reactionSlug: null,
      suggestedTrackSlug: "enols-and-enolates",
    },
  ];
  const hashes = [
    "#/start/tutorial",
    "#/start/level",
    "#/practice/decks?suggested=enolates-in-one-week",
    "#/learn?suggested=enols-and-enolates",
  ];
  expect(routes.map(siteRouteHash)).toEqual(hashes);
  expect(hashes.map(parseSiteRoute)).toEqual(routes);
});

test("a malformed suggestion or Start here hash is home", () => {
  for (const hash of [
    "#/start",
    "#/start/other",
    "#/practice/decks?suggested=",
    "#/practice/decks?suggested=Not a slug",
    "#/learn?suggested=x y",
    "#/learn/enols-and-enolates?suggested=enols-and-enolates",
  ]) {
    expect(parseSiteRoute(hash)).toEqual({ routeName: "home" });
  }
});

test("Master's routes: this week, a week, a week's step, the Archive (SPEC §1 Master)", () => {
  const cases: [string, SiteRoute][] = [
    ["#/master", { routeName: "master", masterPage: { pageName: "thisWeek" } }],
    ["#/master/archive", { routeName: "master", masterPage: { pageName: "archive" } }],
    [
      "#/master/week/2026-12-06",
      { routeName: "master", masterPage: { pageName: "week", weekStart: "2026-12-06" } },
    ],
    [
      "#/master/week/2026-12-06/step/2",
      {
        routeName: "master",
        masterPage: { pageName: "step", weekStart: "2026-12-06", stepNumber: 2 },
      },
    ],
  ];
  for (const [hash, route] of cases) {
    expect(parseSiteRoute(hash)).toEqual(route);
    expect(siteRouteHash(route)).toBe(hash);
  }
});

test("a malformed Master hash is home", () => {
  for (const hash of ["#/master/week/6-12-2026", "#/master/week/2026-12-06/step/0", "#/master/x"]) {
    expect(parseSiteRoute(hash)).toEqual({ routeName: "home" });
  }
});
