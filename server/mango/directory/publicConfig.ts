import config from "@server/lib/config";
import { build } from "@server/build";
import type { Request, Response } from "express";

type DirectoryConfig = NonNullable<
    ReturnType<typeof config.getRawConfig>["mango_directory"]
>;

// Lets an app find the OIDC issuer (and its own client id) from the Mango address alone.
export function createDirectoryPublicConfig(
    settings: DirectoryConfig | undefined
) {
    return (_req: Request, res: Response, _next: unknown): void => {
        res.set("Cache-Control", "no-store");
        if (!settings) {
            res.status(404).json({ error: "Directory unavailable" });
            return;
        }
        res.json({
            issuer: settings.issuer,
            clientId: settings.app_client_id ?? null
        });
    };
}

export const directoryPublicConfig = createDirectoryPublicConfig(
    build === "oss" ? config.getRawConfig().mango_directory : undefined
);
