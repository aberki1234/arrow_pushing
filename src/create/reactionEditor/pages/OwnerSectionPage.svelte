<script lang="ts">
  // The page of an owner-only section of Create (reviewView.createSections): Users, Weekly
  // return or Feedback. One component, so the app's page switch needs a single branch for all.
  import type { ContributorClient } from "../model/contributorClientInterface.js";
  import UsersPage from "./UsersPage.svelte";
  import WeeklyReturnPage from "./WeeklyReturnPage.svelte";
  import LearnerReportsPage from "./LearnerReportsPage.svelte";

  const {
    ownerSection,
    client,
  }: {
    ownerSection: "users" | "weeklyReturn" | "learnerReports";
    client: ContributorClient;
  } = $props();
</script>

{#if ownerSection === "users"}
  <UsersPage {client} />
{:else if ownerSection === "weeklyReturn"}
  <WeeklyReturnPage {client} />
{:else}
  <LearnerReportsPage {client} />
{/if}
