<script lang="ts">
  // The About page (#/about, 2026-11-27): the source code, which the AGPL asks that every user of
  // the running site be offered; the two licences (code AGPL-3.0-or-later, reaction content
  // CC BY-SA 4.0); the credits; how to contribute; and privacy: exactly what the weekly return
  // ping sends (docs/SPEC.md §5), with a link to its toggle on the Progress page, and that a
  // Create account can be deleted (docs/SPEC.md §6, "Account deletion"), and what the feedback
  // form sends (docs/SPEC.md §5, "Feedback form").
  import { SOURCE_CODE_ADDRESS } from "../model/siteNavigation.js";
  import { siteRouteHash } from "../model/siteRoutes.js";

  const {
    createAddress,
  }: {
    /** Create's address (VITE_CREATE_ADDRESS); null leaves its link out. */
    createAddress: string | null;
  } = $props();

  const createHref = $derived(
    createAddress === null || createAddress.endsWith("/") ? createAddress : `${createAddress}/`,
  );
</script>

<h1 class="mt">About ArrowPush</h1>
<p class="muted">Learn organic reaction mechanisms by drawing the curved arrows yourself.</p>

<div class="grid mt">
  <section class="card flat" aria-labelledby="open-source-heading">
    <h2 id="open-source-heading">Open source</h2>
    <p>
      ArrowPush is free and open source, under the GNU Affero General Public License. You may read,
      change and share its code. Anyone who runs a changed version as a website must share their
      changes in the same way.
    </p>
    <p><a href={SOURCE_CODE_ADDRESS}>Source code on GitHub</a></p>
  </section>

  <section class="card flat" aria-labelledby="licences-heading">
    <h2 id="licences-heading">Licences</h2>
    <ul>
      <li>
        The code:
        <a href={`${SOURCE_CODE_ADDRESS}/blob/main/LICENSE`}>AGPL-3.0-or-later</a>.
      </li>
      <li>
        The reactions (mechanisms, hints, explanations):
        <a href={`${SOURCE_CODE_ADDRESS}/blob/main/content/LICENSE`}>CC BY-SA 4.0</a>. Reuse them
        with credit to their authors, and share what you adapt under the same licence.
      </li>
    </ul>
  </section>

  <section class="card flat" aria-labelledby="credits-heading">
    <h2 id="credits-heading">Credits</h2>
    <ul>
      <li>Made by Maksim Lisau.</li>
      <li>
        Reactions are written by Maksim Lisau and contributors; the authors are named on each
        reaction's summary, with its references.
      </li>
      <li>
        Mechanisms follow the standard textbooks, chiefly Clayden, Greeves and Warren,
        <i>Organic Chemistry</i> (2nd edition, Oxford University Press).
      </li>
      <li>
        Built with RDKit (molecules, BSD licence), Ketcher by EPAM (Create's structure editor,
        Apache 2.0), Svelte, Vite, Hono, Better Auth, Kysely and PostgreSQL.
      </li>
    </ul>
  </section>

  <section class="card flat" aria-labelledby="contribute-heading">
    <h2 id="contribute-heading">Get involved</h2>
    <ul>
      {#if createHref !== null}
        <li><a href={createHref}>Write a reaction in Create</a>; every submission is reviewed.</li>
      {/if}
      <li>
        Found a wrong mechanism or a bug? <a href={`${SOURCE_CODE_ADDRESS}/issues`}>
          Report a problem
        </a>.
      </li>
      <li>
        Code and docs: see
        <a href={`${SOURCE_CODE_ADDRESS}/blob/main/CONTRIBUTING.md`}>how to contribute</a>.
      </li>
    </ul>
  </section>

  <section class="card flat" aria-labelledby="privacy-heading">
    <h2 id="privacy-heading">Privacy</h2>
    <p>
      ArrowPush uses no cookies for learners and has no learner accounts. Your progress stays in
      this browser.
    </p>
    <p>
      The site reads your browser's name on your device, to tell you when you are in an app's own
      browser (where progress stays apart from your usual browser) and, in Chrome and browsers like
      it, to ask the browser to keep your progress. It sends nothing about it.
    </p>
    <p>
      To count how many learners come back week to week, the site sends one anonymous message once a
      week, on your first check that week. It holds only four things: the week (in UTC), whether you
      also played the week before, the week you first played, and whether you first came through a
      link someone shared (a Share button link carries <code>?via=share</code>, taken off the
      address once the page opens). There is no identifier, and the server keeps only totals.
    </p>
    <p>
      The weeks it works this out from stay in this browser (you can see them in an export). You can
      turn the message off on the <a href={siteRouteHash({ routeName: "progress" })}>
        Progress page
      </a>.
    </p>
    <p>
      The Feedback form sends only what you see in it: the type, your message, a screenshot if you
      attach one, the reaction you were on if you report from it, and the page's address on this
      site. Your message is posted publicly as an issue on GitHub; the screenshot is not, and only
      the site's owner sees it, who can delete it. Your network address is used only to limit how
      many reports one network can send in an hour, and is never stored.
    </p>
    <p>
      If you sign in to Create to write reactions, you can delete your account there, under Your
      account. That removes your sign-in, your sessions and every unpublished draft. Your published
      reactions stay, with the credits they were published with, because CC BY-SA 4.0 cannot be
      withdrawn.
    </p>
  </section>
</div>
