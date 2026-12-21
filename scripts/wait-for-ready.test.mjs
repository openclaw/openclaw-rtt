import assert from "node:assert/strict";
import test from "node:test";
import { setTimeout as delay } from "node:timers/promises";

import { waitForReady } from "./wait-for-ready.mjs";

function mockResponse({ ok, status }) {
  let cancelled = false;
  return {
    response: {
      ok,
      status,
      body: {
        cancel: async () => {
          cancelled = true;
        },
      },
    },
    wasCancelled: () => cancelled,
  };
}

test("waitForReady aborts hung headers when the deadline expires", { timeout: 2000 }, async () => {
  const originalFetch = globalThis.fetch;
  let seenSignal;
  let seenMethod;
  let aborted = false;
  globalThis.fetch = async (_url, { method, signal }) => {
    seenSignal = signal;
    seenMethod = method;
    try {
      await delay(1_000, undefined, { signal });
    } catch (error) {
      aborted = error.name === "AbortError";
      throw error;
    }
  };
  try {
    await assert.rejects(() => waitForReady(1, Date.now() + 80), /Gateway did not become ready/);
    assert.ok(seenSignal instanceof AbortSignal, "fetch must receive an AbortSignal");
    assert.equal(seenSignal.aborted, true);
    assert.equal(aborted, true);
    assert.equal(seenMethod, "HEAD");
  } finally {
    globalThis.fetch = originalFetch;
  }
});

test("waitForReady retries a 503, accepts a 200, and releases both bodies", async () => {
  const originalFetch = globalThis.fetch;
  const unavailable = mockResponse({ ok: false, status: 503 });
  const ready = mockResponse({ ok: true, status: 200 });
  const responses = [unavailable, ready];
  const methods = [];
  globalThis.fetch = async (_url, init = {}) => {
    methods.push(init.method);
    return responses.shift().response;
  };
  try {
    await waitForReady(1, Date.now() + 1000);
    assert.deepEqual(methods, ["HEAD", "HEAD"]);
    assert.equal(unavailable.wasCancelled(), true);
    assert.equal(ready.wasCancelled(), true);
  } finally {
    globalThis.fetch = originalFetch;
  }
});

test("waitForReady caps its retry delay at the remaining deadline", async () => {
  const originalFetch = globalThis.fetch;
  const unavailable = mockResponse({ ok: false, status: 503 });
  const delays = [];
  let now = 1000;
  globalThis.fetch = async () => unavailable.response;
  try {
    await assert.rejects(
      () =>
        waitForReady(1, 1040, {
          now: () => now,
          sleep: async (delay) => {
            delays.push(delay);
            now += delay;
          },
        }),
      /Gateway did not become ready/,
    );
    assert.deepEqual(delays, [40]);
    assert.equal(now, 1040);
    assert.equal(unavailable.wasCancelled(), true);
  } finally {
    globalThis.fetch = originalFetch;
  }
});
