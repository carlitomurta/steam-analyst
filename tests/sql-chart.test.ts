import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
  drilldownFor,
  guessDrilldownBy,
  heatmapGrid,
  radarData,
  resolveChart,
  splitAxes,
} from "../components/tools/sql/chart-spec.ts";
import { recentClicks } from "../lib/agent/ui-context.ts";
import { runQueryInput, type SqlChart } from "../lib/tools/run-query.ts";

const months = Array.from({ length: 12 }, (_, i) => ({
  month: i + 1,
  releases: 1000 + i * 50,
  avg_rating: 0.7 + i / 100,
}));
const columns = ["month", "releases", "avg_rating"];
const chart = (overrides: Partial<SqlChart>): SqlChart => ({
  type: "bar",
  x: "month",
  y: ["releases"],
  ...overrides,
});

describe("free-SQL charts (no LLM, no database)", () => {
  describe("run_query input never fails because of the chart", () => {
    // the bug from QA: 4 y columns used to reject the whole call (max 3)
    it("accepts many y columns and falls back on unknown values", () => {
      const parsed = runQueryInput.parse({
        title: "Top indies of July",
        query: "SELECT 1",
        chart: {
          type: "spaghetti",
          x: "name",
          y: ["release_date", "score", "total_reviews", "price"],
          drilldown: { by: "nonsense", filters: { platform: "amiga" } },
        },
      });
      assert.equal(parsed.chart.type, "table");
      assert.equal(parsed.chart.y.length, 4);
      assert.equal(parsed.chart.drilldown?.by, "none");
      assert.equal(parsed.chart.drilldown?.filters, undefined);
    });
  });

  describe("resolveChart degrades to the closest drawable chart", () => {
    it("keeps a valid chart and drops non-numeric measures", () => {
      const spec = resolveChart(
        chart({ y: ["releases", "month_name"] }),
        columns,
        months,
      );
      assert.deepEqual(spec?.y, ["releases"]);
    });

    it("pie with many slices -> treemap; heatmap without series -> bar", () => {
      assert.equal(
        resolveChart(chart({ type: "pie" }), columns, months)?.type,
        "treemap",
      );
      assert.equal(
        resolveChart(chart({ type: "heatmap" }), columns, months)?.type,
        "bar",
      );
    });

    it("combo needs 2 measures, bubble needs a size, radar needs 3 measures", () => {
      assert.equal(
        resolveChart(chart({ type: "combo" }), columns, months)?.type,
        "bar",
      );
      assert.equal(
        resolveChart(
          chart({ type: "bubble", x: "releases", y: ["avg_rating"] }),
          columns,
          months,
        )?.type,
        "scatter",
      );
      assert.equal(
        resolveChart(
          chart({ type: "radar", y: ["releases", "avg_rating"] }),
          columns,
          months,
        )?.type,
        "bar",
      );
    });

    it("kpi shows up to 4 rows of headline numbers", () => {
      const one = [{ avg_achievements: 31.2, games: 12000 }];
      const spec = resolveChart(
        chart({ type: "kpi", x: "label", y: [] as unknown as [string] }),
        ["avg_achievements", "games"],
        one,
      );
      assert.equal(spec?.type, "kpi");
      assert.deepEqual(spec?.y, ["avg_achievements", "games"]);
      assert.equal(
        resolveChart(chart({ type: "kpi" }), columns, months),
        undefined,
      );
    });

    it("table or missing columns -> no chart (the table opens)", () => {
      assert.equal(
        resolveChart(chart({ type: "table" }), columns, months),
        undefined,
      );
      assert.equal(
        resolveChart(chart({ x: "nope" }), columns, months),
        undefined,
      );
    });
  });

  it("puts a 0-1 rating on a second axis next to counts in the thousands", () => {
    assert.deepEqual(splitAxes(months, ["releases", "avg_rating"]), {
      left: ["releases"],
      right: ["avg_rating"],
    });
    assert.deepEqual(splitAxes(months, ["releases"]), {
      left: ["releases"],
      right: [],
    });
    assert.deepEqual(splitAxes(months, ["releases", "avg_rating"], true), {
      left: ["releases"],
      right: ["avg_rating"],
    });
  });

  it("builds heatmap cells and normalized radar axes", () => {
    const rows = [
      { genre: "RPG", year: 2020, rating: 0.8 },
      { genre: "RPG", year: 2021, rating: 0.7 },
      { genre: "Indie", year: 2020, rating: 0.6 },
    ];
    const grid = heatmapGrid(rows, "year", "genre", "rating");
    assert.deepEqual(grid.xs, ["2020", "2021"]);
    assert.equal(grid.value("2021", "RPG"), 0.7);
    assert.equal(grid.value("2021", "Indie"), undefined);

    const radar = radarData(
      [
        { group: "veteran", rating: 0.8, revenue: 1000 },
        { group: "newcomer", rating: 0.4, revenue: 500 },
      ],
      "group",
      ["rating", "revenue"],
    );
    assert.deepEqual(radar.items, ["veteran", "newcomer"]);
    assert.deepEqual(radar.data[0], {
      measure: "rating",
      veteran: 100,
      newcomer: 50,
    });
  });

  describe("a click becomes a drill-down without the LLM", () => {
    it("the QA case: month 7 of indie releases with 100+ reviews", () => {
      const request = drilldownFor(
        chart({
          drilldown: {
            by: "month",
            filters: { genre: "Indie", minReviews: 100 },
          },
        }),
        { month: 7, releases: 1300 },
      );
      assert.deepEqual(request, {
        kind: "games",
        filters: { genre: "Indie", minReviews: 100, month: 7 },
      });
    });

    it("app_id opens the game card; a game name looks the game up", () => {
      assert.deepEqual(
        drilldownFor(chart({ x: "name" }), { name: "Hades", app_id: 1145360 }),
        {
          kind: "game",
          appId: 1145360,
        },
      );
      assert.deepEqual(
        drilldownFor(chart({ x: "name", drilldown: { by: "game" } }), {
          name: "Hades",
        }),
        {
          kind: "gameByName",
          name: "Hades",
          filters: {},
        },
      );
    });

    it("guesses from column names in en/pt/es when the model gave no hint", () => {
      assert.equal(guessDrilldownBy("genero"), "genre");
      assert.equal(guessDrilldownBy("mes"), "month");
      assert.equal(guessDrilldownBy("ano"), "year");
      assert.equal(guessDrilldownBy("tag_b"), "tag");
      assert.equal(guessDrilldownBy("tipo_publisher"), "publisher");
      assert.equal(guessDrilldownBy("avg_revenue"), "none");
    });

    it("a heatmap cell narrows by both axes; unknown columns have no mapping", () => {
      assert.deepEqual(
        drilldownFor(chart({ x: "year", series: "genre" }), {
          year: 2021,
          genre: "RPG",
        }),
        {
          kind: "games",
          filters: { yearFrom: 2021, yearTo: 2021, genre: "RPG" },
        },
      );
      assert.equal(
        drilldownFor(chart({ x: "bucket" }), { bucket: "veteran" }),
        undefined,
      );
    });
  });

  it("only valid clicks from messages in the thread reach the model", () => {
    const clicks = recentClicks(
      [
        { messageId: "a", label: "Top games · RPG", games: ["Elden Ring"] },
        { messageId: "other-thread", label: "x" },
        { messageId: "a", label: 42 },
        { messageId: "a", label: "y".repeat(500) },
      ],
      new Set(["a"]),
    );
    // the malformed entry is dropped alone; a long label is trimmed, not rejected
    assert.equal(clicks.length, 2);
    assert.deepEqual(clicks[0], {
      label: "Top games · RPG",
      games: ["Elden Ring"],
    });
    assert.equal(clicks[1]!.label.length, 200);
    assert.deepEqual(recentClicks("garbage", new Set(["a"])), []);
  });

  describe("code review fixes", () => {
    it("a measure with NULLs still plots (and the heatmap leaves the cell empty)", () => {
      const rows = [
        { genre: "RPG", year: 2020, rating: 0.8 },
        { genre: "RPG", year: 2021, rating: null },
      ];
      const spec = resolveChart(
        chart({ type: "heatmap", x: "year", series: "genre", y: ["rating"] }),
        ["genre", "year", "rating"],
        rows,
      );
      assert.equal(spec?.type, "heatmap");
      const grid = heatmapGrid(rows, "year", "genre", "rating");
      assert.equal(grid.value("2021", "RPG"), undefined);
      assert.equal(grid.min, 0.8);
    });

    it("a YYYY-MM point keeps its year", () => {
      assert.deepEqual(
        drilldownFor(chart({ x: "month", drilldown: { by: "month" } }), {
          month: "2024-07",
        }),
        {
          kind: "games",
          filters: { month: 7, yearFrom: 2024, yearTo: 2024 },
        },
      );
    });

    it("a bare name column is not guessed as a game (it may be a company)", () => {
      assert.equal(guessDrilldownBy("name"), "none");
      assert.equal(
        drilldownFor(chart({ x: "name" }), { name: "Valve" }),
        undefined,
      );
    });
  });
});
