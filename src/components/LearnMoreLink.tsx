"use client";

import { mangoDocsUrl } from "@app/lib/brand";
import { build } from "@server/build";
import { ExternalLink } from "lucide-react";
import { useTranslations } from "next-intl";

export const DOCS_URL = "https://docs.pangolin.net";

type LearnMoreLinkProps = {
    /** A docs path, e.g. `/manage/identity-providers/testing#test-links`, or a full URL. */
    href: string;
    mangoAnchor?: string;
};

/** "Learn more" link to the docs, placed after a description. */
export default function LearnMoreLink({
    href,
    mangoAnchor
}: LearnMoreLinkProps) {
    const t = useTranslations();
    const url =
        build === "oss"
            ? mangoAnchor && mangoDocsUrl(mangoAnchor)
            : href.startsWith("/")
              ? `${DOCS_URL}${href}`
              : href;
    if (!url) return null;

    return (
        <a
            href={url}
            target="_blank"
            rel="noopener noreferrer"
            className="text-primary hover:underline inline-flex items-center gap-1"
        >
            {t("learnMore")}
            <ExternalLink className="size-3.5 shrink-0" />
        </a>
    );
}
