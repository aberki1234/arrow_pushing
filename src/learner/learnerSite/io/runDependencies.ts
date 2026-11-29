/**
 * What a learner run uses on the real site: browser storage, the static site, the clock, and the
 * weekly return ping's sender (docs/SPEC.md §5).
 */
import type { Catalogue } from "../../../core/catalogue/catalogueReading.js";
import type { RunDependencies } from "../model/learnerRun.js";
import {
  type WeeklyReturnPinger,
  createWeeklyReturnPinger,
} from "../../weeklyReturnPing/pingSending.js";
import { browserStorage } from "./browserStorage.js";
import { createAddressFromBuild } from "./buildAddresses.js";
import { loadSessionReaction } from "./reactionLoading.js";

/**
 * One sender for the whole visit, so a ping on its way is never sent twice. None when the build
 * has no server address (VITE_CREATE_ADDRESS): then nothing is sent.
 */
const weeklyReturnPinger: WeeklyReturnPinger | null = ((): WeeklyReturnPinger | null => {
  const serverAddress = createAddressFromBuild();
  return serverAddress === null
    ? null
    : createWeeklyReturnPinger(serverAddress, (url, init) => fetch(url, init));
})();

export function runDependencies(catalogue: Catalogue): RunDependencies {
  return {
    catalogue,
    storage: browserStorage,
    loadReaction: (reactionVersionRef) => loadSessionReaction(catalogue, reactionVersionRef),
    now: () => new Date(),
    pingWeeklyReturn: weeklyReturnPinger,
  };
}
