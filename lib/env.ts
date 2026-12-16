// Every secret lives in .env and is validated here, once, with clear messages.
// The rest of the configuration (not secret) lives in config.ts
import envVar from "env-var";

// ClickHouse Cloud rejects weak passwords: 12+ characters with upper, lower, digit and symbol
const STRONG_PASSWORD =
  /^(?=.*[a-z])(?=.*[A-Z])(?=.*\d)(?=.*[^A-Za-z0-9]).{12,}$/;

const strongPassword = (value: string) => {
  if (!STRONG_PASSWORD.test(value)) {
    throw new Error(
      "must have 12+ characters with uppercase, lowercase, a number and a symbol (ClickHouse Cloud rule)",
    );
  }
  return value;
};

export const parseEnv = (source: Record<string, string | undefined>) => {
  const env = envVar.from(source);
  const problems: string[] = [];

  // read every variable before failing, so users fix the whole .env in one go
  const read = <T>(name: string, get: () => T): T => {
    try {
      return get();
    } catch (error) {
      const message = error instanceof Error ? error.message : String(error);
      problems.push(`  - ${name}: ${message.replace(/^env-var: /, "")}`);
      return undefined as T;
    }
  };

  const parsed = {
    OPENROUTER_API_KEY: read("OPENROUTER_API_KEY", () =>
      env
        .get("OPENROUTER_API_KEY")
        .required()
        .example("sk-or-v1-...")
        .asString(),
    ),
    CLICKHOUSE_URL: read("CLICKHOUSE_URL", () =>
      env
        .get("CLICKHOUSE_URL")
        .required()
        .example("https://abc123.us-east-1.aws.clickhouse.cloud:8443")
        .asUrlString()
        // asUrlString normalizes to "...:8443/"; keep the URL as the user wrote it
        .replace(/\/$/, ""),
    ),
    CLICKHOUSE_ADMIN_USER: read("CLICKHOUSE_ADMIN_USER", () =>
      env.get("CLICKHOUSE_ADMIN_USER").default("default").asString(),
    ),
    CLICKHOUSE_ADMIN_PASSWORD: read("CLICKHOUSE_ADMIN_PASSWORD", () =>
      env.get("CLICKHOUSE_ADMIN_PASSWORD").required().asString(),
    ),
    CLICKHOUSE_AGENT_PASSWORD: read("CLICKHOUSE_AGENT_PASSWORD", () =>
      strongPassword(
        env.get("CLICKHOUSE_AGENT_PASSWORD").required().asString(),
      ),
    ),
  };

  if (problems.length) {
    throw new Error(
      `Invalid .env (copy .env.example to .env and fill it in; see NOTES.md):\n${problems.join("\n")}`,
    );
  }
  return parsed;
};

export type Env = ReturnType<typeof parseEnv>;

let cached: Env | undefined;

// lazy: importing this file never throws, the first read validates the whole .env
export const getEnv = (): Env => (cached ??= parseEnv(process.env));
