import type { GetUserResourcesResponse } from "@server/routers/resource/getUserResources";

export type DirectoryService = {
    id: number;
    name: string;
    publicUrl: string;
    localUrl: string | null;
    androidPackage: string | null;
};

export type Directory = {
    version: 1;
    orgs: Array<{ orgId: string; services: DirectoryService[] }>;
};

type PublicResource = Pick<
    GetUserResourcesResponse["data"]["resources"][number],
    "resourceId" | "name" | "domain" | "enabled"
>;

export function buildDirectory(
    orgs: Array<{ orgId: string; resources: PublicResource[] }>,
    services: Record<string, { local_url?: string; android_package?: string }>
): Directory {
    return {
        version: 1,
        orgs: orgs.map(({ orgId, resources }) => {
            const entries: DirectoryService[] = [];

            for (const resource of resources) {
                if (!resource.enabled) continue;
                const url = URL.parse(resource.domain);
                // Pangolin interpolates a null fullDomain into the URL.
                if (!url || url.hostname === "null") continue;

                const metadata = services[url.hostname];
                entries.push({
                    id: resource.resourceId,
                    name: resource.name,
                    publicUrl: resource.domain,
                    localUrl: metadata?.local_url ?? null,
                    androidPackage: metadata?.android_package ?? null
                });
            }

            entries.sort(
                (a, b) => a.name.localeCompare(b.name, "en") || a.id - b.id
            );
            return { orgId, services: entries };
        })
    };
}
