/**
 * Tests for pingSending.ts: how the ping is sent and when it counts as delivered (docs/SPEC.md
 * §5, "Weekly return ping"), with fetch replaced by a fake that records each request.
 */
import { describe, expect, test } from "vitest";
import type { WeeklyReturnPing } from "../../core/weeklyReturn/weeklyReturnPing.js";
import {
  type PingFetch,
  WEEKLY_RETURN_PING_PATH,
  createWeeklyReturnPinger,
} from "./pingSending.js";

const PING: WeeklyReturnPing = {
  isoWeek: "2026-W49",
  playedInPreviousWeek: true,
  firstPlayedWeek: "2026-W48",
};

interface RecordedRequest {
  readonly url: string;
  readonly init: RequestInit;
}

function fakeFetch(answer: () => Promise<Response>): {
  fetchFunction: PingFetch;
  recordedRequests: RecordedRequest[];
} {
  const recordedRequests: RecordedRequest[] = [];
  return {
    recordedRequests,
    fetchFunction: (url, init): Promise<Response> => {
      recordedRequests.push({ url, init });
      return answer();
    },
  };
}

describe("the request", () => {
  test("posts the ping alone as text/plain JSON, with keepalive, to the ping path", async () => {
    const { fetchFunction, recordedRequests } = fakeFetch(() =>
      Promise.resolve(new Response(null, { status: 204 })),
    );
    await createWeeklyReturnPinger("https://create.example.org", fetchFunction)(PING);
    expect(recordedRequests).toHaveLength(1);
    const [request] = recordedRequests;
    expect(request?.url).toBe(`https://create.example.org${WEEKLY_RETURN_PING_PATH}`);
    expect(request?.init.method).toBe("POST");
    expect(request?.init.keepalive).toBe(true);
    expect(request?.init.credentials).toBe("omit");
    expect(new Headers(request?.init.headers).get("content-type")).toBe("text/plain");
    expect(JSON.parse(request?.init.body as string)).toEqual(PING);
  });

  test("a trailing slash on the server address is not doubled", async () => {
    const { fetchFunction, recordedRequests } = fakeFetch(() =>
      Promise.resolve(new Response(null, { status: 204 })),
    );
    await createWeeklyReturnPinger("https://create.example.org/", fetchFunction)(PING);
    expect(recordedRequests[0]?.url).toBe(`https://create.example.org${WEEKLY_RETURN_PING_PATH}`);
  });
});

describe("delivery", () => {
  test("a 2xx answer is delivered", async () => {
    const { fetchFunction } = fakeFetch(() => Promise.resolve(new Response(null, { status: 204 })));
    await expect(createWeeklyReturnPinger("https://s", fetchFunction)(PING)).resolves.toBe(true);
  });

  test.each([400, 429, 500, 503])("a %i answer is not delivered", async (status) => {
    const { fetchFunction } = fakeFetch(() => Promise.resolve(new Response(null, { status })));
    await expect(createWeeklyReturnPinger("https://s", fetchFunction)(PING)).resolves.toBe(false);
  });

  test("a network error is not delivered, and never rejects", async () => {
    const { fetchFunction } = fakeFetch(() => Promise.reject(new TypeError("Failed to fetch")));
    await expect(createWeeklyReturnPinger("https://s", fetchFunction)(PING)).resolves.toBe(false);
  });

  test("a send while another is on its way is dropped", async () => {
    let answerFirst: (response: Response) => void = () => undefined;
    const { fetchFunction, recordedRequests } = fakeFetch(
      () =>
        new Promise<Response>((resolve) => {
          answerFirst = resolve;
        }),
    );
    const pinger = createWeeklyReturnPinger("https://s", fetchFunction);
    const firstSend = pinger(PING);
    await expect(pinger(PING)).resolves.toBe(false);
    answerFirst(new Response(null, { status: 204 }));
    await expect(firstSend).resolves.toBe(true);
    expect(recordedRequests).toHaveLength(1);
  });

  test("after a send finishes, the next one goes out", async () => {
    const { fetchFunction, recordedRequests } = fakeFetch(() =>
      Promise.resolve(new Response(null, { status: 503 })),
    );
    const pinger = createWeeklyReturnPinger("https://s", fetchFunction);
    await pinger(PING);
    await pinger(PING);
    expect(recordedRequests).toHaveLength(2);
  });
});
