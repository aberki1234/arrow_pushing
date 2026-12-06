<script lang="ts">
  // The learner site: a header and the page the URL hash names (siteRoutes.ts).
  import { onMount } from "svelte";
  import { fetchSiteJson, loadCatalogue } from "../../siteData/siteData.js";
  import DailyPage from "../pages/DailyPage.svelte";
  import HomePage from "../pages/HomePage.svelte";
  import LearnPage from "../pages/LearnPage.svelte";
  import LearnPlay from "../pages/LearnPlay.svelte";
  import ProblemSetPage from "../pages/ProblemSetPage.svelte";
  import PracticePage from "../pages/PracticePage.svelte";
  import ProgressPage from "../pages/ProgressPage.svelte";
  import ReviewPage from "../pages/ReviewPage.svelte";
  import DeckPage from "../pages/DeckPage.svelte";
  import DeckPlay from "../pages/DeckPlay.svelte";
  import DecksPage from "../pages/DecksPage.svelte";
  import UnsavedDeckPage from "../pages/UnsavedDeckPage.svelte";
  import { unsavedDeckFromQuery } from "../../customDecks/deckLinks.js";
  import { tabOfRoute } from "../model/deckView.js";
  import SiteHeader from "./SiteHeader.svelte";
  import StepScreen from "../workspaces/StepScreen.svelte";
  import TrackPage from "../pages/TrackPage.svelte";
  import AboutPage from "../pages/AboutPage.svelte";
  import AppBrowserBar from "../components/AppBrowserBar.svelte";
  import StartLevelPage from "../pages/StartLevelPage.svelte";
  import StartTutorialPage from "../pages/StartTutorialPage.svelte";
  import MasterArchivePage from "../pages/MasterArchivePage.svelte";
  import MasterWeekPage from "../pages/MasterWeekPage.svelte";
  import MasterStepRun from "../workspaces/MasterStepRun.svelte";
  import { aboutLink, navigationTabs, type NavigationTabName } from "../model/siteNavigation.js";
  import { parseSiteRoute } from "../model/siteRoutes.js";
  import { browserStorage } from "../io/browserStorage.js";
  import {
    readProgress,
    withMasterOpened,
    writeProgress,
  } from "../../learnerProgress/learnerProgress.js";
  import { masterNewLabelShown } from "../../masterWeeks/masterWeeks.js";
  import FeedbackForm from "../workspaces/FeedbackForm.svelte";
  import { learnerReportSender, openFeedbackForm } from "../io/feedbackFormOpening.js";

  const {
    createAddress = null,
  }: {
    /** Create's address, for the Create tab (VITE_CREATE_ADDRESS); null leaves the tab out. */
    createAddress?: string | null;
  } = $props();

  let route = $state(parseSiteRoute(window.location.hash));
  const cataloguePromise = loadCatalogue(fetchSiteJson);
  // Master's tab says New to a returning learner until Master is opened (owner, 2026-12-05).
  let masterNew = $state(false);
  void cataloguePromise.then(
    (catalogue) => {
      masterNew = masterNewLabelShown(catalogue, readProgress(browserStorage), new Date());
    },
    () => undefined,
  );
  $effect(() => {
    if (route.routeName === "master") {
      const progress = readProgress(browserStorage);
      if (progress.masterOpened !== true) {
        writeProgress(browserStorage, withMasterOpened(progress));
      }
      masterNew = false;
    }
  });
  const tabs = $derived(
    navigationTabs({ learnerSiteAddress: "", createAddress }).map((tab) =>
      tab.tabName === "master" && masterNew ? { ...tab, newLabel: true } : tab,
    ),
  );
  // A page with a tab of its own marks it; playing a reaction marks none.
  const currentTab = $derived<NavigationTabName | null>(
    route.routeName === "about"
      ? "about"
      : (tabs.find((tab) => tab.tabName === tabOfRoute(route))?.tabName ?? null),
  );

  onMount(() => {
    const followHash = (): void => {
      route = parseSiteRoute(window.location.hash);
    };
    window.addEventListener("hashchange", followHash);
    return () => {
      window.removeEventListener("hashchange", followHash);
    };
  });
</script>

<AppBrowserBar />
<SiteHeader
  {tabs}
  about={aboutLink("")}
  {currentTab}
  brandHref="#/"
  onFeedback={learnerReportSender === null
    ? undefined
    : () => {
        openFeedbackForm({ reportType: "bug", reactionContext: null, reactionTitle: null });
      }}
