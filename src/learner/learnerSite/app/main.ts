/** The learner site's entry point (Vite): mounts the app into #app. */
import { mount } from "svelte";
import App from "./App.svelte";
import "./site.css";
import { applySavedTheme } from "../io/sharedTheme.js";
import { createAddressFromBuild } from "../io/buildAddresses.js";
import { browserStorage } from "../io/browserStorage.js";
import { noteSharedLinkArrival } from "../io/sharedLinkArrival.js";

// The theme chosen last time, on this site or on Create.
applySavedTheme();

// Opened through a Share button link (?via=share): note it for the weekly return ping.
noteSharedLinkArrival(browserStorage, window.location.href, (address) => {
  window.history.replaceState(null, "", address);
});

const appElement = document.getElementById("app");
if (appElement === null) {
  throw new Error("index.html has no #app element");
}
mount(App, { target: appElement, props: { createAddress: createAddressFromBuild() } });
