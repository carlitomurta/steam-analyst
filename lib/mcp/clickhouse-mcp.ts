import { join } from "node:path";
import { createMCPClient, type MCPClient } from "@ai-sdk/mcp";
import { StdioMCPTransport } from "@ai-sdk/mcp/mcp-stdio";
import { config } from "../../config.ts";
import { getEnv } from "../env.ts";

let clientPromise: Promise<MCPClient> | undefined;

const connect = async () => {
  const env = getEnv();
  const url = new URL(env.CLICKHOUSE_URL);
  const bundled = process.env.VERCEL === "1";
  const transport = new StdioMCPTransport({
    command: bundled ? join(process.cwd(), "bin", "uvx") : config.mcp.command,
    args: bundled
      ? ["--managed-python", "--python", "3.11", ...config.mcp.args]
      : config.mcp.args,
    env: {
      PATH: process.env.PATH ?? "",
      HOME: bundled ? "/tmp" : (process.env.HOME ?? ""),
      ...(bundled && {
        UV_CACHE_DIR: "/tmp/uv-cache",
        UV_TOOL_DIR: "/tmp/uv-tools",
        UV_PYTHON_INSTALL_DIR: "/tmp/uv-python",
      }),
      // Only the read-only ClickHouse credentials go to the child process.
      CLICKHOUSE_HOST: url.hostname,
      CLICKHOUSE_PORT: url.port || "8443",
      CLICKHOUSE_SECURE: String(url.protocol === "https:"),
      CLICKHOUSE_USER: config.clickhouse.agentUser,
      CLICKHOUSE_PASSWORD: env.CLICKHOUSE_AGENT_PASSWORD,
      CLICKHOUSE_DATABASE: config.clickhouse.database,
    },
  });

  return createMCPClient({
    transport,
    protocolVersionDiscovery: false,
    initializationOptions: { timeout: config.mcp.startupTimeoutMs },
  });
};

// Share startup across concurrent SQL calls. Cancelling one query must not
// abort initialization or close a client being used by another request.
export async function runMcpQuery(query: string, signal?: AbortSignal) {
  signal?.throwIfAborted();
  const pending = (clientPromise ??= connect());
  let client: MCPClient | undefined;
  try {
    client = await pending;
    signal?.throwIfAborted();
    const result = await client.callTool({
      name: "run_query",
      arguments: { query },
      options: { signal, timeout: config.clickhouse.requestTimeoutMs },
    });
    if (!Array.isArray(result.content)) {
      throw new Error("Missing MCP result content");
    }
    return {
      isError: result.isError === true,
      structuredContent: result.structuredContent,
      content: result.content.filter((item) => item.type === "text"),
    };
  } catch (error) {
    if (clientPromise === pending && (!client || !signal?.aborted)) {
      clientPromise = undefined;
      void client?.close().catch(() => {});
      // Avoid logging SQL, credentials or connection details.
      console.error(
        "ClickHouse MCP unavailable",
        (error as NodeJS.ErrnoException)?.code ?? (error as Error)?.name,
      );
    }
    throw error;
  }
}
