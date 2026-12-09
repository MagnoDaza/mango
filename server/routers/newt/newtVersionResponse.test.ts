import type { Response } from "express";
import assert from "node:assert/strict";
import fs from "node:fs";
import { test } from "node:test";
import { configFilePath1 } from "@server/lib/consts";
import HttpCode from "@server/types/HttpCode";

test("a Newt version check returns 204 when no source is configured", async (t) => {
    const fetch = t.mock.method(globalThis, "fetch", () => {
        throw new Error("Unexpected fetch");
    });
    const existsSync = fs.existsSync;
    const readFileSync = fs.readFileSync;
    const configExists = t.mock.method(
        fs,
        "existsSync",
        (path: Parameters<typeof existsSync>[0]) =>
            path === configFilePath1 || existsSync(path)
    );
    const configRead = t.mock.method(
        fs,
        "readFileSync",
        (...args: Parameters<typeof readFileSync>) =>
            args[0] === configFilePath1
                ? JSON.stringify({
                      app: { dashboard_url: "https://dashboard.example.test" },
                      domains: { main: { base_domain: "example.test" } },
                      server: { secret: "test-secret" },
                      gerbil: { base_endpoint: "dashboard.example.test" }
                  })
                : readFileSync(...args)
    );
    const { sendNewtVersion } = await import("./newtVersionResponse");
    configExists.mock.restore();
    configRead.mock.restore();

    const send = t.mock.fn();
    const status = t.mock.fn((_code: number) => ({ send }));
    const next = t.mock.fn();

    await sendNewtVersion({ status } as unknown as Response, next, {
        agentName: "newt",
        currentVersion: "1.0.0",
        platform: "linux_amd64",
        updatesEnabled: true
    });

    assert.equal(fetch.mock.callCount(), 0);
    assert.equal(status.mock.calls[0]?.arguments[0], HttpCode.NO_CONTENT);
    assert.equal(next.mock.callCount(), 0);
});

test("release asset URLs point at the Mango release repos", async () => {
    const { releaseAsset } = await import("./newtVersionResponse");
    assert.equal(
        releaseAsset(
            "https://github.com/MagnoDaza/",
            "newt",
            "v1.2.3",
            "linux_amd64"
        ).downloadUrl.toString(),
        "https://github.com/MagnoDaza/mango-newt/releases/download/v1.2.3/newt_linux_amd64"
    );
    const cli = releaseAsset(
        "https://github.com/MagnoDaza",
        "cli",
        "v1.2.3",
        "windows_amd64"
    );
    assert.equal(cli.binaryName, "mango-cli_windows_amd64.exe");
    assert.equal(
        cli.downloadUrl.toString(),
        "https://github.com/MagnoDaza/mango-cli/releases/download/v1.2.3/mango-cli_windows_amd64.exe"
    );
});
