import { build } from "@server/build";
import { db, userOrgs, users } from "@server/db";
import config from "@server/lib/config";
import {
    getUserResources,
    type GetUserResourcesResponse
} from "@server/routers/resource/getUserResources";
import { and, asc, eq } from "drizzle-orm";
import type { NextFunction, Request, Response } from "express";
import { buildDirectory } from "./buildDirectory";
import {
    createTokenVerifier,
    TokenError,
    type TokenClaims
} from "./verifyToken";

type DirectoryConfig = NonNullable<
    ReturnType<typeof config.getRawConfig>["mango_directory"]
>;

export async function findMangoUser(
    idpId: number,
    sub: string
): Promise<{ userId: string } | null> {
    const [user] = await db
        .select({ userId: users.userId })
        .from(users)
        .where(
            and(eq(users.idpId, idpId), eq(users.username, sub.toLowerCase()))
        )
        .limit(1);
    return user ?? null;
}

async function listPublicResources(orgId: string, user: { userId: string }) {
    let body: GetUserResourcesResponse | undefined;
    const request = { params: { orgId }, user } as unknown as Request;
    const response = {
        status: () => response,
        send: (result: GetUserResourcesResponse) => {
            body = result;
        }
    };

    // shortcut: reutiliza el handler de Pangolin para no duplicar permisos; extraer función si upstream la expone
    await getUserResources(request, response as unknown as Response, () => {
        body = undefined;
    });
    if (!body?.success) throw new Error("Unable to load user resources");
    return { orgId, resources: body.data.resources };
}

export function createMangoDirectory(
    settings: DirectoryConfig | undefined,
    verify?: (token: string) => Promise<TokenClaims>
) {
    const verifyToken =
        verify ??
        (settings &&
            createTokenVerifier({
                issuer: settings.issuer,
                allowedClients: settings.allowed_clients
            }));

    return async (
        req: Request,
        res: Response,
        next: NextFunction
    ): Promise<void> => {
        res.set("Cache-Control", "no-store");
        if (!settings || !verifyToken) {
            res.status(404).json({ error: "Directory unavailable" });
            return;
        }

        const token = /^Bearer +(\S+)$/i.exec(
            req.headers.authorization ?? ""
        )?.[1];
        if (!token) {
            res.status(401).json({ error: "Bearer token required" });
            return;
        }

        try {
            const { sub } = await verifyToken(token);
            const user = await findMangoUser(settings.idp_id, sub);
            if (!user) {
                res.status(401).json({
                    error: "Primero entra una vez en la web de Mango"
                });
                return;
            }

            const memberships = await db
                .select({ orgId: userOrgs.orgId })
                .from(userOrgs)
                .where(eq(userOrgs.userId, user.userId))
                .orderBy(asc(userOrgs.orgId));
            const orgs = [];
            for (const { orgId } of memberships) {
                orgs.push(await listPublicResources(orgId, user));
            }
            res.json(buildDirectory(orgs, settings.services));
        } catch (error) {
            if (error instanceof TokenError) {
                res.status(error.status).json({ error: error.message });
                return;
            }
            next(new Error("Unable to load Mango directory"));
        }
    };
}

// Enterprise organization policies require a Pangolin session.
export const mangoDirectory = createMangoDirectory(
    build === "oss" ? config.getRawConfig().mango_directory : undefined
);
