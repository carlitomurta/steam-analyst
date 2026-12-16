import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { randomUUID } from "node:crypto";
import { parseEnv } from "../lib/env.ts";

// test values are generated, never hardcoded: no secret-looking literals in the repo
const strongPassword = () => `Aa1!${randomUUID()}`;
const weakPassword = () => randomUUID().replaceAll("-", "").replace(/\d/g, "x");

const valid = {
  OPENROUTER_API_KEY: `test-${randomUUID()}`,
  CLICKHOUSE_URL: "https://abc123.us-east-1.aws.clickhouse.cloud:8443",
  CLICKHOUSE_ADMIN_PASSWORD: randomUUID(),
  CLICKHOUSE_AGENT_PASSWORD: strongPassword(),
};

describe("env", () => {
  it("accepts a complete .env and defaults the admin user", () => {
    const env = parseEnv(valid);
    assert.equal(env.CLICKHOUSE_ADMIN_USER, "default");
    assert.equal(env.CLICKHOUSE_URL, valid.CLICKHOUSE_URL);
  });

  it("lists every missing variable in a single error", () => {
    assert.throws(
      () => parseEnv({}),
      (error: Error) => {
        for (const name of [
          "OPENROUTER_API_KEY",
          "CLICKHOUSE_URL",
          "CLICKHOUSE_ADMIN_PASSWORD",
          "CLICKHOUSE_AGENT_PASSWORD",
        ]) {
          assert.match(error.message, new RegExp(name));
        }
        assert.match(error.message, /NOTES\.md/);
        return true;
      },
    );
  });

  it("rejects an invalid URL", () => {
    assert.throws(
      () => parseEnv({ ...valid, CLICKHOUSE_URL: "abc123.clickhouse.cloud" }),
      /CLICKHOUSE_URL/,
    );
  });

  it("rejects a weak agent password before ClickHouse does", () => {
    assert.throws(
      () => parseEnv({ ...valid, CLICKHOUSE_AGENT_PASSWORD: weakPassword() }),
      /CLICKHOUSE_AGENT_PASSWORD.*12\+ characters/,
    );
  });
});
