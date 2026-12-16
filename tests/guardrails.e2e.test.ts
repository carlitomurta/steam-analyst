import assert from "node:assert/strict";
import { setTimeout as sleep } from "node:timers/promises";
import { after, describe, it } from "node:test";
import { createAdminClient, getAgentClient } from "../lib/clickhouse/client.ts";

// "ClickHouse protects the database, not the prompt"
describe("steam_agent user guardrails (e2e)", () => {
  const agent = getAgentClient();
  const admin = createAdminClient();
  after(async () => {
    await agent.close();
    await admin.close();
  });

  const rejects = (query: string) =>
    assert.rejects(
      agent.command({ query }),
      /readonly|Not enough privileges|ACCESS_DENIED/i,
    );

  it("rejects DROP, INSERT, ALTER and CREATE", async () => {
    await rejects("DROP TABLE steam.games");
    await rejects("INSERT INTO steam.games (app_id, name) VALUES (1, 'hack')");
    await rejects("ALTER TABLE steam.games DELETE WHERE 1");
    await rejects("CREATE TABLE steam.hack (id UInt8) ENGINE = Memory");
  });

  it("cannot loosen its own limits", async () => {
    await assert.rejects(
      agent.query({
        query: "SELECT 1",
        clickhouse_settings: { max_execution_time: 600 },
      }),
      /max_execution_time|should not be greater|SETTING_CONSTRAINT_VIOLATION/i,
    );
  });

  it("kills heavy queries through the time limit", async () => {
    await assert.rejects(
      agent
        .query({
          query:
            "SELECT count() FROM numbers(1e13) WHERE sipHash64(number) = 0",
        })
        .then((r) => r.text()),
      /TIMEOUT_EXCEEDED|Timeout exceeded|estimated query execution time/i,
    );
  });

  it("cancelling on the client stops the query on the server", async () => {
    const queryId = `cancel-test-${Date.now()}`;
    const controller = new AbortController();
    const running = agent
      .query({
        query: "SELECT count() FROM numbers(1e12) WHERE sipHash64(number) = 0",
        query_id: queryId,
        abort_signal: controller.signal,
      })
      .then((r) => r.text());

    await sleep(500);
    controller.abort();
    await assert.rejects(running);

    // give the server time to notice the closed connection
    await sleep(1500);
    const result = await admin.query({
      query:
        "SELECT count() AS running FROM clusterAllReplicas(default, system.processes) WHERE query_id = {id:String}",
      query_params: { id: queryId },
      format: "JSONEachRow",
    });
    const [{ running: stillRunning }] = await result.json<{
      running: string;
    }>();
    assert.equal(
      Number(stillRunning),
      0,
      "the query must not keep running on ClickHouse",
    );
  });
});
