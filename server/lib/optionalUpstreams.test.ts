import assert from "node:assert/strict";
import fs from "node:fs";
import { before, mock, test, type TestContext } from "node:test";
import axios from "axios";
import { configFilePath1 } from "./consts";

before(async () => {
    const existsSync = fs.existsSync;
    const readFileSync = fs.readFileSync;
    const configExists = mock.method(
        fs,
        "existsSync",
        (path: Parameters<typeof existsSync>[0]) =>
            path === configFilePath1 || existsSync(path)
    );
    const configRead = mock.method(
        fs,
        "readFileSync",
        (...args: Parameters<typeof readFileSync>) =>
            args[0] === configFilePath1
                ? JSON.stringify({
                      app: { dashboard_url: "https://dashboard.example.test" },
                      server: { secret: "test-secret" },
                      gerbil: { base_endpoint: "gerbil.example.test" },
                      flags: { disable_config_managed_domains: true }
                  })
                : readFileSync(...args)
    );
    try {
        await import("./config");
    } finally {
        configExists.mock.restore();
        configRead.mock.restore();
    }
});

function forbidNetwork(t: TestContext) {
    const unexpectedRequest = () => {
        throw new Error("Unexpected network request");
    };
    return [
        t.mock.method(axios, "get", unexpectedRequest),
        t.mock.method(globalThis, "fetch", unexpectedRequest)
    ];
}

test("the unconfigured AI model catalog warns and starts empty without requesting data", async (t) => {
    const requests = forbidNetwork(t);
    const schedule = t.mock.method(globalThis, "setTimeout", () => undefined);
    const { default: logger } = await import("@server/logger");
    const warn = t.mock.method(logger, "warn", () => logger);
    const { aiModelCatalog, initAiModelCatalog } =
        await import("./aiModelCatalog");

    await initAiModelCatalog();

    assert.deepEqual(aiModelCatalog.getAll(), []);
    for (const request of requests) assert.equal(request.mock.callCount(), 0);
    assert.equal(schedule.mock.callCount(), 0);
    assert.equal(warn.mock.callCount(), 1);
    assert.match(String(warn.mock.calls[0]?.arguments[0]), /USD budgets/);
});

test("the unconfigured DNS blocklist warns and leaves built-in categories unavailable", async (t) => {
    const requests = forbidNetwork(t);
    const { default: logger } = await import("@server/logger");
    const warn = t.mock.method(logger, "warn", () => logger);
    const { getBlocklistSource, listBlocklistCategories } =
        await import("./dnsBlocklist/source");
    const source = getBlocklistSource();

    source.start?.();
    const categories = await listBlocklistCategories(false);
    assert.deepEqual(
        categories.find(({ id }) => id === "ads"),
        { id: "ads", domainCount: 0, available: false }
    );
    assert.equal(
        (await listBlocklistCategories(true)).some(
            ({ available }) => available
        ),
        false
    );
    assert.equal((await source.getCategoryDomains("ads")).size, 0);
    assert.equal(warn.mock.callCount(), 1);
    assert.match(
        String(warn.mock.calls[0]?.arguments[0]),
        /dns_blocklists\.path/
    );
    for (const request of requests) assert.equal(request.mock.callCount(), 0);
});
