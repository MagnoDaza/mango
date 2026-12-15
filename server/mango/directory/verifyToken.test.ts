import assert from "node:assert/strict";
import { generateKeyPairSync } from "node:crypto";
import { test } from "node:test";
import jwt from "jsonwebtoken";
import { createTokenVerifier, TokenError } from "./verifyToken";

const issuer = "https://id.example.test";
const discoveryUrl = `${issuer}/.well-known/openid-configuration`;
const jwksUrl = `${issuer}/jwks`;
const client = "mango-inicio";
const now = Date.UTC(2026, 11, 9);
const claims = {
    sub: "pocket-user",
    iss: issuer,
    aud: client,
    exp: now / 1000 + 3600
};

function generateKey(kid: string) {
    const { privateKey, publicKey } = generateKeyPairSync("rsa", {
        modulusLength: 2048
    });
    return { privateKey, jwk: { ...publicKey.export({ format: "jwk" }), kid } };
}

const k1 = generateKey("k1");
const k2 = generateKey("k2");

function sign(
    overrides: Partial<jwt.JwtPayload> = {},
    key = k1,
    typ = "at+jwt"
) {
    return jwt.sign({ ...claims, ...overrides }, key.privateKey, {
        algorithm: "RS256",
        header: { alg: "RS256", kid: key.jwk.kid, typ }
    });
}

function setup(getKeys = () => [k1.jwk], clock = () => now) {
    const urls: string[] = [];
    const verify = createTokenVerifier({
        issuer,
        allowedClients: [client],
        now: clock,
        fetchJson: async (url) => {
            urls.push(url);
            if (url === discoveryUrl) return { issuer, jwks_uri: jwksUrl };
            assert.equal(url, jwksUrl);
            return { keys: getKeys() };
        }
    });
    return { urls, verify };
}

test("accepts a valid token", async () => {
    const { verify } = setup();
    const aud = [issuer, client];
    assert.deepEqual(await verify(sign({ aud })), {
        sub: claims.sub,
        aud,
        iss: issuer
    });
});

test("rejects wrong issuer", async () => {
    const { verify } = setup();
    await assert.rejects(verify(sign({ iss: "https://other.example.test" })), {
        name: TokenError.name,
        status: 401
    });
});

for (const [description, discovery] of [
    ["a missing issuer", { jwks_uri: jwksUrl }],
    ["a mismatched issuer", { issuer: `${issuer}/`, jwks_uri: jwksUrl }]
] as const) {
    test(`rejects discovery with ${description} before fetching JWKS`, async () => {
        const urls: string[] = [];
        const verify = createTokenVerifier({
            issuer,
            allowedClients: [client],
            now: () => now,
            fetchJson: async (url) => {
                urls.push(url);
                return url === discoveryUrl ? discovery : { keys: [k1.jwk] };
            }
        });

        await assert.rejects(verify(sign()), {
            name: TokenError.name,
            status: 503
        });
        assert.deepEqual(urls, [discoveryUrl]);
    });
}

test("rejects expired token", async () => {
    const { verify } = setup();
    await assert.rejects(verify(sign({ exp: now / 1000 - 1 })), {
        name: TokenError.name,
        status: 401
    });
});

test("rejects audience not in allowed_clients", async () => {
    const { verify } = setup();
    await assert.rejects(verify(sign({ aud: "other" })), {
        name: TokenError.name,
        status: 401
    });
});

test("rejects token signed with unknown key", async () => {
    const { urls, verify } = setup();
    await assert.rejects(verify(sign({}, k2)), {
        name: TokenError.name,
        status: 401
    });
    assert.equal(urls.filter((url) => url === jwksUrl).length, 1);
});

test("reloads JWKS on unknown kid", async () => {
    let key = k1.jwk;
    const { urls, verify } = setup(() => [key]);
    await verify(sign());
    key = k2.jwk;

    assert.equal((await verify(sign({}, k2))).sub, claims.sub);
    assert.equal(urls.filter((url) => url === jwksUrl).length, 2);
});

