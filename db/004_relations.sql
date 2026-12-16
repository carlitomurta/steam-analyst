-- Tables related to steam.games, so the agent can JOIN when the question needs it.
-- ClickHouse rule: only split out what has a DIFFERENT grain (game × tag, game × package)
-- or is a small dimension (companies). Everything else stays in the wide table.
-- Runs after 002_transform.sql (it needs steam.games to know which games were kept)
DROP DICTIONARY IF EXISTS steam.companies_dict;
DROP TABLE IF EXISTS steam.companies;
DROP TABLE IF EXISTS steam.game_tags;
DROP TABLE IF EXISTS steam.game_packages;

-- In the JSON, tags is {"Roguelike": 1200, "Pixel Graphics": 300}: the numbers are community VOTES.
-- The wide table keeps only the names; the votes live here (how strongly the tag fits that game)
CREATE TABLE steam.game_tags
(
    app_id  UInt32 COMMENT 'join with games.app_id',
    tag     LowCardinality(String),
    votes   UInt32 COMMENT 'community votes for the tag on this game',
    rank    UInt8 COMMENT 'position of the tag on the game (1 = most voted)'
)
ENGINE = MergeTree
ORDER BY (tag, app_id)
COMMENT 'game × tag with votes. E.g. tags that best define high-revenue games (JOIN games USING app_id WHERE rank <= 3)';

INSERT INTO steam.game_tags
SELECT
    app_id,
    kv.1 AS tag,
    kv.2 AS votes,
    -- the JSON is already ordered from most to least voted
    toUInt8(least(idx, 255)) AS rank
FROM steam.games_raw
ARRAY JOIN
    JSONExtractKeysAndValues(raw, 'tags', 'UInt32') AS kv,
    arrayEnumerate(JSONExtractKeysAndValues(raw, 'tags', 'UInt32')) AS idx
WHERE app_id IN (SELECT app_id FROM steam.games);

-- Purchase options in the store, one row per option of each "Buy" box (packages[].subs[]).
-- The raw text is store markup: "Name - $9.99" or, on sale, "Name - $9.99 $1.99" (regular, then sale)
-- or "Name - Free". It is split here into a clean name and real price columns, so no one has to parse
-- text in a query. Prices are a snapshot of the day the data was collected.
CREATE TABLE steam.game_packages
(
    app_id         UInt32 COMMENT 'join with games.app_id',
    package        String COMMENT 'the Buy box on the store page (e.g. Buy Terraria)',
    option_name    String COMMENT 'purchase option without the price (e.g. Terraria, Deluxe Edition, Game + Soundtrack)',
    kind           LowCardinality(String) COMMENT 'base (the game itself) | edition | bundle | soundtrack | subscription | commercial_license (for internet cafés, ignore in player analyses) | other. Heuristic from the name and position on the page',
    regular_price  Float32 COMMENT 'full price in US$ (0 = free)',
    sale_price     Float32 COMMENT 'price on the day the data was collected, in US$ (= regular_price when not on sale)',
    discount_pct   UInt8 COMMENT 'discount on the day the data was collected (0-100)'
)
ENGINE = MergeTree
ORDER BY (app_id, kind)
COMMENT 'game × purchase option. 95% of games have a single base option; editions/bundles exist for ~5k games. E.g. do games with paid editions sell more? (countIf(kind = ''edition'') per app_id JOIN games). Filter kind != ''commercial_license''';

