import assert from "node:assert/strict";
import { test } from "node:test";
import { buildDirectory } from "./buildDirectory";

const jellyfin = {
    resourceId: 12,
    name: "Jellyfin",
    domain: "https://jellyfin.example.test",
    enabled: true
};
const services = {
    "jellyfin.example.test": {
        local_url: "http://192.168.1.2:8096",
        android_package: "org.jellyfin.mobile"
    }
};

test("maps local_url and android_package by host", () => {
    assert.deepEqual(
        buildDirectory([{ orgId: "casa", resources: [jellyfin] }], services),
        {
            version: 1,
            orgs: [
                {
                    orgId: "casa",
                    services: [
                        {
                            id: 12,
                            name: "Jellyfin",
                            publicUrl: "https://jellyfin.example.test",
                            localUrl: "http://192.168.1.2:8096",
                            androidPackage: "org.jellyfin.mobile"
                        }
                    ]
                }
            ]
        }
    );
});

test("host match is case-insensitive", () => {
    const resource = { ...jellyfin, domain: "https://Jellyfin.Example.test" };
    const directory = buildDirectory(
        [{ orgId: "casa", resources: [resource] }],
        services
    );
    assert.equal(
        directory.orgs[0].services[0].localUrl,
        "http://192.168.1.2:8096"
    );
});

test("services without config get nulls", () => {
    const directory = buildDirectory(
        [{ orgId: "casa", resources: [jellyfin] }],
        {}
    );
    const [service] = directory.orgs[0].services;
    assert.equal(service.localUrl, null);
    assert.equal(service.androidPackage, null);
});

test("disabled resources are left out", () => {
    const directory = buildDirectory(
        [{ orgId: "casa", resources: [{ ...jellyfin, enabled: false }] }],
        services
    );
    assert.deepEqual(directory.orgs, [{ orgId: "casa", services: [] }]);
});

test("services sorted by name", () => {
    const navidrome = { ...jellyfin, resourceId: 13, name: "Navidrome" };
    const openCloud = { ...jellyfin, resourceId: 14, name: "OpenCloud" };
    const directory = buildDirectory(
        [{ orgId: "casa", resources: [openCloud, navidrome, jellyfin] }],
        services
    );
    assert.deepEqual(
        directory.orgs[0].services.map(({ name }) => name),
        ["Jellyfin", "Navidrome", "OpenCloud"]
    );
});

test("resources without a public domain are left out", () => {
    const directory = buildDirectory(
        [
            {
                orgId: "casa",
                resources: [{ ...jellyfin, domain: "http://null" }]
            }
        ],
        services
    );
    assert.deepEqual(directory.orgs, [{ orgId: "casa", services: [] }]);
});
