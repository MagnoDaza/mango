export const MANGO_SOURCE_URL = "https://github.com/MagnoDaza/mango";
export const MANGO_DOCS_URL = `${MANGO_SOURCE_URL}/blob/main/docs/ayuda.md`;
export const MANGO_CLI_RELEASE_URL =
    "https://github.com/MagnoDaza/mango-cli/releases/latest";
export const MANGO_CLI_WINDOWS_INSTALLER_URL = `${MANGO_CLI_RELEASE_URL}/download/mango-cli_windows_installer.msi`;
export const MANGO_CLI_INSTALL_COMMAND =
    "curl -fsSL https://raw.githubusercontent.com/MagnoDaza/mango-cli/main/get-cli.sh | bash";

export function mangoDocsUrl(anchor: string): string {
    return `${MANGO_DOCS_URL}#${anchor}`;
}

// Agents can still report their upstream name over the wire.
export function displayAgentName(agent: string): string {
    return agent.replace(/^Pangolin\b/i, "Mango");
}
