<script lang="ts">
  // Create's "Your account" (docs/SPEC.md §6, "Account deletion"), reached from the top bar's
  // Your account beside Sign out: who is signed in, and deleting the account after typing DELETE.
  // What is deleted and kept is decided by the server (reactionDatabase/users/accountDeletion.ts);
  // the owner, whose site actions lack deleteOwnAccount, is told why their account stays.
  import type { ContributorClient } from "../model/contributorClientInterface.js";
  import type { SignedInUser } from "../io/serverReactionStore.js";

  const {
    client,
    user,
    goToAddress,
  }: {
    client: ContributorClient;
    user: SignedInUser;
    /** Once the account is gone (and the session with it), Create starts again at "/". */
    goToAddress: (address: string) => void;
  } = $props();

  const CONFIRMATION = "DELETE";

  let typed = $state("");
  let deleting = $state(false);
  let message = $state<{ tone: "good" | "bad"; text: string } | null>(null);

  const mayDelete = $derived(user.siteActions.includes("deleteOwnAccount"));

  async function deleteAccount(): Promise<void> {
    deleting = true;
    try {
      const outcome = await client.deleteAccount(typed);
      if (outcome.outcome === "done") {
        message = { tone: "good", text: "Your account is deleted. Signing you out…" };
        goToAddress("/");
        return;
      }
      message = { tone: "bad", text: `Not deleted: ${outcome.reason}` };
    } catch (error) {
      message = { tone: "bad", text: `Not deleted: ${String(error)}` };
    }
    deleting = false;
  }
</script>

<h2 class="mt2">Your account</h2>
<p>Signed in as {user.displayName}.</p>
<section class="card flat" aria-labelledby="delete-account-heading">
  <h3 id="delete-account-heading">Delete your account</h3>
  {#if mayDelete}
    <p>Deleting your account:</p>
    <ul>
      <li>
        removes your sign-in (the link to your GitHub or Google account), your sessions and any
        access tokens;
      </li>
      <li>
        deletes every reaction version you have not published yet: drafts, versions waiting for
        review and those with changes requested, with the reviewers' notes on them;
      </li>
      <li>
        keeps your published reactions. They are shared under CC BY-SA 4.0, which cannot be
        withdrawn, and keep the credits they were published with; the site owner looks after them
        from then on.
      </li>
    </ul>
    <p><strong>This cannot be undone.</strong></p>
    <label class="block">
      Type {CONFIRMATION} to confirm
      <input type="text" autocomplete="off" bind:value={typed} disabled={deleting} />
    </label>
    <button
      class="btn mt"
      type="button"
      disabled={typed !== CONFIRMATION || deleting}
      onclick={() => {
        void deleteAccount();
      }}
    >
      Delete my account
    </button>
  {:else}
    <p>
      The site owner's account cannot be deleted: it keeps the published reactions of deleted
      accounts.
    </p>
  {/if}
  {#if message !== null}
    <p class="small message {message.tone}" role="status">{message.text}</p>
  {/if}
</section>
