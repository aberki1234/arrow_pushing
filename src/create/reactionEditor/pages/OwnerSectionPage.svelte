<script lang="ts">
  // The page of an owner-only section of Create (reviewView.createSections): Users or Weekly
  // return. One component, so the app's page switch needs a single branch for both.
  import type { ContributorClient } from "../model/contributorClientInterface.js";
  import UsersPage from "./UsersPage.svelte";
  import WeeklyReturnPage from "./WeeklyReturnPage.svelte";

  const {
    ownerSection,
    client,
  }: { ownerSection: "users" | "weeklyReturn"; client: ContributorClient } = $props();
</script>

{#if ownerSection === "users"}
  <UsersPage {client} />
{:else}
  <WeeklyReturnPage {client} />
{/if}
