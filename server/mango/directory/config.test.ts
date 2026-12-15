import assert from "node:assert/strict";
import { test } from "node:test";
import { configSchema } from "@server/lib/readConfigFile";

const minimalConfig = {
    app: { dashboard_url: "https://dashboard.example.test" },
    domains: { main: { base_domain: "example.test" } },
    server: { secret: "test-secret" },
    gerbil: { base_endpoint: "dashboard.example.test" }
};

const directoryConfig = {
    issuer: "https://id.example.test",
    idp_id: 1,
    allowed_clients: ["mango-inicio"],
    services: {}
};

test("mango_directory is optional", () => {
    assert.equal(configSchema.parse(minimalConfig).mango_directory, undefined);
});

test("mango_directory defaults services to an empty object", () => {
    const { issuer, idp_id, allowed_clients } = directoryConfig;
    const parsed = configSchema.parse({
        ...minimalConfig,
        mango_directory: { issuer, idp_id, allowed_clients }
    });

    assert.deepEqual(parsed.mango_directory?.services, {});
});

test("mango_directory parses services", () => {
    const service = {
        local_url: "http://192.168.1.2:8096",
        android_package: "org.jellyfin.mobile"
    };
    const parsed = configSchema.parse({
        ...minimalConfig,
        mango_directory: {
            ...directoryConfig,
            services: { "Jellyfin.example.test": service }
        }
    });

    assert.deepEqual(parsed.mango_directory, {
        ...directoryConfig,
        services: { "jellyfin.example.test": service }
    });
});

test("mango_directory rejects non-http local_url", () => {
    assert.throws(
        () =>
            configSchema.parse({
                ...minimalConfig,
                mango_directory: {
                    ...directoryConfig,
                    services: {
                        "x.example.test": { local_url: "ftp://1.2.3.4" }
                    }
                }
            }),
        /local_url/
    );
});

test("mango_directory requires https issuer and at least one client", () => {
    const parse = (overrides: Partial<typeof directoryConfig>) =>
        configSchema.parse({
            ...minimalConfig,
            mango_directory: { ...directoryConfig, ...overrides }
        });

    assert.throws(() => parse({ issuer: "http://id.example.test" }), /issuer/);
    assert.throws(() => parse({ allowed_clients: [] }), /allowed_clients/);
    assert.equal(
        parse({ issuer: "http://id.localhost" }).mango_directory?.issuer,
        "http://id.localhost"
    );
});

for (const [component, issuer] of Object.entries({
    userinfo: "https://user:password@id.example.test",
    "empty userinfo": "https://@id.example.test",
    "query string": "https://id.example.test?mode=oidc",
    "empty query string": "https://id.example.test?",
    fragment: "https://id.example.test#oidc",
    "empty fragment": "https://id.example.test#",
    "query string on .localhost": "http://id.localhost?mode=oidc"
})) {
    test(`mango_directory rejects an issuer with ${component}`, () => {
        assert.throws(
            () =>
                configSchema.parse({
                    ...minimalConfig,
                    mango_directory: { ...directoryConfig, issuer }
                }),
            /issuer/
        );
    });
}

test("mango_directory app_client_id must be an allowed client", () => {
    const parse = (app_client_id: string) =>
        configSchema.parse({
            ...minimalConfig,
            mango_directory: { ...directoryConfig, app_client_id }
        });

    assert.equal(
        parse("mango-inicio").mango_directory?.app_client_id,
        "mango-inicio"
    );
    assert.throws(() => parse("other"), /app_client_id/);
});
