import assert from "node:assert/strict";
import { test } from "node:test";
import type { Request, Response } from "express";
import { createDirectoryPublicConfig } from "./publicConfig";

const settings = {
    issuer: "https://id.example.test",
    idp_id: 1,
    allowed_clients: ["mango-inicio"],
    services: {}
};

function call(handler: ReturnType<typeof createDirectoryPublicConfig>) {
    const out = { code: 200, body: undefined as unknown, headers: {} as Record<string, string> };
    const res = {
        set(name: string, value: string) {
            out.headers[name] = value;
            return res;
        },
        status(code: number) {
            out.code = code;
            return res;
        },
        json(body: unknown) {
            out.body = body;
            return res;
        }
    } as unknown as Response;
    handler({} as Request, res, () => {});
    return out;
}

test("returns issuer and clientId", () => {
    const out = call(
        createDirectoryPublicConfig({ ...settings, app_client_id: "abc" })
    );
    assert.equal(out.code, 200);
    assert.deepEqual(out.body, { issuer: settings.issuer, clientId: "abc" });
    assert.equal(out.headers["Cache-Control"], "no-store");
});

test("clientId null when app_client_id missing", () => {
    assert.deepEqual(call(createDirectoryPublicConfig(settings)).body, {
        issuer: settings.issuer,
        clientId: null
    });
});

test("404 without settings", () => {
    const out = call(createDirectoryPublicConfig(undefined));
    assert.equal(out.code, 404);
    assert.deepEqual(out.body, { error: "Directory unavailable" });
});
