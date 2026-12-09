import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";

const retainedMessages = {
    // Upstream Kubernetes installation documentation.
    siteInstallKubernetesDocsDescription: {
        "en-US":
            "For more and up to date Kubernetes installation information, see <docsLink>docs.pangolin.net/manage/sites/install-kubernetes</docsLink>.",
        "es-ES":
            "Para información de instalación de Kubernetes más reciente, consulta <docsLink>docs.pangolin.net/manage/sites/install-kubernetes</docsLink>."
    },
    // Upstream Advantech installation documentation.
    siteInstallAdvantechDocsDescription: {
        "en-US":
            "For Advantech modem installation instructions, see <docsLink>docs.pangolin.net/manage/sites/install-newt#advantech-router-app</docsLink>.",
        "es-ES":
            "Para instrucciones de instalación del módem Advantech, consulta <docsLink>docs.pangolin.net/manage/sites/install-newt#advantech-router-app</docsLink>."
    },
    // License offer for self-hosted Pangolin Enterprise.
    licenseBannerDescription: {
        "en-US":
            "Unlock enterprise features for your self-hosted Pangolin instance. Purchase a license key to activate premium capabilities, then add it below.",
        "es-ES":
            "Desbloquea funciones empresariales para tu instancia autohospedada de Pangolin. Compra una clave de licencia para activar capacidades premium, luego agréguela a continuación."
    },
    // Pangolin Enterprise capacity changes use the upstream license portal.
    licenseUpgradeBannerDescription: {
        "en-US":
            "If you need to increase your site or user capacity, you can buy more licenses or adjust existing ones from the app.pangolin.net portal and add them below to upgrade your instance.",
        "es-ES":
            "Si necesitas aumentar la capacidad de tu sitio o usuarios, puedes comprar más licencias o ajustar las existentes desde el portal app.pangolin.net y agregarlas abajo para actualizar tu instancia."
    },
    // Pangolin Enterprise commercial-use copy in the enterprise-only license layout.
    licenseAboutDescription: {
        "en-US":
            "This is for enterprise users who are using Pangolin in a commercial environment. If you are using Pangolin for personal use, you can ignore this section.",
        "es-ES":
            "Esto es para usuarios empresariales que utilizan Pangolin en un entorno comercial. Si estás usando Pangolin para uso personal, puedes ignorar esta sección."
    },
    // Pangolin Cloud sends upstream license buyers to its domain.
    newLicenseKeyRedirectTitle: {
        "en-US": "Continue on pangolin.net",
        "es-ES": "Continuar en pangolin.net"
    },
    // Pangolin Cloud explains the upstream license checkout.
    newLicenseKeyRedirectDescription: {
        "en-US": "You'll finish the purchase on pangolin.net in a new tab.",
        "es-ES": "Terminarás la compra en pangolin.net en una nueva pestaña."
    },
    // Pangolin Cloud links the upstream license checkout.
    newLicenseKeyRedirectLinkedTop: {
        "en-US": "You will be redirected to pangolin.net to complete checkout.",
        "es-ES":
            "Serás redirigido a pangolin.net para completar el proceso de compra."
    },
    // Pangolin Cloud offers keys for personal use of upstream Pangolin.
    personalLicenseFormDescription: {
        "en-US":
            "Tell us how you plan to use Pangolin to get a free personal-use key.",
        "es-ES":
            "Dinos cómo planeas usar Pangolin para obtener una clave de uso personal gratuita."
    },
    // Pangolin Cloud explains when upstream license changes take effect.
    licenseEditSuccessDescription: {
        "en-US":
            "Your key's new limits apply the next time your Pangolin server checks its license.",
        "es-ES":
            "Los nuevos límites de tu clave se aplican la próxima vez que tu servidor Pangolin verifique su licencia."
    },
    // Pangolin Cloud describes high availability for upstream license buyers.
    licenseHighAvailabilityDescription: {
        "en-US": "Run Pangolin in a highly available deployment.",
        "es-ES": "Ejecuta Pangolin en una implementación altamente disponible."
    },
    // Pangolin Cloud describes email support included in upstream licenses.
    licenseSupportEmailDescription: {
        "en-US": "Ticket based support from the Pangolin team.",
        "es-ES": "Soporte basado en tiquetes del equipo Pangolin."
    },
    // Pangolin Cloud manages keys for upstream self-hosted Enterprise installs.
    saasLicenseKeysSettingsDescription: {
        "en-US":
            "Generate and manage Enterprise license keys for self-hosted Pangolin instances",
        "es-ES":
            "Generar y administrar claves de licencia Enterprise para instancias Pangolin autoalojadas"
    },
    // Pangolin Cloud asks license applicants about their upstream Pangolin use.
    "generateLicenseKeyForm.form.primaryUseQuestion": {
        "en-US": "What do you primarily plan to use Pangolin for?",
        "es-ES": "¿Para qué planeas usar principalmente Pangolin?"
    },
    // Pangolin Cloud provides its own support address.
    supportNotAvailableDescription: {
        "en-US":
            "Support is not available right now. You can send an email to support@pangolin.net.",
        "es-ES":
            "El soporte no está disponible en este momento. Puedes enviar un correo electrónico a support@pangolin.net."
    },
    // Pangolin Cloud handles support for upstream Enterprise licenses.
    licenseSupportRequestDescription: {
        "en-US":
            "Get help with the Pangolin software running on your own servers. Your license details are included so we can confirm your support plan.",
        "es-ES":
            "Obtén ayuda con el software Pangolin que opera en tus propios servidores. Los detalles de tu licencia están incluidos para que podamos confirmar tu plan de soporte."
    },
    // The SaaS footer names the upstream hosted product.
    pangolinCloud: {
        "en-US": "Pangolin Cloud",
        "es-ES": "Nube de Pangolin"
    }
};

function findUpstreamReferences(value: unknown, path = ""): [string, string][] {
    if (typeof value === "string") {
        return /pangolin/i.test(value) ? [[path, value]] : [];
    }

    if (value === null || typeof value !== "object") {
        return [];
    }

    return Object.entries(value).flatMap(([key, child]) =>
        findUpstreamReferences(child, path ? `${path}.${key}` : key)
    );
}

for (const locale of ["en-US", "es-ES"] as const) {
    test(`${locale} contains only explicitly retained upstream references`, () => {
        const messages: unknown = JSON.parse(
            readFileSync(
                new URL(`../../messages/${locale}.json`, import.meta.url),
                "utf8"
            )
        );
        const expected = Object.entries(retainedMessages).map(
            ([key, values]) => [key, values[locale]]
        );

        assert.deepEqual(
            findUpstreamReferences(messages).sort(),
            expected.sort()
        );
    });
}
