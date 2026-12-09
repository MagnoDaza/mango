"use client";

import { useLicenseStatusContext } from "@app/hooks/useLicenseStatusContext";
import { useTranslations } from "next-intl";
import { build } from "@server/build";

export default function AuthPageFooterNotices() {
    const t = useTranslations();
    const { isUnlocked, licenseStatus } = useLicenseStatusContext();

    return (
        <>
            {build === "enterprise" && !isUnlocked() ? (
                <div className="text-center mt-2">
                    <span className="text-sm font-medium text-muted-foreground">
                        {t("instanceIsUnlicensed")}
                    </span>
                </div>
            ) : null}
            {build === "enterprise" &&
            isUnlocked() &&
            licenseStatus?.tier === "personal" ? (
                <div className="text-center mt-2">
                    <span className="text-sm font-medium text-muted-foreground">
                        {t("loginPageLicenseWatermark")}
                    </span>
                </div>
            ) : null}
        </>
    );
}
