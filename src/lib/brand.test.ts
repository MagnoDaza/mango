import assert from "node:assert/strict";
import { readFileSync, readdirSync } from "node:fs";
import { test } from "node:test";

const retainedMessages = new Set([
    // These options are hidden in the OSS Newt platform selector.
    "siteInstallKubernetesDocsDescription",
    "siteInstallAdvantechDocsDescription",
    // Enterprise admin license page.
    "licenseBannerDescription",
    "licenseUpgradeBannerDescription",
    "licenseAboutDescription",
    // SaaS license purchase, management and support.
    "newLicenseKeyRedirectTitle",
    "newLicenseKeyRedirectDescription",
    "newLicenseKeyRedirectLinkedTop",
    "personalLicenseFormDescription",
    "licenseEditSuccessDescription",
    "licenseHighAvailabilityDescription",
    "licenseSupportEmailDescription",
    "saasLicenseKeysSettingsDescription",
    "generateLicenseKeyForm.form.primaryUseQuestion",
    "generateLicenseKeyForm.alerts.commercialUseDisclosure.description",
    "generateLicenseKeyForm.form.complianceConfirmation",
    "supportNotAvailableDescription",
    "licenseSupportRequestDescription",
    // SaaS product name.
    "pangolinCloud"
]);

const upstreamBrand = /pangolin|fossorial|пангол[иіїы]|[판팬]골린/i;

function findUpstreamReferences(value: unknown, path = ""): string[] {
    if (typeof value === "string") {
        return upstreamBrand.test(value) && !retainedMessages.has(path)
            ? [path]
            : [];
    }

    if (value === null || typeof value !== "object") {
        return [];
    }

    return Object.entries(value).flatMap(([key, child]) =>
        findUpstreamReferences(child, path ? `${path}.${key}` : key)
    );
}

const messagesDir = new URL("../../messages/", import.meta.url);
for (const locale of readdirSync(messagesDir).filter((file) =>
    file.endsWith(".json")
)) {
    test(`${locale} has no upstream branding in OSS messages`, () => {
        const messages: unknown = JSON.parse(
            readFileSync(new URL(locale, messagesDir), "utf8")
        );

        assert.deepEqual(findUpstreamReferences(messages), []);
    });
}

const retainedDocsLinks = [
    // Enterprise license layout, sidebar and shared paid banner.
    "app/admin/license/page.tsx: /self-host/enterprise-edition",
    "components/SidebarLicenseButton.tsx: /self-host/enterprise-edition",
    "components/PaidFeaturesAlert.tsx: /self-host/enterprise-edition",
    // SaaS-only cross-server balancing and private remote-node API.
    "app/[orgId]/settings/resources/public/ProxyResourceTargetsForm.tsx: /manage/resources/public/targets#distributing-sites-load-across-servers",
    "app/[orgId]/settings/(private)/remote-exit-nodes/[remoteExitNodeId]/networking/page.tsx: /manage/remote-node/backhaul",
    // Paid features with links hidden on OSS.
    "app/[orgId]/settings/general/page.tsx: /manage/sites/auto-update",
    "app/[orgId]/settings/sites/[niceId]/general/page.tsx: /manage/sites/auto-update",
    "app/[orgId]/settings/provisioning/keys/page.tsx: /manage/sites/install-site",
    "app/[orgId]/settings/provisioning/pending/page.tsx: /manage/sites/install-site",
    "components/ApprovalsBanner.tsx: /manage/access-control/approvals",
    "components/DomainPicker.tsx: /manage/resources/public/wildcard-resources#requirements-for-wildcard-resources",
    "components/ResourcePoliciesBanner.tsx: /manage/resources/public/resource-policies",
    "components/RoleFormFields.tsx: /manage/clients/server-side-settings",
    "components/RoleClientSettingsFields.tsx: /manage/clients/platforms#shared-preferences-all-platforms",
    "components/IdpGlobalModeBanner.tsx: /manage/identity-providers/add-an-idp#organization-identity-providers",
    "components/IdpSessionRevalidationDescription.tsx: /manage/identity-providers/session-revalidation",
    // LearnMoreLink uses this base only outside OSS.
    "components/LearnMoreLink.tsx: /",
    // Only selectable on paid builds.
    "components/newt-install-commands.tsx: /manage/sites/install-kubernetes",
    "components/newt-install-commands.tsx: /manage/sites/install-site"
];

test("OSS dashboard links do not use upstream documentation", () => {
    const src = new URL("../", import.meta.url);
    const upstreamLinks = readdirSync(src, {
        recursive: true,
        encoding: "utf8"
    })
        .filter(
            (file) => /\.[cm]?[jt]sx?$/.test(file) && !file.endsWith(".test.ts")
        )
        .flatMap((file) =>
            Array.from(
                readFileSync(
                    new URL(file.replaceAll("\\", "/"), src),
                    "utf8"
                ).matchAll(/docs\.pangolin\.net([^\s"'`<)]*)/gi),
                ([, link]) => `${file.replaceAll("\\", "/")}: ${link || "/"}`
            )
        );

    assert.deepEqual(upstreamLinks.sort(), retainedDocsLinks.sort());
});
