// Official ClickHouse MCP server over stdio: the app itself starts the process (uvx).
// No extra service to run.
// https://github.com/ClickHouse/mcp-clickhouse
import { createMCPClient, type MCPClient } from "@ai-sdk/mcp";
import { StdioMCPTransport } from "@ai-sdk/mcp/mcp-stdio";
import { config } from "../../config.ts";
import { getEnv } from "../env.ts";

let clientPromise: Promise<MCPClient> | undefined;

const mcpEnv = () => {
  const env = getEnv();
  const url = new URL(env.CLICKHOUSE_URL);
  return {
    // only what's needed: the child process doesn't get the other secrets from .env
    PATH: process.env.PATH ?? "",
    HOME: process.env.HOME ?? "",
    CLICKHOUSE_HOST: url.hostname,
    CLICKHOUSE_PORT: url.port || "8443",
    CLICKHOUSE_SECURE: String(url.protocol === "https:"),
    CLICKHOUSE_USER: config.clickhouse.agentUser,
    CLICKHOUSE_PASSWORD: env.CLICKHOUSE_AGENT_PASSWORD,
    CLICKHOUSE_DATABASE: config.clickhouse.database,
  };
};

// A single MCP process reused across requests
const getClient = () => {
  clientPromise ??= createMCPClient({
    transport: new StdioMCPTransport({
      command: config.mcp.command,
      args: config.mcp.args,
      env: mcpEnv(),
    }),
    // classic handshake (initialize): on the first run uvx is still downloading the package
    // and the AI SDK protocol probe times out
    protocolVersionDiscovery: false,
  }).catch((error) => {
    clientPromise = undefined; // retry on the next message
    throw error;
  });
  return clientPromise;
};

export const getClickHouseMcpTools = async () => {
  const tools = await (await getClient()).tools();
  // we only use run_query from the MCP; the schema comes from our describe_schema (with JOIN keys)
  const { run_query } = tools;
  if (!run_query) {
    throw new Error(
      `The ClickHouse MCP server did not expose run_query (got: ${Object.keys(tools).join(", ")})`,
    );
  }
  return { runQuery: run_query };
};
