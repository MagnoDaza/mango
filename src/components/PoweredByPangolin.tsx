"use client";

import Link from "next/link";
import { useEnvContext } from "@app/hooks/useEnvContext";
import { useLicenseStatusContext } from "@app/hooks/useLicenseStatusContext";
import { useTranslations } from "next-intl";
import { build } from "@server/build";
import { MANGO_SOURCE_URL } from "@app/lib/brand";

function PoweredByLabel({
    brandName,
    href
}: {
    brandName: string;
    href?: string;
}) {
    const t = useTranslations();

    return (
        <div className="text-center mb-2">
            <span className="text-sm text-muted-foreground">
                {t("poweredBy")}{" "}
                {href ? (
                    <Link
                        href={href}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="underline"
                    >
                        {brandName}
                    </Link>
                ) : (
                    brandName
                )}
            </span>
        </div>
    );
}

export default function PoweredByPangolin() {
    const { env } = useEnvContext();
    const { isUnlocked } = useLicenseStatusContext();

    if (isUnlocked() && build === "enterprise") {
        if (
            env.branding.resourceAuthPage?.hidePoweredBy ||
            env.branding.hidePoweredBy
        ) {
            return null;
        }

        const brandName = env.branding.appName || "Pangolin";
        return (
            <PoweredByLabel
                brandName={brandName}
                href={
                    brandName === "Pangolin"
                        ? "https://pangolin.net/"
                        : undefined
                }
            />
        );
    }

    return <PoweredByLabel brandName="Mango" href={MANGO_SOURCE_URL} />;
}