/>
{#if learnerReportSender !== null}
  <FeedbackForm send={learnerReportSender} />
{/if}
<main class="wrap">
  <!-- About needs no catalogue: the source code is offered even if the reactions fail to load. -->
  {#if route.routeName === "about"}
    <AboutPage {createAddress} />
  {:else}
    {#await cataloguePromise}
      <p class="muted mt">Loading reactions…</p>
    {:then catalogue}
      {#if route.routeName === "daily"}
        <DailyPage {catalogue} />
      {:else if route.routeName === "play"}
        {#key route.reactionVersionRef}
          <StepScreen {catalogue} reactionVersionRef={route.reactionVersionRef} />
        {/key}
      {:else if route.routeName === "learn"}
        {#if route.trackSlug === null}
          <LearnPage {catalogue} suggestedTrackSlug={route.suggestedTrackSlug ?? null} />
        {:else if route.problemSetSlug === null}
          <TrackPage {catalogue} trackSlug={route.trackSlug} />
        {:else if route.reactionSlug === null}
          {#key route.problemSetSlug}
            <ProblemSetPage
              {catalogue}
              trackSlug={route.trackSlug}
              problemSetSlug={route.problemSetSlug}
            />
          {/key}
        {:else}
          {#key `${route.problemSetSlug}/${route.reactionSlug}`}
            <LearnPlay
              {catalogue}
              trackSlug={route.trackSlug}
              problemSetSlug={route.problemSetSlug}
              reactionSlug={route.reactionSlug}
            />
          {/key}
        {/if}
      {:else if route.routeName === "practice"}
        <PracticePage {catalogue} practiceQuery={route.practiceQuery} />
      {:else if route.routeName === "decks"}
        <DecksPage {catalogue} suggestedStarterDeckSlug={route.suggestedStarterDeckSlug ?? null} />
      {:else if route.routeName === "deck"}
        {#key `${route.deckId}?${String(route.addingQuery !== null)}`}
          <DeckPage {catalogue} deckId={route.deckId} addingQuery={route.addingQuery} />
        {/key}
      {:else if route.routeName === "deckPlay"}
        {#key `${route.deckId}/${route.reactionSlug}`}
          <DeckPlay {catalogue} deckId={route.deckId} reactionSlug={route.reactionSlug} />
        {/key}
      {:else if route.routeName === "deckLink"}
        {#key route.deckLinkQuery}
          <UnsavedDeckPage {catalogue} unsavedDeck={unsavedDeckFromQuery(route.deckLinkQuery)} />
        {/key}
      {:else if route.routeName === "starterDeck"}
        {@const starterDeckSlug = route.starterDeckSlug}
        {@const starterDeck = catalogue.starterDecks?.find(
          (candidate) => candidate.starterDeckSlug === starterDeckSlug,
        )}
        {#key route.starterDeckSlug}
          <UnsavedDeckPage
            {catalogue}
            unsavedDeck={starterDeck ?? null}
            description={starterDeck?.description ?? null}
          />
        {/key}
      {:else if route.routeName === "master"}
        {@const masterPage = route.masterPage}
        {#if masterPage.pageName === "archive"}
          <MasterArchivePage {catalogue} />
        {:else if masterPage.pageName === "step"}
          {#key `${masterPage.weekStart}/${String(masterPage.stepNumber)}`}
            <MasterStepRun
              {catalogue}
              weekStart={masterPage.weekStart}
              stepNumber={masterPage.stepNumber}
            />
          {/key}
        {:else}
          {#key masterPage.pageName === "week" ? masterPage.weekStart : "thisWeek"}
            <MasterWeekPage
              {catalogue}
              weekStart={masterPage.pageName === "week" ? masterPage.weekStart : null}
            />
          {/key}
        {/if}
      {:else if route.routeName === "startTutorial"}
        <StartTutorialPage {catalogue} />
      {:else if route.routeName === "startLevel"}
        <StartLevelPage {catalogue} />
      {:else if route.routeName === "progress"}
        <ProgressPage {catalogue} />
      {:else if route.routeName === "review"}
        <ReviewPage {catalogue} />
      {:else}
        <HomePage {catalogue} />
      {/if}
    {:catch loadError}
      <div class="card mt" role="alert">
        <h2>The reactions could not be loaded</h2>
        <p class="muted">{String(loadError)}</p>
      </div>
    {/await}
  {/if}
</main>
