import type { NextFunction, Response } from "express";
import createHttpError from "http-errors";
import semver from "semver";
import config from "@server/lib/config";
import { getLatestVersions } from "@server/lib/latestVersions";
import response from "@server/lib/response";
import HttpCode from "@server/types/HttpCode";

export type GetNewtVersionResponse = {
    latestVersion: string;
    currentIsLatest: boolean;
    downloadUrl: string;
    sha256: string;
};

// Asset and repo names published by the MagnoDaza/mango-{newt,cli} release workflows.
export function releaseAsset(
    downloadBaseUrl: string,
    agentName: "newt" | "cli",
    version: string,
    platform: string
) {
    const binaryPrefix = agentName === "cli" ? "mango-cli" : "newt";
    const binaryName = platform.includes("windows")
        ? `${binaryPrefix}_${platform}.exe`
        : `${binaryPrefix}_${platform}`;
    const downloadUrl = new URL(downloadBaseUrl);
    const basePath = downloadUrl.pathname.replace(/\/+$/, "");
    downloadUrl.pathname = `${basePath}/mango-${agentName}/releases/download/${encodeURIComponent(version)}/${encodeURIComponent(binaryName)}`;
    return { binaryName, downloadUrl };
}

export async function sendNewtVersion(
    res: Response,
    next: NextFunction,
    {
        agentName,
        currentVersion,
        platform,
        updatesEnabled
    }: {
        agentName: "newt" | "cli";
        currentVersion: string | null;
        platform: string;
        updatesEnabled: boolean;
    }
) {
    const source = updatesEnabled ? config.getRawConfig().versions : undefined;
    if (!source) {
        return response<GetNewtVersionResponse>(res, {
            data: {
                latestVersion: currentVersion ?? "",
                currentIsLatest: true,
                downloadUrl: "",
                sha256: ""
            },
            success: true,
            error: false,
            message: "Auto-updates are disabled",
            status: HttpCode.NO_CONTENT
        });
    }

    // Newt and the Pangolin CLI compare against their own release lines.
    const versions = await getLatestVersions(source.upstream_url);
    const releaseInfo = versions?.[agentName]?.autoUpdate;
    const { default: logger } = await import("@server/logger");

    if (!releaseInfo) {
        logger.warn(
            `Unable to determine the latest ${agentName} version for auto-update`
        );
        return next(
            createHttpError(
                HttpCode.SERVICE_UNAVAILABLE,
                `Unable to determine latest ${agentName} version`
            )
        );
    }

    const latestVersion = releaseInfo.version;
    const { binaryName, downloadUrl } = releaseAsset(
        source.download_base_url,
        agentName,
        latestVersion,
        platform
    );

    const sha256 = releaseInfo.assetDigests[binaryName] ?? "";
    if (!sha256) {
        logger.warn(
            `No sha256 digest found for ${binaryName} in ${agentName} release ${latestVersion}`
        );
    }

    let currentIsLatest = false;
    const latest = semver.coerce(latestVersion);
    const current = currentVersion ? semver.coerce(currentVersion) : null;
    if (latest && current) {
        currentIsLatest = !semver.lt(current, latest);
    } else if (agentName === "cli") {
        // Avoid restart loops for CLI installs that report an unknown version.
        currentIsLatest = true;
    }

    return response<GetNewtVersionResponse>(res, {
        data: {
            latestVersion,
            currentIsLatest,
            downloadUrl: downloadUrl.toString(),
            sha256
        },
        success: true,
        error: false,
        message: "Version info retrieved successfully",
        status: HttpCode.OK
    });
}
