import assert from "node:assert/strict";
import { after, before, test } from "node:test";
import type { NextFunction, Request, Response } from "express";
import {
    db,
    idp,
    orgs,
    resources,
    roles,
    userResources,
    users
} from "@server/db";
import {
    cleanUpDeletedUserClients,
    detachIdpUsers
} from "@server/lib/userDeletion";
import { assignUserToOrg } from "@server/lib/userOrg";
import { createTestOrg, deleteTestOrg, testId } from "@test/db";
import { eq } from "drizzle-orm";
import { createMangoDirectory, findMangoUser } from "./handler";
import { TokenError } from "./verifyToken";

const issuer = "https://id.example.test";
const client = "mango-inicio";
const mixedCaseSub = testId("MixedCase");
const sub = mixedCaseSub.toLowerCase();
const userId = testId("user");
const otherUserId = testId("user");
const idpIds: number[] = [];
let orgId: string;

before(async () => {
    for (const fixtureUserId of [userId, otherUserId]) {
        const [{ idpId }] = await db
            .insert(idp)
            .values({ name: testId("idp"), type: "oidc" })
            .returning({ idpId: idp.idpId });
        idpIds.push(idpId);
        await db.insert(users).values({
            userId: fixtureUserId,
            idpId,
            username: sub,
            type: "oidc",
            dateCreated: new Date().toISOString()
        });
    }
    orgId = await createTestOrg();
});

after(async () => {
    for (const idpId of idpIds) {
        const deletedClients = await db.transaction(async (trx) => {
            const clients = await detachIdpUsers(idpId, trx);
            await trx.delete(idp).where(eq(idp.idpId, idpId));
            return clients;
        });
        cleanUpDeletedUserClients(deletedClients);
    }
    if (orgId) await deleteTestOrg(orgId);
});

function directoryConfig() {
    return {
        issuer,
        idp_id: idpIds[0],
        allowed_clients: [client],
        services: {}
    };
}

async function requestDirectory(
    handler: ReturnType<typeof createMangoDirectory>,
    authorization?: string
) {
    const req = { headers: { authorization } } as Request;
    let status = 200;
    let body: unknown;
    const res = {
        set() {
            return this;
        },
        status(code: number) {
            status = code;
            return this;
        },
        json(value: unknown) {
            body = value;
            return this;
        }
    } as unknown as Response;
    await handler(req, res, ((error?: unknown) => {
        throw error ?? new Error("Expected the directory handler to respond");
    }) as NextFunction);
    return { status, body };
}

test("returns 404 when mango_directory not configured", async () => {
    assert.equal(
        (await requestDirectory(createMangoDirectory(undefined))).status,
        404
    );
});

test("returns 401 without bearer token", async () => {
    const handler = createMangoDirectory(directoryConfig(), async () => {
        assert.fail("Verifier called without a bearer token");
    });
    assert.equal((await requestDirectory(handler)).status, 401);
});

test("returns 401 with message to sign in on the web when user not found", async () => {
    const handler = createMangoDirectory(directoryConfig(), async () => ({
        sub: testId("unlinked"),
        iss: issuer,
        aud: client
    }));
    const { status, body } = await requestDirectory(handler, "Bearer fixture");
    assert.equal(status, 401);
    assert.match(
        (body as { error: string }).error,
        /entra una vez en la web de Mango/
    );
});

test("findMangoUser matches users.idpId and users.username = sub", async () => {
    assert.deepEqual(await findMangoUser(idpIds[0], sub), { userId });
    assert.deepEqual(await findMangoUser(idpIds[1], sub), {
        userId: otherUserId
    });
    assert.equal(await findMangoUser(idpIds[0], userId), null);
});

test("findMangoUser matches a mixed-case subject to the web login username", async () => {
    assert.deepEqual(await findMangoUser(idpIds[0], mixedCaseSub), { userId });
});

test("returns directory for a linked user", async () => {
    const [org] = await db.select().from(orgs).where(eq(orgs.orgId, orgId));
    const [{ roleId }] = await db
        .insert(roles)
        .values({ orgId, name: testId("role") })
        .returning({ roleId: roles.roleId });
    await assignUserToOrg(org, { orgId, userId }, [roleId]);

    const fullDomain = `${testId("jellyfin")}.example.test`;
    const [{ resourceId }] = await db
        .insert(resources)
        .values({
            orgId,
            niceId: testId("resource"),
            name: "Jellyfin",
            fullDomain,
            ssl: true
        })
        .returning({ resourceId: resources.resourceId });
    await db.insert(userResources).values({ resourceId, userId });
    await db.insert(resources).values({
        orgId,
        niceId: testId("ungranted"),
        name: "Ungranted",
        fullDomain: `${testId("ungranted")}.example.test`,
        ssl: true
    });

    const handler = createMangoDirectory(directoryConfig(), async (token) => {
        assert.equal(token, "fixture");
        return { sub, iss: issuer, aud: client };
    });
    assert.deepEqual(await requestDirectory(handler, "Bearer fixture"), {
        status: 200,
        body: {
            version: 1,
            orgs: [
                {
                    orgId,
                    services: [
                        {
                            id: resourceId,
                            name: "Jellyfin",
                            publicUrl: `https://${fullDomain}`,
                            localUrl: null,
                            androidPackage: null
                        }
                    ]
                }
            ]
        }
    });
});

test("returns 503 when the token verifier cannot reach Pocket ID", async () => {
    const handler = createMangoDirectory(directoryConfig(), async () => {
        throw new TokenError(503);
    });
    assert.equal(
        (await requestDirectory(handler, "Bearer fixture")).status,
        503
    );
});
