import assert from "node:assert/strict";
import { test } from "node:test";
import { getLatestVersions } from "./latestVersions";

test("an unconfigured version source makes no network request", async (t) => {
    const fetch = t.mock.method(globalThis, "fetch", () => {
        throw new Error("Unexpected fetch");
    });

    assert.equal(await getLatestVersions(), null);
    assert.equal(fetch.mock.callCount(), 0);
});
