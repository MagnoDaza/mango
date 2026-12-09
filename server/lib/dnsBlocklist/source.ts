import config from "@server/lib/config";
import logger from "@server/logger";
import { ApiBlocklistSource } from "./apiSource";
import { FileBlocklistSource } from "./fileSource";
import { DNS_BLOCK_CATEGORIES, type BlocklistSource } from "./categories";

export {
    DNS_BLOCK_CATEGORIES,
    isDnsBlockCategory,
    categoryShowsBlockPage
} from "./categories";
export type { DnsBlockCategory, BlocklistSource } from "./categories";
export { ApiBlocklistSource } from "./apiSource";
export { FileBlocklistSource } from "./fileSource";
export { normalizeDomain, parseDomains } from "./parse";

let source: BlocklistSource | null = null;
const emptyDomains: ReadonlySet<string> = new Set();
const emptySource: BlocklistSource = {
    getCategoryDomains: async () => emptyDomains,
    getCategoryCount: async () => 0,
    getVersion: async () => "",
    start: () => {
        logger.warn(
            "Built-in DNS blocking categories are unavailable. Configure dns_blocklists.path or dns_blocklists.upstream_url to enable them."
        );
    }
};

/**
 * Reads category lists from a configured directory or upstream API.
 */
export function getBlocklistSource(): BlocklistSource {
    if (!source) {
        const { path, upstream_url } = config.getRawConfig().dns_blocklists;
        if (path) {
            source = new FileBlocklistSource(path);
        } else if (upstream_url) {
            source = new ApiBlocklistSource(upstream_url);
        } else {
            source = emptySource;
        }
    }
    return source;
}

export async function listBlocklistCategories(allCategories: boolean) {
    const source = getBlocklistSource();
    const categories = [];
    for (const id of DNS_BLOCK_CATEGORIES) {
        const domainCount = await source.getCategoryCount(id);
        categories.push({
            id,
            domainCount,
            available: domainCount > 0 && (id === "ads" || allCategories)
        });
    }
    return categories;
}

/** Replaces the source, for tests. */
export function setBlocklistSource(next: BlocklistSource): void {
    source = next;
}
