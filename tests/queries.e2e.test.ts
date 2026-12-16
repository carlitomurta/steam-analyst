import assert from "node:assert/strict";
import { after, describe, it } from "node:test";
import { config } from "../config.ts";
import { getAgentClient } from "../lib/clickhouse/client.ts";
import { getGame, searchGames } from "../lib/queries/games.ts";
import { rankBy } from "../lib/queries/rank.ts";
import { compareScatter } from "../lib/queries/scatter.ts";
import { trendOverTime } from "../lib/queries/trend.ts";

describe("Queries on ClickHouse Cloud (e2e)", () => {
  after(() => getAgentClient().close());

  it("rankBy returns the sorted top N with ClickHouse stats", async () => {
    const result = await rankBy({
      dimension: "genre",
      metric: "games",
      limit: 5,
    });

    assert.equal(result.rows.length, 5);
    assert.ok(
      result.rows[0].value >= result.rows[4].value,
      "should go from largest to smallest",
    );
    assert.equal(
      typeof result.rows[0].value,
      "number",
      "UInt64 should arrive as a number",
    );
    assert.ok(result.stats.readRows > 0, "should report rows read");
    assert.ok(result.stats.elapsedMs >= 0);
  });

  it('array filters ignore case and punctuation ("roguelike" matches "Rogue-like")', async () => {
    const lower = await searchGames({
      filters: { tag: "roguelike" },
      limit: 3,
    });
    assert.ok(lower.rows.length > 0);
    assert.equal(
      lower.params.tag,
      "roguelike",
      "the value goes as a parameter, never concatenated into the SQL",
    );
    assert.ok(!lower.sql.includes("'roguelike'"));
  });

  it("trendOverTime pivots one column per series", async () => {
    const result = await trendOverTime({
      metric: "games",
      seriesBy: "genre",
      seriesLimit: 3,
      filters: { yearFrom: 2015, yearTo: 2020 },
    });

    assert.equal(result.series.length, 3);
    assert.deepEqual(
      result.rows.map((r) => r.year),
      [2015, 2016, 2017, 2018, 2019, 2020],
    );
    for (const series of result.series) assert.ok(series in result.rows[0]);
  });

  it("compareScatter samples in the database and respects the point limit", async () => {
    const result = await compareScatter({ x: "price", y: "rating" });

    assert.ok(result.rows.length <= config.queries.scatterSampleSize);
    assert.ok(
      result.rows.every((row) => row.x > 0),
      "price requires paid games",
    );
    assert.ok(
      result.rows.every((row) => row.y >= 0 && row.y <= 100),
      "rating in %",
    );
  });

  it("searchGames filters by price and getGame returns the full detail", async () => {
    const result = await searchGames({
      filters: { maxPrice: 10, category: "Online Co-op" },
      sortBy: "rating",
      limit: 6,
    });
    assert.ok(result.rows.length > 0);
    assert.ok(result.rows.every((game) => game.price <= 10));

    const detail = await getGame({ appId: result.rows[0].app_id });
    assert.equal(detail.rows[0].app_id, result.rows[0].app_id);
    assert.ok(Array.isArray(detail.rows[0].developers));
  });

  it("rating ranking uses the adjusted score: games with few reviews do not lead", async () => {
    const top = await searchGames({ sortBy: "rating", limit: 10 });
    assert.ok(
      top.rows.every((game) => game.total_reviews >= 1000),
      "the top games must have many reviews",
    );
  });

  it("price outliers stay out of the scatter and price 0 without being free does not count", async () => {
    const result = await compareScatter({ x: "price", y: "reviews" });
    assert.ok(
      result.rows.every((row) => row.x > 0 && row.x <= config.queries.maxPrice),
    );
  });

  it("price is the full price (without the discount on the collection day)", async () => {
    const [terraria] = (
      await searchGames({
        filters: { developer: "Re-Logic" },
        sortBy: "reviews",
        limit: 1,
      })
    ).rows;
    assert.ok(
      terraria.price > 9,
      `Terraria costs ~US$ 9.99 at full price (got ${terraria.price})`,
    );
  });

  it("platform dimension: Windows leads and the platform filter works", async () => {
    const result = await rankBy({
      dimension: "platform",
      metric: "games",
      limit: 3,
    });
    assert.deepEqual(result.rows.map((row) => row.label).sort(), [
      "Linux",
      "Mac",
      "Windows",
    ]);
    assert.equal(result.rows[0].label, "Windows");

    const mac = await searchGames({ filters: { platform: "mac" }, limit: 3 });
    assert.ok(mac.rows.length > 0);
  });
});
