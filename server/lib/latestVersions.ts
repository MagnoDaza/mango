import { createHash } from "node:crypto";

const FETCH_TIMEOUT_MS = 5000;
const VERSIONS_REFRESH_SECONDS = 15 * 60;

export type AutoUpdateInfo = {
    // Release tag that self-updating agents should move to.
    version: string;
    // release asset filename -> sha256 hex
    assetDigests: Record<string, string>;
};

export type ProductVersion = {
    latestVersion: string;
    releaseNotes: string;
    autoUpdate?: AutoUpdateInfo;
};

// Keep the legacy "panglin-node" spelling for versions feed compatibility.
export type ProductName =
    | "pangolin"
    | "newt"
    | "cli"
    | "olm"
    | "windows"
    | "linux"
    | "android"
    | "panglin-node"
    | "ios"
    | "mac";

export type LatestVersions = Partial<Record<ProductName, ProductVersion>>;

const inflight = new Map<string, Promise<LatestVersions | null>>();

async function fetchLatestVersions(
    upstreamUrl: string,
    cacheKey: string,
    stored: LatestVersions | undefined
): Promise<LatestVersions | null> {
    const { regionalCache: cache } = await import("#dynamic/lib/cache");
    const { default: logger } = await import("@server/logger");

    try {
        const res = await fetch(upstreamUrl, {
            signal: AbortSignal.timeout(FETCH_TIMEOUT_MS)
        });

        if (!res.ok) {
            logger.warn(
                `Failed to fetch latest versions: ${res.status} ${res.statusText}`
            );
            return stored ?? null;
        }

        const body = await res.json();
        const data = body?.data;
        if (!data || typeof data !== "object" || Array.isArray(data)) {
            logger.warn("Versions endpoint returned no version data");
            return stored ?? null;
        }

        // Keep products the API couldn't resolve this time from the last
        // good response, so a partial refresh never loses data.
        const versions: LatestVersions = { ...stored, ...data };

        await cache.set(cacheKey, versions, 0);
        await cache.set(`${cacheKey}:fresh`, true, VERSIONS_REFRESH_SECONDS);
        return versions;
    } catch (error: any) {
        if (error?.name === "TimeoutError" || error?.name === "AbortError") {
            logger.warn(
                `Request for latest versions timed out (${FETCH_TIMEOUT_MS}ms)`
            );
        } else {
            logger.warn(
                "Error fetching latest versions:",
                error?.message || error
            );
        }
        return stored ?? null;
    }
}

/**
 * Rechecks the configured versions feed every 15 minutes. The last good
 * response remains available when the feed is unreachable.
 */
export async function getLatestVersions(
    upstreamUrl?: string
): Promise<LatestVersions | null> {
    if (!upstreamUrl) {
        return null;
    }

    const { regionalCache: cache } = await import("#dynamic/lib/cache");
    const digest = createHash("sha256").update(upstreamUrl).digest("hex");
    const cacheKey = `cache:latestVersions:${digest}`;
    const stored = await cache.get<LatestVersions>(cacheKey);
    if (stored && (await cache.has(`${cacheKey}:fresh`))) {
        return stored;
    }

    // Collapse concurrent refreshes in this process into one request.
    let refresh = inflight.get(cacheKey);
    if (!refresh) {
        refresh = fetchLatestVersions(upstreamUrl, cacheKey, stored).finally(
            () => inflight.delete(cacheKey)
        );
        inflight.set(cacheKey, refresh);
    }
    return refresh;
}

export async function getLatestVersion(
    product: ProductName
): Promise<ProductVersion | null> {
    const { default: config } = await import("@server/lib/config");
    const versions = await getLatestVersions(
        config.getRawConfig().versions?.upstream_url
    );
    return versions?.[product] ?? null;
}
