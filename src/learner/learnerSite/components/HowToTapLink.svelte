<script lang="ts">
  // Start here's quiet way back to the tutorial (SPEC §5, "Start here"), on Home, Learn and
  // Practice: the tutorial, then the level choice.
  import { siteRouteHash } from "../model/siteRoutes.js";
</script>

<p class="small muted mt2 how-to-tap">
  <a href={siteRouteHash({ routeName: "startTutorial" })}>New here? How to tap</a>
</p>

<style>
  .how-to-tap {
    text-align: center;
  }
</style>
