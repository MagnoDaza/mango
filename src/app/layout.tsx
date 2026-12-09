import type { Metadata } from "next";
import { headers } from "next/headers";
import "./globals.css";
import { ThemeProvider } from "@app/providers/ThemeProvider";
import EnvProvider from "@app/providers/EnvProvider";
import { pullEnv } from "@app/lib/pullEnv";
import { sanitizeEnvForClientPayload } from "@app/lib/publicEnv";
import ThemeDataProvider from "@app/providers/ThemeDataProvider";
import SplashImage from "@app/components/SplashImage";
import { priv } from "@app/lib/api";
import { AxiosResponse } from "axios";
import LicenseStatusProvider from "@app/providers/LicenseStatusProvider";
import { GetLicenseStatusResponse } from "@server/routers/license/types";
import LicenseViolation from "@app/components/LicenseViolation";
import { cache } from "react";
import { NextIntlClientProvider } from "next-intl";
import { getLocale } from "next-intl/server";
import { Toaster } from "@app/components/ui/toaster";
import { build } from "@server/build";
import { TopLoader } from "@app/components/Toploader";
import { TanstackQueryProvider } from "@app/components/TanstackQueryProvider";
import { TailwindIndicator } from "@app/components/TailwindIndicator";
import { ViewportHeightFix } from "@app/components/ViewportHeightFix";
import StoreInternalRedirect from "@app/components/StoreInternalRedirect";
import localFont from "next/font/local";

export const metadata: Metadata = {
    title: `Dashboard - ${process.env.BRANDING_APP_NAME || "Pangolin"}`,
    description: ""
};

export const dynamic = "force-dynamic";

const monaSans = localFont({
    src: [
        {
            path: "../fonts/mona-sans/MonaSans-Regular.woff2",
            weight: "400",
            style: "normal"
        },
        {
            path: "../fonts/mona-sans/MonaSans-Medium.woff2",
            weight: "500",
            style: "normal"
        },
        {
            path: "../fonts/mona-sans/MonaSans-SemiBold.woff2",
            weight: "600",
            style: "normal"
        },
        {
            path: "../fonts/mona-sans/MonaSans-Bold.woff2",
            weight: "700",
            style: "normal"
        }
    ],
    display: "swap"
});

const fontClassName = monaSans.className;

export default async function RootLayout({
    children
}: Readonly<{
    children: React.ReactNode;
}>) {
    const env = pullEnv();
    // Every page's payload is sanitized at the root, so the version,
    // internal ports and GeoIP paths never reach a request that has not
    // been authenticated server-side - whatever cookie headers it
    // carries. The dashboard shell (`Layout`) re-provisions the full
    // env, and every layout that renders it has already validated the
    // session. See #3856.
    const clientEnv = sanitizeEnvForClientPayload(
        env,
        (await headers()).get("host")
    );
    const locale = await getLocale();

    let licenseStatus: GetLicenseStatusResponse;
    if (build === "enterprise") {
        const licenseStatusRes = await cache(
            async () =>
                await priv.get<AxiosResponse<GetLicenseStatusResponse>>(
                    "/license/status"
                )
        )();
        licenseStatus = licenseStatusRes.data.data;
    } else if (build === "saas") {
        licenseStatus = {
            isHostLicensed: true,
            isLicenseValid: true,
            hostId: "saas"
        };
    } else {
        licenseStatus = {
            isHostLicensed: false,
            isLicenseValid: false,
            hostId: ""
        };
    }

    return (
        <html suppressHydrationWarning lang={locale}>
            <body className={`${fontClassName} h-screen-safe overflow-hidden`}>
                <StoreInternalRedirect />
                <TopLoader />
                <ViewportHeightFix />
                <NextIntlClientProvider>
                    <ThemeProvider
                        attribute="class"
                        defaultTheme="system"
                        enableSystem
                        disableTransitionOnChange
                    >
                        <ThemeDataProvider colors={loadBrandingColors()}>
                            <EnvProvider env={clientEnv}>
                                <TanstackQueryProvider>
                                    <LicenseStatusProvider
                                        licenseStatus={licenseStatus}
                                    >
                                        {/* Main content */}
                                        <div className="h-full flex flex-col">
                                            <div className="flex-1 overflow-auto">
                                                <SplashImage>
                                                    <LicenseViolation />
                                                    {children}
                                                </SplashImage>
                                                <LicenseViolation />
                                            </div>
                                        </div>
                                    </LicenseStatusProvider>
                                    <Toaster />
                                </TanstackQueryProvider>
                            </EnvProvider>
                        </ThemeDataProvider>
                    </ThemeProvider>
                </NextIntlClientProvider>

                {/*process.env.NODE_ENV === "development" && (
                    <TailwindIndicator />
                )*/}
            </body>
        </html>
    );
}

function loadBrandingColors() {
    // this is loaded once on the server and not included in pullEnv
    // so we don't need to parse the json every time pullEnv is called
    if (process.env.BRANDING_COLORS) {
        try {
            return JSON.parse(process.env.BRANDING_COLORS);
        } catch (e) {
            console.error("Failed to parse BRANDING_COLORS", e);
        }
    }
}
