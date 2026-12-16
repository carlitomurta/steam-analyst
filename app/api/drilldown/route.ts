import { drilldownRequest } from "../../../lib/drilldown/schema.ts";
import { findGame, getGame, searchGames } from "../../../lib/queries/games.ts";
import { isAllowedRequestContext } from "../request-context.ts";

export const runtime = "nodejs";

// Chart click = fast path: no LLM, straight to ClickHouse,
// reusing the same queries the tools use

export async function POST(req: Request) {
  if (!isAllowedRequestContext(req)) {
    return Response.json(
      { error: "Cross-origin requests are not allowed." },
      { status: 403 },
    );
  }

  const parsed = drilldownRequest.safeParse(await req.json());
  if (!parsed.success)
    return Response.json({ error: parsed.error.message }, { status: 400 });

  const input = parsed.data;
  const signal = req.signal;
  if (input.kind === "games") {
    const result = await searchGames({
      filters: input.filters,
      sortBy: "reviews",
      signal,
    });
    return Response.json({ kind: "games", ...result });
  }
  const result =
    input.kind === "game"
      ? await getGame({ appId: input.appId, signal })
      : await findGame({ name: input.name, filters: input.filters, signal });
  return Response.json({ kind: "game", ...result });
}
