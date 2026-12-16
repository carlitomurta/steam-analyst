import { createClient, type ClickHouseClient } from "@clickhouse/client";
import { config } from "../../config.ts";
import { getEnv } from "../env.ts";

let agentClient: ClickHouseClient | undefined;

// Read-only user: used by the app (tools and drilldown)
export const getAgentClient = () => {
  agentClient ??= createClient({
    url: getEnv().CLICKHOUSE_URL,
    username: config.clickhouse.agentUser,
    password: getEnv().CLICKHOUSE_AGENT_PASSWORD,
    database: config.clickhouse.database,
    request_timeout: config.clickhouse.requestTimeoutMs,
    application: "steam-analyst",
  });
  return agentClient;
};

// Admin user: used only by the scripts (db:setup and ingest)
export const createAdminClient = () =>
  createClient({
    url: getEnv().CLICKHOUSE_URL,
    username: getEnv().CLICKHOUSE_ADMIN_USER,
    password: getEnv().CLICKHOUSE_ADMIN_PASSWORD,
    request_timeout: 600_000,
    application: "steam-analyst-scripts",
    // keeps the connection alive during long queries (the Cloud load balancer drops idle connections)
    clickhouse_settings: {
      send_progress_in_http_headers: 1,
      http_headers_progress_interval_ms: "10000",
    },
  });
