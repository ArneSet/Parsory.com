import type { CodeVariant } from "./CodeSwitcher";

/** Where each MCP client reads its server config. */
export const REMOTE_MCP_CONFIG_FILES = [
  { client: "Claude Desktop", file: "claude_desktop_config.json", note: "via the mcp-remote bridge" },
  { client: "Cursor", file: "~/.cursor/mcp.json", note: "or .cursor/mcp.json per project" },
  { client: "VS Code Copilot", file: ".vscode/mcp.json", note: "prompts for the key once" },
] as const;

/**
 * Client configs for the Pro Remote MCP server (`POST /api/mcp`). The API key
 * stays in an env var or an editor prompt, never in the file itself.
 * Directive-free so Server Components (API docs) and the dashboard share it.
 */
export function remoteMcpConfigs(endpoint: string): CodeVariant[] {
  return [
    {
      id: "claude-desktop",
      label: "Claude Desktop",
      language: "json",
      // mcp-remote bridges stdio to Streamable HTTP; no space after the colon
      // (Claude Desktop on Windows does not escape spaces inside args).
      code: JSON.stringify(
        {
          mcpServers: {
            parsory: {
              command: "npx",
              args: ["-y", "mcp-remote", endpoint, "--header", "Authorization:${PARSORY_AUTH_HEADER}"],
              env: { PARSORY_AUTH_HEADER: "Bearer prs_live_your_api_key" },
            },
          },
        },
        null,
        2,
      ),
    },
    {
      id: "cursor",
      label: "Cursor",
      language: "json",
      code: JSON.stringify(
        {
          mcpServers: {
            parsory: {
              url: endpoint,
              headers: { Authorization: "Bearer ${env:PARSORY_API_KEY}" },
            },
          },
        },
        null,
        2,
      ),
    },
    {
      id: "vscode",
      label: "VS Code Copilot",
      language: "json",
      code: JSON.stringify(
        {
          inputs: [
            {
              type: "promptString",
              id: "parsory-api-key",
              description: "Parsory Pro API key (prs_live_...)",
              password: true,
            },
          ],
          servers: {
            parsory: {
              type: "http",
              url: endpoint,
              headers: { Authorization: "Bearer ${input:parsory-api-key}" },
            },
          },
        },
        null,
        2,
      ),
    },
  ];
}
