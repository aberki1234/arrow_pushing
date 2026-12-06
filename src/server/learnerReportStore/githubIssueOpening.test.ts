/**
 * Tests for githubIssueOpening.ts: opening a learner report's issue through GitHub's REST API.
 */
import { describe, expect, test } from "vitest";
import { openGithubIssue, type IssueFetchFunction } from "./githubIssueOpening.js";

const ISSUE_SETTINGS = { repository: "owner/arrow_pushing", token: "github_pat_secret" };
const ISSUE = { title: "[bug] x", body: "body\n", labels: ["feedback", "needs-triage", "bug"] };

function answeringFetch(
  status: number,
  answer: unknown,
): {
  fetchFunction: IssueFetchFunction;
  requests: { url: string; init: RequestInit | undefined }[];
} {
  const requests: { url: string; init: RequestInit | undefined }[] = [];
  const fetchFunction: IssueFetchFunction = (url, init) => {
    requests.push({ url, init });
    return Promise.resolve(new Response(JSON.stringify(answer), { status }));
  };
  return { fetchFunction, requests };
}

describe("openGithubIssue", () => {
  test("posts the issue to the repository with the token; the issue's number", async () => {
    const { fetchFunction, requests } = answeringFetch(201, { number: 77 });
    expect(await openGithubIssue(ISSUE_SETTINGS, fetchFunction, ISSUE)).toBe(77);
    const [request] = requests;
    expect(request?.url).toBe("https://api.github.com/repos/owner/arrow_pushing/issues");
    expect(request?.init?.method).toBe("POST");
    expect(request?.init?.headers).toMatchObject({ authorization: "Bearer github_pat_secret" });
    expect(JSON.parse(request?.init?.body as string)).toEqual(ISSUE);
  });

  test("a refusal from GitHub gives null", async () => {
    const { fetchFunction } = answeringFetch(403, { message: "Resource not accessible" });
    expect(await openGithubIssue(ISSUE_SETTINGS, fetchFunction, ISSUE)).toBeNull();
  });

  test("an answer without a number gives null", async () => {
    const { fetchFunction } = answeringFetch(201, { id: 5 });
    expect(await openGithubIssue(ISSUE_SETTINGS, fetchFunction, ISSUE)).toBeNull();
  });

  test("a network failure gives null, never throws", async () => {
    const failingFetch: IssueFetchFunction = () => Promise.reject(new Error("offline"));
    expect(await openGithubIssue(ISSUE_SETTINGS, failingFetch, ISSUE)).toBeNull();
  });
});
