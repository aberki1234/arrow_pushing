/** Addresses fixed when the learner site is built (Vite's import.meta.env). */

/**
 * VITE_CREATE_ADDRESS at build time (the deploy workflow): Create's address, for the Create tab,
 * and the server the weekly return ping goes to; null when the build has none.
 */
export function createAddressFromBuild(): string | null {
  const address: unknown = import.meta.env["VITE_CREATE_ADDRESS"];
  return typeof address === "string" && address !== "" ? address : null;
}
