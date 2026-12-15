import { createPublicKey, type KeyObject } from "node:crypto";
import jwt, { type Algorithm } from "jsonwebtoken";
import { z } from "zod";

export type TokenClaims = { sub: string; aud: string | string[]; iss: string };

export class TokenError extends Error {
    constructor(public readonly status: 401 | 503) {
        super(
            status === 401
                ? "Invalid access token"
                : "Identity provider unavailable"
        );
        this.name = "TokenError";
    }
}

const algorithms: Algorithm[] = ["RS256", "ES256"];
const jwksTtlMs = 10 * 60 * 1000;
// Unknown kids come from the token, so an attacker controls them: limit the refetches they cause
const forcedRefetchCooldownMs = 30 * 1000;
const claimsSchema = z.object({
    sub: z.string().min(1),
    aud: z.union([z.string().min(1), z.array(z.string().min(1)).min(1)]),
    iss: z.string(),
    exp: z.number(),
    type: z.string().optional()
});
const discoverySchema = z.object({ issuer: z.string(), jwks_uri: z.url() });
const jwksSchema = z.object({
    keys: z.array(
        z.looseObject({
            kid: z.string().optional(),
            kty: z.string(),
            use: z.string().optional(),
            alg: z.string().optional()
        })
    )
});
type SigningKey = { kid: string; alg: Algorithm; publicKey: KeyObject };

async function fetchJsonWithTimeout(url: string): Promise<unknown> {
    const response = await fetch(url, {
        signal: AbortSignal.timeout(5000),
        redirect: "error"
    });
    if (!response.ok) throw new Error("Identity provider request failed");

    try {
        return await response.json();
    } catch (error) {
        if (error instanceof SyntaxError) return undefined;
        throw error;
    }
}

export function createTokenVerifier({
    issuer,
    allowedClients,
    fetchJson = fetchJsonWithTimeout,
    now = Date.now
}: {
    issuer: string;
    allowedClients: string[];
    fetchJson?: (url: string) => Promise<unknown>;
    now?: () => number;
}): (token: string) => Promise<TokenClaims> {
    const discoveryUrl = `${issuer.replace(/\/$/, "")}/.well-known/openid-configuration`;
    let cached: { keys: SigningKey[]; expiresAt: number } | undefined;
    let pending: Promise<SigningKey[]> | undefined;
    let lastForcedRefetch = -Infinity;

    async function readJson(url: string) {
        try {
            return await fetchJson(url);
        } catch {
            throw new TokenError(503);
        }
    }

    async function refreshKeys(): Promise<SigningKey[]> {
        const discovery = discoverySchema.safeParse(
            await readJson(discoveryUrl)
        );
        if (!discovery.success || discovery.data.issuer !== issuer) {
            throw new TokenError(503);
        }
        const { jwks_uri } = discovery.data;
        const url = new URL(jwks_uri);
        if (
            url.protocol !== "https:" &&
            !(
                issuer.startsWith("http://") &&
                url.protocol === "http:" &&
                url.hostname.endsWith(".localhost")
            )
        ) {
            throw new TokenError(401);
        }

        const jwks = jwksSchema.safeParse(await readJson(jwks_uri));
        if (!jwks.success) throw new TokenError(503);
        const keys: SigningKey[] = [];
        for (const jwk of jwks.data.keys) {
            const { kid, use } = jwk;
            const alg =
                jwk.kty === "RSA"
                    ? "RS256"
                    : jwk.kty === "EC" && jwk.crv === "P-256"
                      ? "ES256"
                      : undefined;
            if (
                !kid ||
                (use && use !== "sig") ||
                !alg ||
                (jwk.alg && jwk.alg !== alg)
            ) {
                continue;
            }
            try {
                keys.push({
                    kid,
                    alg,
                    publicKey: createPublicKey({ key: jwk, format: "jwk" })
                });
            } catch {
                // Other keys in the set may still be usable.
            }
        }
        if (keys.length === 0) throw new TokenError(503);
        cached = { keys, expiresAt: now() + jwksTtlMs };
        return keys;
    }

    function loadKeys(): Promise<SigningKey[]> {
        pending ??= refreshKeys().finally(() => {
            pending = undefined;
        });
        return pending;
    }

    return async (token) => {
        try {
            const decoded = jwt.decode(token, { complete: true });
            if (!decoded) throw new TokenError(401);
            const { alg, kid, typ } = decoded.header;
            if (!kid || !algorithms.some((algorithm) => algorithm === alg)) {
                throw new TokenError(401);
            }

            const claims = claimsSchema.parse(decoded.payload);
            const audience = [claims.aud]
                .flat()
                .find((value) => allowedClients.includes(value));
            if (
                (typ !== "at+jwt" &&
                    typ !== "application/at+jwt" &&
                    claims.type !== "oauth-access-token") ||
                claims.iss !== issuer ||
                claims.exp <= Math.floor(now() / 1000) ||
                !audience
            ) {
                throw new TokenError(401);
            }

            const findKey = (keys: SigningKey[]) =>
                keys.find((key) => key.kid === kid);
            const fresh = cached && cached.expiresAt > now();
            let key = findKey(fresh ? cached!.keys : await loadKeys());
            if (
                !key &&
                fresh &&
                now() - lastForcedRefetch >= forcedRefetchCooldownMs
            ) {
                lastForcedRefetch = now();
                key = findKey(await loadKeys());
            }
            if (!key || key.alg !== alg) {
                throw new TokenError(401);
            }

            jwt.verify(token, key.publicKey, {
                algorithms,
                issuer,
                audience,
                clockTimestamp: Math.floor(now() / 1000)
            });
            const { sub, aud, iss } = claims;
            return { sub, aud, iss };
        } catch (error) {
            if (error instanceof TokenError) throw error;
            throw new TokenError(401);
        }
    };
}