for (const [description, keys] of [
    ["empty", []],
    ["unimportable", [{ kty: "RSA", kid: k2.jwk.kid }]],
    ["non-signing", [{ ...k2.jwk, use: "enc" }]]
] as const) {
    test(`returns 503 and keeps cached signing keys when refreshed JWKS is ${description}`, async () => {
        let currentKeys = [k1.jwk];
        const { urls, verify } = setup(() => currentKeys);
        const token = sign();
        await verify(token);
        currentKeys = [...keys];

        await assert.rejects(verify(sign({}, k2)), {
            name: TokenError.name,
            status: 503
        });
        const fetchCount = urls.length;
        assert.equal((await verify(token)).sub, claims.sub);
        assert.equal(urls.length, fetchCount);
    });
}

test("uses valid signing keys alongside keys that fail to import", async () => {
    const { verify } = setup(() => [{ kty: "RSA", kid: k1.jwk.kid }, k1.jwk]);

    assert.equal((await verify(sign())).sub, claims.sub);
});

test("returns 503 when issuer unreachable and retries next time", async () => {
    let reachesJwks = false;
    const { verify } = setup(() => {
        if (!reachesJwks) throw new Error("JWKS unreachable");
        return [k1.jwk];
    });
    const token = sign();
    await assert.rejects(verify(token), { name: TokenError.name, status: 503 });

    reachesJwks = true;
    assert.equal((await verify(token)).sub, claims.sub);
});

test("rejects alg none", async () => {
    const { urls, verify } = setup();
    const header = Buffer.from(
        JSON.stringify({ alg: "none", kid: "k1", typ: "at+jwt" })
    ).toString("base64url");
    const payload = Buffer.from(JSON.stringify(claims)).toString("base64url");

    await assert.rejects(verify(`${header}.${payload}.`), {
        name: TokenError.name,
        status: 401
    });
    assert.deepEqual(urls, []);
});

test("rejects a signed token without expiration", async () => {
    const { verify } = setup();
    const { exp, ...withoutExpiry } = claims;
    const token = jwt.sign(withoutExpiry, k1.privateKey, {
        algorithm: "RS256",
        header: { alg: "RS256", kid: "k1", typ: "at+jwt" }
    });
    await assert.rejects(verify(token), { name: TokenError.name, status: 401 });
});

test("accepts legacy Pocket ID access tokens and rejects ID tokens", async () => {
    const { verify } = setup();
    assert.equal(
        (await verify(sign({ type: "oauth-access-token" }, k1, "JWT"))).sub,
        claims.sub
    );
    await assert.rejects(verify(sign({}, k1, "JWT")), {
        name: TokenError.name,
        status: 401
    });
});

test("reuses JWKS for ten minutes", async () => {
    let time = now;
    const { urls, verify } = setup(undefined, () => time);
    const token = sign();
    await verify(token);
    time += 10 * 60 * 1000 - 1;
    await verify(token);
    assert.equal(urls.filter((url) => url === jwksUrl).length, 1);
    time += 1;
    await verify(token);
    assert.equal(urls.filter((url) => url === jwksUrl).length, 2);
});

test("unknown kids cannot force a JWKS refetch on every request", async () => {
    let clock = now;
    const { urls, verify } = setup(() => [k1.jwk], () => clock);
    await verify(sign());
    const before = urls.length;
    for (let i = 0; i < 5; i++) {
        await assert.rejects(verify(sign({}, k2)), { status: 401 });
    }
    // one refetch allowed, then cooldown
    assert.equal(urls.length, before + 2);
    clock += 60 * 1000;
    await assert.rejects(verify(sign({}, k2)), { status: 401 });
    assert.equal(urls.length, before + 4);
});

test("returns 503 when the issuer answers with something that is not a JWKS", async () => {
    const verify = createTokenVerifier({
        issuer,
        allowedClients: [client],
        now: () => now,
        fetchJson: async () => undefined
    });
    await assert.rejects(verify(sign()), { status: 503 });
});