INSERT INTO steam.game_packages
WITH options AS
(
    SELECT
        r.app_id AS app_id,
        g.name AS game,
        pkg_idx = 1 AND sub_idx = 1 AS is_first,
        trim(JSONExtractString(pkg, 'title')) AS package,
        JSONExtractString(sub, 'text') AS text,
        toFloat32(JSONExtractFloat(sub, 'price')) AS price,
        -- "$9.99 / month", "$48.00 / 3 months", "$4.99 / 30 days": the text is the plan itself
        match(lower(text), '/\\s*([0-9]+\\s*)?(month|day|week|year)s?\\b') AS is_subscription,
        -- "Name - $9.99 $1.99" / "Name - $0.00 Free" / "Name - Free" -> "Name"
        trim(replaceRegexpOne(text, '\\s+-\\s+(\\$[0-9.,]+(\\s+(\\$[0-9.,]+|Free))?|Free)\\s*$', '')) AS option_name,
        -- the prices written in the text: [regular, sale] when on sale
        arrayMap(x -> toFloat32OrZero(replaceAll(x, ',', '')), extractAll(text, '\\$([0-9.,]+)')) AS text_prices,
        -- names compared ignoring case, punctuation and ™/® (non-Latin letters are kept)
        replaceRegexpAll(lower(option_name), '[^\\p{L}\\p{N}]', '') AS option_norm,
        replaceRegexpAll(lower(game), '[^\\p{L}\\p{N}]', '') AS game_norm
    FROM steam.games_raw AS r
    INNER JOIN steam.games AS g USING (app_id)
    ARRAY JOIN
        JSONExtractArrayRaw(r.raw, 'packages') AS pkg,
        arrayEnumerate(JSONExtractArrayRaw(r.raw, 'packages')) AS pkg_idx
    ARRAY JOIN
        JSONExtractArrayRaw(pkg, 'subs') AS sub,
        arrayEnumerate(JSONExtractArrayRaw(pkg, 'subs')) AS sub_idx
)
SELECT DISTINCT
    app_id,
    package,
    if(is_subscription, text, option_name) AS option_name,
    multiIf(
        is_subscription, 'subscription',
        match(lower(option_name), 'commercial license'), 'commercial_license',
        option_norm = game_norm, 'base',
        match(lower(option_name), 'soundtrack|\\bost\\b|artbook|art book'), 'soundtrack',
        match(lower(option_name), 'bundle|\\bpack\\b|collection|trilogy|\\+'), 'bundle',
        match(lower(option_name), 'deluxe|gold|ultimate|premium|complete|definitive|collector|supporter|edition|season pass'), 'edition',
        -- Steam lists the main purchase first: usually the game under its store name
        is_first, 'base',
        'other'
    ) AS kind,
    -- on sale the text has two prices and the first one is the regular price
    if(NOT is_subscription AND length(text_prices) >= 2 AND text_prices[1] > price, text_prices[1], price) AS regular_price,
    price AS sale_price,
    toUInt8(if(regular_price > 0, round((1 - sale_price / regular_price) * 100), 0)) AS discount_pct
FROM options;

-- Small dimension: one row per company (developer and/or publisher)
CREATE TABLE steam.companies
(
    name            String COMMENT 'join with arrayJoin(games.developers) or arrayJoin(games.publishers)',
    developed       UInt32 COMMENT 'games it developed',
    published       UInt32 COMMENT 'games it published',
    self_published  UInt32 COMMENT 'games where it was both developer and publisher (self-published indie)',
    first_year      UInt16 COMMENT 'year of the first release (veteran × newcomer)',
    last_year       UInt16,
    revenue         Float64 COMMENT 'sum of est_revenue for the games it worked on'
)
ENGINE = MergeTree
ORDER BY name
COMMENT 'one row per company. Also available in the companies_dict dictionary: dictGet(''steam.companies_dict'', ''first_year'', name)';

INSERT INTO steam.companies
SELECT
    company AS name,
    countIf(role = 'dev')                    AS developed,
    countIf(role = 'pub')                    AS published,
    countIf(role = 'pub' AND has(developers, company)) AS self_published,
    min(release_year)                        AS first_year,
    max(release_year)                        AS last_year,
    -- a game counts once per company, even when it is both dev and publisher
    sumIf(est_revenue, role = 'dev' OR NOT has(developers, company)) AS revenue
FROM
(
    SELECT company, 'dev' AS role, developers, release_year, est_revenue
    FROM steam.games ARRAY JOIN developers AS company
    UNION ALL
    SELECT company, 'pub' AS role, developers, release_year, est_revenue
    FROM steam.games ARRAY JOIN publishers AS company
)
WHERE company != ''
GROUP BY company;

-- Dictionary: the table stays in memory, and dictGet is a key lookup, no JOIN.
-- Ideal for enriching a small dimension inside a large query
CREATE DICTIONARY steam.companies_dict
(
    name        String,
    developed   UInt32,
    published   UInt32,
    first_year  UInt16,
    revenue     Float64
)
PRIMARY KEY name
SOURCE(CLICKHOUSE(TABLE 'companies' DB 'steam'))
LAYOUT(COMPLEX_KEY_HASHED())
LIFETIME(0);
