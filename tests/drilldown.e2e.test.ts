import assert from "node:assert/strict";
import { after, describe, it } from "node:test";
import { POST } from "../app/api/drilldown/route.ts";
import { getAgentClient } from "../lib/clickhouse/client.ts";

// The Next handler is just a Request -> Response function: it can be tested without starting the server
const drilldown = (body: unknown) =>
  POST(
    new Request("http://localhost/api/drilldown", {
      method: "POST",
      headers: {
        "content-type": "application/json",
        "sec-fetch-site": "same-origin",
      },
      body: JSON.stringify(body),
    }),
  );

describe("/api/drilldown: chart click without an LLM (e2e)", () => {
  after(() => getAgentClient().close());

  it("clicking a genre bar returns the games of that genre", async () => {
    const response = await drilldown({
      kind: "games",
      filters: { genre: "RPG" },
    });
    const body = await response.json();

    assert.equal(response.status, 200);
    assert.equal(body.kind, "games");
    assert.ok(body.rows.length > 0);
    assert.ok(
      body.rows.every((game: { genres: string[] }) =>
        game.genres.includes("RPG"),
      ),
    );
    assert.ok(body.stats.elapsedMs >= 0, "includes the stats for the footer");
  });

  it("clicking a year returns only games from that year", async () => {
    const body = await (
      await drilldown({
        kind: "games",
        filters: { yearFrom: 2020, yearTo: 2020 },
      })
    ).json();
    assert.ok(
      body.rows.every(
        (game: { release_year: number }) => game.release_year === 2020,
      ),
    );
  });

  it("clicking a point/card returns the game details", async () => {
    const list = await (await drilldown({ kind: "games", filters: {} })).json();
    const appId = list.rows[0].app_id;

    const body = await (await drilldown({ kind: "game", appId })).json();
    assert.equal(body.kind, "game");
    assert.equal(body.rows[0].app_id, appId);
    assert.equal(typeof body.rows[0].short_description, "string");
  });

  it("clicking a month in a free-SQL chart returns games released in that month", async () => {
    const body = await (
      await drilldown({
        kind: "games",
        filters: { genre: "Indie", month: 7, minReviews: 100 },
      })
    ).json();
    assert.ok(body.rows.length > 0);
    assert.match(body.sql, /toMonth\(release_date\)/);
    assert.equal(body.params.month, 7);
  });

  it("clicking a game name in a free-SQL chart returns its card", async () => {
    const response = await drilldown({ kind: "gameByName", name: "Terraria" });
    const body = await response.json();
    assert.equal(body.kind, "game");
    assert.equal(body.rows[0].name, "Terraria");
  });

  it("rejects invalid payloads and cross-origin requests", async () => {
    assert.equal((await drilldown({ kind: "drop-table" })).status, 400);

    const crossOrigin = await POST(
      new Request("http://localhost/api/drilldown", {
        method: "POST",
        headers: { "sec-fetch-site": "cross-site" },
        body: JSON.stringify({ kind: "game", appId: 10 }),
      }),
    );
    assert.equal(crossOrigin.status, 403);
  });
});
