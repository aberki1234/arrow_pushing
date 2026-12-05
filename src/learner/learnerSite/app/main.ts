/** The learner site's entry point (Vite): mounts the app into #app. */
import { mount } from "svelte";
import App from "./App.svelte";
import "./site.css";
import { applySavedTheme } from "../io/sharedTheme.js";
import { createAddressFromBuild } from "../io/buildAddresses.js";
import { browserStorage } from "../io/browserStorage.js";
import { noteSharedLinkArrival } from "../io/sharedLinkArrival.js";
import { sharedLinkOpening } from "../model/shareLink.js";
import { readProgress } from "../../learnerProgress/learnerProgress.js";
import { opensStartHereByItself } from "../../startHere/startHereOpening.js";

// The theme chosen last time, on this site or on Create.
applySavedTheme();

// A first visit (no finished run, never shown, not a shared link) opens Start here's tutorial.
const { openedSharedLink } = sharedLinkOpening(window.location.href);
if (opensStartHereByItself(readProgress(browserStorage), openedSharedLink)) {
  const tutorialAddress = new URL(window.location.href);
  tutorialAddress.hash = "#/start/tutorial";
  window.history.replaceState(null, "", tutorialAddress.href);
}

// Opened through a Share button link (?via=share): note it for the weekly return ping.
noteSharedLinkArrival(browserStorage, window.location.href, (address) => {
  window.history.replaceState(null, "", address);
});

const appElement = document.getElementById("app");
if (appElement === null) {
  throw new Error("index.html has no #app element");
}
mount(App, { target: appElement, props: { createAddress: createAddressFromBuild() } });
