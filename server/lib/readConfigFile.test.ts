import assert from "node:assert/strict";
import { test } from "node:test";
import { configSchema } from "./readConfigFile";

const minimalConfig = {
    app: { dashboard_url: "https://dashboard.example.test" },
    domains: { main: { base_domain: "example.test" } },
    server: { secret: "test-secret" },
    gerbil: { base_endpoint: "dashboard.example.test" }
};

test("legacy app telemetry settings parse and are ignored", () => {
    const parsed = configSchema.parse({
        ...minimalConfig,
        app: {
            ...minimalConfig.app,
            telemetry: { anonymous_usage: true }
        }
    });

    assert.equal(parsed.app.dashboard_url, minimalConfig.app.dashboard_url);
    assert.equal("telemetry" in parsed.app, false);
});

test("optional upstreams are disabled by default", () => {
    const parsed = configSchema.parse(minimalConfig);

    assert.equal(parsed.versions, undefined);
    assert.equal(parsed.ai.model_catalog.upstream_url, undefined);
    assert.equal(parsed.dns_blocklists.upstream_url, undefined);
});

test("both versions URLs require HTTPS", () => {
    const versions = {
        upstream_url: "https://mirror.lan/versions",
        download_base_url: "https://mirror.lan"
    };
    assert.deepEqual(
        configSchema.parse({ ...minimalConfig, versions }).versions,
        versions
    );
    assert.equal(
        configSchema.safeParse({
            ...minimalConfig,
            versions: {
                ...versions,
                upstream_url: "http://mirror.lan/versions"
            }
        }).success,
        false
    );
    assert.equal(
        configSchema.safeParse({
            ...minimalConfig,
            versions: { ...versions, download_base_url: "http://mirror.lan" }
        }).success,
        false
    );
});
