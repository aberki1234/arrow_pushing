/**
 * The signed-in user's own account (docs/SPEC.md §6, "Account deletion").
 *
 * Routes
 *   DELETE /api/me   body {confirmation: "DELETE"}; deletes the session's own user
 *                    (reactionDatabase/users/accountDeletion.ts) and answers its
 *                    AccountDeletionSummary, with Better Auth's sign-out cookies (the session
 *                    cookie cleared).
 * Rules
 *   - A session only (401 without one; an access token is refused 403 by requireSignIn, as on
 *     every route outside accessTokenRequests.ts). The account deleted is always the session's
 *     own: the body names no user.
 *   - The request's Origin must be the server's own (403 otherwise, or without one): stricter
 *     than csrf(), which looks only at form posts, as this cannot be undone.
 *   - The body must carry the typed confirmation exactly (400 otherwise).
 *   - The owner is refused (owner-account-kept, 403) by accountDeletion.ts.
 */
import { Hono } from "hono";
import { deleteOwnAccount } from "../../reactionDatabase/users/accountDeletion.js";
import { type Authentication, requireSignIn } from "./authentication.js";
import { jsonObjectBody } from "./reactionRoutes.js";
import type { ServerDependencies, ServerEnvironment } from "../settings/serverDependencies.js";

/** What the user types to confirm, and the body carries. */
export const ACCOUNT_DELETION_CONFIRMATION = "DELETE";

export function accountRoutes(
  dependencies: ServerDependencies,
  authentication: Authentication,
): Hono<ServerEnvironment> {
  const { database, settings } = dependencies;
  const serverOrigin = new URL(settings.publicBaseUrl).origin;
  const routes = new Hono<ServerEnvironment>();
  routes.delete("/me", requireSignIn(authentication, database), async (context) => {
    if (context.req.header("origin") !== serverOrigin) {
      return context.json({ error: "an account is deleted from Create itself" }, 403);
    }
    const body = await jsonObjectBody(context);
    if (body?.confirmation !== ACCOUNT_DELETION_CONFIRMATION) {
      return context.json(
        { error: `send {confirmation: "${ACCOUNT_DELETION_CONFIRMATION}"}` },
        400,
      );
    }
    const summary = await deleteOwnAccount(database, context.get("signedInUser").userId);
    // The session row went with the user; Better Auth's sign-out still answers the cookies
    // that clear it in the browser.
    const { headers: signOutHeaders } = await authentication.api.signOut({
      headers: context.req.raw.headers,
      returnHeaders: true,
    });
    for (const setCookie of signOutHeaders.getSetCookie()) {
      context.header("set-cookie", setCookie, { append: true });
    }
    return context.json(summary);
  });
  return routes;
}
