// @vitest-environment jsdom
/**
 * Component tests for SiteHeader.svelte: the About link sits just left of the theme switch, on
 * the learner site and on Create, and is marked when its page is open.
 */
import { fireEvent, render, screen, within } from "@testing-library/svelte";
import { describe, expect, test } from "vitest";
import { brandMarkGeometry } from "../model/brandMark.js";
import { aboutLink, navigationTabs } from "../model/siteNavigation.js";
import SiteHeader from "./SiteHeader.svelte";

const learnerTabs = navigationTabs({ learnerSiteAddress: "", createAddress: null });

test("shows About just before the theme switch", () => {
  render(SiteHeader, {
    props: { tabs: learnerTabs, about: aboutLink(""), currentTab: null, brandHref: "#/" },
  });
  const about = screen.getByRole("link", { name: "About" });
  expect(about.getAttribute("href")).toBe("#/about");
  const theme = screen.getByRole("button", { name: /theme/i });
  expect(about.nextElementSibling).toBe(theme);
});

test("marks About as the current page on #/about", () => {
  render(SiteHeader, {
    props: { tabs: learnerTabs, about: aboutLink(""), currentTab: "about", brandHref: "#/" },
  });
  expect(screen.getByRole("link", { name: "About" }).getAttribute("aria-current")).toBe("page");
});

test("keeps About just before the theme switch on Create, after Sign out", () => {
  render(SiteHeader, {
    props: {
      tabs: navigationTabs({ learnerSiteAddress: null, createAddress: "/" }),
      about: aboutLink(null),
      currentTab: "create",
      brandHref: "/",
      onSignOut: () => undefined,
    },
  });
  const source = screen.getByRole("link", { name: "Source code" });
  expect(source.previousElementSibling?.textContent).toBe("Sign out");
  expect(source.nextElementSibling?.textContent).toContain("Theme");
});

test("puts Your account just before Sign out on Create, and the menu closes on it", async () => {
  let accountOpenings = 0;
  render(SiteHeader, {
    props: {
      tabs: navigationTabs({ learnerSiteAddress: null, createAddress: "/" }),
      about: aboutLink(null),
      currentTab: "create",
      brandHref: "/",
      onSignOut: () => undefined,
      onYourAccount: () => {
        accountOpenings += 1;
      },
    },
  });
  const yourAccount = screen.getByRole("button", { name: "Your account" });
  expect(yourAccount.nextElementSibling?.textContent).toBe("Sign out");
  const menuButton = screen.getByRole("button", { name: "Menu" });
  await fireEvent.click(menuButton);
  await fireEvent.click(yourAccount);
  expect(accountOpenings).toBe(1);
  expect(menuButton.getAttribute("aria-expanded")).toBe("false");
});

test("shows no Your account without onYourAccount (the learner site)", () => {
  render(SiteHeader, {
    props: { tabs: learnerTabs, about: aboutLink(""), currentTab: null, brandHref: "#/" },
  });
  expect(screen.queryByRole("button", { name: "Your account" })).toBeNull();
});

test("draws the brand mark as the curved arrow on an accent tile", () => {
  render(SiteHeader, {
    props: { tabs: learnerTabs, about: aboutLink(""), currentTab: null, brandHref: "#/" },
  });
  // The reference is brandMark.ts, which favicon.svg also follows (siteIcons.test.ts).
  const geometry = brandMarkGeometry();
  const mark = screen.getByRole("link", { name: "ArrowPush" }).querySelector("svg");
  expect(mark?.querySelector("rect")?.getAttribute("fill")).toBe("var(--accent)");
  expect(mark?.querySelector("path")?.getAttribute("d")).toBe(geometry.arrowShaftPath);
  expect(mark?.querySelector("polygon")?.getAttribute("points")).toBe(geometry.arrowheadPoints);
});

describe("the ☰ menu that holds the links on a phone", () => {
  // site.css shows the button and hides the links at 760 px or less; jsdom applies no CSS, so
  // these check the button's state and what it controls, and the layout is checked by eye.
  function renderLearnerHeader(): HTMLElement {
    render(SiteHeader, {
      props: { tabs: learnerTabs, about: aboutLink(""), currentTab: null, brandHref: "#/" },
    });
    return screen.getByRole("button", { name: "Menu" });
  }

  test("starts closed and holds every link but the brand", () => {
    const menuButton = renderLearnerHeader();
    expect(menuButton.getAttribute("aria-expanded")).toBe("false");
    const siteMenu = document.getElementById(menuButton.getAttribute("aria-controls") ?? "");
    expect(siteMenu).not.toBeNull();
    const menuLinks = within(siteMenu ?? document.body);
    for (const linkName of ["Home", "Practice", "About"]) {
      expect(menuLinks.getByRole("link", { name: linkName })).toBeTruthy();
    }
    expect(menuLinks.queryByRole("link", { name: "ArrowPush" })).toBeNull();
  });

  test("opens and closes with the button", async () => {
    const menuButton = renderLearnerHeader();
    await fireEvent.click(menuButton);
    expect(menuButton.getAttribute("aria-expanded")).toBe("true");
    await fireEvent.click(menuButton);
    expect(menuButton.getAttribute("aria-expanded")).toBe("false");
  });

  test("closes when a link is chosen", async () => {
    const menuButton = renderLearnerHeader();
    await fireEvent.click(menuButton);
    await fireEvent.click(screen.getByRole("link", { name: "Practice" }));
    expect(menuButton.getAttribute("aria-expanded")).toBe("false");
  });

  test("closes on Escape", async () => {
    const menuButton = renderLearnerHeader();
    await fireEvent.click(menuButton);
    await fireEvent.keyDown(window, { key: "Escape" });
    expect(menuButton.getAttribute("aria-expanded")).toBe("false");
  });
});

test("a tab with a label shows it after its name", () => {
  const tabs = learnerTabs.map((tab) =>
    tab.tabName === "master" ? { ...tab, label: "Master", newLabel: true } : tab,
  );
  render(SiteHeader, { props: { tabs, about: aboutLink(""), currentTab: null, brandHref: "#/" } });
  const master = screen.getByRole("link", { name: /^Master/ });
  expect(master.textContent.replace(/\s+/g, " ").trim()).toBe("Master New");
  expect(screen.getByRole("link", { name: "Practice" }).textContent.trim()).toBe("Practice");
});

describe("the Feedback button (docs/SPEC.md §5, Feedback form)", () => {
  test("sits just left of About when the site can send reports, and opens the form", async () => {
    let feedbackOpenings = 0;
    render(SiteHeader, {
      props: {
        tabs: learnerTabs,
        about: aboutLink(""),
        currentTab: null,
        brandHref: "#/",
        onFeedback: () => {
          feedbackOpenings += 1;
        },
      },
    });
    const feedback = screen.getByRole("button", { name: "Feedback" });
    expect(feedback.nextElementSibling?.textContent.trim()).toBe("About");
    await fireEvent.click(feedback);
    expect(feedbackOpenings).toBe(1);
  });

  test("is left out without onFeedback (Create, or a build without a server)", () => {
    render(SiteHeader, {
      props: { tabs: learnerTabs, about: aboutLink(""), currentTab: null, brandHref: "#/" },
    });
    expect(screen.queryByRole("button", { name: "Feedback" })).toBeNull();
  });
});
