-- ELT: all the cleaning happens here, inside ClickHouse.
-- Rebuilds the clean table from games_raw (running it again = rebuild, no re-ingestion)
-- The COMMENTs live in the database itself: the describe_schema tool reads them from system.columns
DROP VIEW IF EXISTS steam.tag_pairs_mv;
DROP TABLE IF EXISTS steam.tag_pairs;
DROP TABLE IF EXISTS steam.games;

CREATE TABLE steam.games
(
    app_id             UInt32 COMMENT 'Steam game id (key for every table)',
    name               String,
    release_date       Date,
    release_year       UInt16,
    price              Float32 COMMENT 'full price in US$ (without the discount on the day the data was collected)',
    price_current      Float32 COMMENT 'price on the day the data was collected',
    discount           UInt8 COMMENT 'discount % on the day the data was collected',
    is_free            Bool,
    required_age       UInt8,
    short_description  String,
    header_image       String,
    windows            Bool,
    mac                Bool,
    linux              Bool,
    platforms          Array(LowCardinality(String)) COMMENT 'Windows/Mac/Linux',
    metacritic_score   UInt8 COMMENT '0 = no score',
    positive           UInt32,
    negative           UInt32,
    total_reviews      UInt32,
    rating             Nullable(Float32) COMMENT '% of positive reviews (raw)',
    score              Nullable(Float32) COMMENT 'score adjusted by the number of reviews (SteamDB); use it for rating rankings',
    -- the dataset has no revenue and SteamSpy only gives owner ranges, which tie many games
    est_revenue        Float64 COMMENT 'estimated revenue (Boxleiter: reviews × 30 × full price); free = 0',
    owners_min         UInt64 COMMENT 'SteamSpy owner range; 0 = no data',
    owners_max         UInt64,
    owners_mid         UInt64,
    peak_ccu           UInt32 COMMENT 'peak concurrent players; 0 = no data',
    achievements       UInt32,
    recommendations    UInt32,
    playtime_hours     Float32 COMMENT 'median hours played; 0 = no data',
    developers         Array(String) COMMENT 'join with companies.name via arrayJoin',
    publishers         Array(String) COMMENT 'join with companies.name via arrayJoin',
    genres             Array(LowCardinality(String)),
    categories         Array(LowCardinality(String)),
    tags               Array(LowCardinality(String)) COMMENT 'names only; votes are in game_tags',
    languages          Array(LowCardinality(String)),

    -- data skipping indexes: they speed up filters like has(genres, 'RPG')
    INDEX idx_genres genres TYPE bloom_filter GRANULARITY 4,
    INDEX idx_tags   tags   TYPE bloom_filter GRANULARITY 4
)
ENGINE = MergeTree
ORDER BY (release_year, app_id)
COMMENT 'one game per row (wide, denormalized table)';

-- Pairs of tags that appear together on the same game ("what goes well with Roguelike?").
-- The materialized view is an INSERT trigger: each batch written to games produces the pairs
-- and SummingMergeTree sums rows with the same key in the background
CREATE TABLE steam.tag_pairs
(
    tag_a    LowCardinality(String) COMMENT 'filter on this column: each pair appears in both directions (a, b) and (b, a)',
    tag_b    LowCardinality(String),
    games    UInt64 COMMENT 'games with both tags',
    reviews  UInt64 COMMENT 'sum of total_reviews for those games',
    revenue  Float64 COMMENT 'sum of est_revenue for those games'
)
ENGINE = SummingMergeTree
ORDER BY (tag_a, tag_b)
COMMENT 'tag co-occurrence (materialized view over games). E.g. WHERE tag_a = ''Rogue-like'' GROUP BY tag_b ORDER BY sum(games) DESC. Always use sum() with GROUP BY: rows not merged yet may repeat';

CREATE MATERIALIZED VIEW steam.tag_pairs_mv TO steam.tag_pairs AS
SELECT
    pair.1               AS tag_a,
    pair.2               AS tag_b,
    1                    AS games,
    total_reviews        AS reviews,
    est_revenue          AS revenue
FROM steam.games
-- every combination of 2 tags of the game, in both directions:
-- so "what goes well with X?" is just WHERE tag_a = 'X'
ARRAY JOIN arrayFilter(p -> p.1 != p.2,
                       arrayFlatten(arrayMap(a -> arrayMap(b -> (a, b), tags), tags))) AS pair;

INSERT INTO steam.games
WITH
    -- release_date may come as text ("Oct 21, 2008") or as an object {date, coming_soon}
    if(JSONType(raw, 'release_date') = 'Object',
       JSONExtractString(raw, 'release_date', 'date'),
       JSONExtractString(raw, 'release_date')) AS release_text,
    toDate(parseDateTimeBestEffortOrZero(release_text)) AS parsed_date,

    -- "20000 - 50000" -> [20000, 50000]
    arrayMap(x -> toUInt64OrZero(trim(x)),
             splitByString(' - ', JSONExtractString(raw, 'estimated_owners'))) AS owners,

    JSONExtractUInt(raw, 'positive') AS pos,
    JSONExtractUInt(raw, 'negative') AS neg,
    if(pos + neg > 0, pos / (pos + neg), NULL) AS raw_rating,

    -- the dataset "price" already INCLUDES the discount of the day (Terraria: 4.99 at 50% off).
    -- Full price = price / (1 - discount)
    JSONExtractFloat(raw, 'price') AS current_price,
    toUInt8(least(JSONExtractUInt(raw, 'discount'), 99)) AS discount_pct,
    current_price / (1 - discount_pct / 100) AS raw_full_price,
    -- the division gives odd cents (4.99 / 0.5 = 9.98): snap back to Steam's ".99" when close
    if(discount_pct > 0 AND abs(ceil(raw_full_price) - 0.01 - raw_full_price) < 0.05,
       ceil(raw_full_price) - 0.01,
       round(raw_full_price, 2)) AS full_price,

    JSONExtract(raw, 'genres', 'Array(String)') AS genre_list,

    -- tags is an object {"Indie": 120, "RPG": 80}: the keys become an Array
    if(JSONType(raw, 'tags') = 'Array',
       JSONExtract(raw, 'tags', 'Array(String)'),
       JSONExtractKeys(raw, 'tags')) AS tag_list,

    -- languages may come as a list or as comma-separated text
    if(JSONType(raw, 'supported_languages') = 'Array',
       JSONExtract(raw, 'supported_languages', 'Array(String)'),
       splitByRegexp(',\\s*', JSONExtractString(raw, 'supported_languages'))) AS language_list
SELECT
    app_id,
    JSONExtractString(raw, 'name')                           AS name,
    parsed_date                                              AS release_date,
    toYear(parsed_date)                                      AS release_year,
    full_price                                               AS price,
    current_price                                            AS price_current,
    discount_pct                                             AS discount,
    -- the dataset has no is_free: a game is free if its genre is Free To Play, or if it costs 0
    -- and has a package in the store (no package = not for sale, e.g. GTA V Legacy -> unknown price)
    has(genre_list, 'Free To Play')
      OR (current_price = 0 AND notEmpty(JSONExtractArrayRaw(raw, 'packages'))) AS is_free,
    toUInt8(least(JSONExtractUInt(raw, 'required_age'), 255)) AS required_age,
    JSONExtractString(raw, 'short_description')              AS short_description,
    JSONExtractString(raw, 'header_image')                   AS header_image,
    JSONExtractBool(raw, 'windows')                          AS windows,
    JSONExtractBool(raw, 'mac')                              AS mac,
    JSONExtractBool(raw, 'linux')                            AS linux,
    arrayFilter(x -> x != '', [if(windows, 'Windows', ''), if(mac, 'Mac', ''), if(linux, 'Linux', '')]) AS platforms,
    toUInt8(least(JSONExtractUInt(raw, 'metacritic_score'), 100)) AS metacritic_score,
    pos                                                      AS positive,
    neg                                                      AS negative,
    pos + neg                                                AS total_reviews,
    raw_rating                                               AS rating,
    -- SteamDB adjusted score: pulls games with few reviews towards 50%.
    -- 96 positive / 0 negative: 100% -> ~87%. CS2 (8.8M, 86.7%) stays at ~86%
    if(pos + neg > 0, raw_rating - (raw_rating - 0.5) * pow(2, -log10(pos + neg + 1)), NULL) AS score,
    -- free games or games without a known price: 0 (their revenue comes from microtransactions, not in the dataset)
    if(is_free OR full_price = 0, 0, (pos + neg) * 30 * full_price) AS est_revenue,
    owners[1]                                                AS owners_min,
    owners[2]                                                AS owners_max,
    intDiv(owners[1] + owners[2], 2)                         AS owners_mid,
    JSONExtractUInt(raw, 'peak_ccu')                         AS peak_ccu,
    JSONExtractUInt(raw, 'achievements')                     AS achievements,
    JSONExtractUInt(raw, 'recommendations')                  AS recommendations,
    round(JSONExtractUInt(raw, 'median_playtime_forever') / 60, 1) AS playtime_hours,
    JSONExtract(raw, 'developers', 'Array(String)')          AS developers,
    JSONExtract(raw, 'publishers', 'Array(String)')          AS publishers,
    genre_list                                               AS genres,
    JSONExtract(raw, 'categories', 'Array(String)')          AS categories,
    tag_list                                                 AS tags,
    arrayFilter(x -> x != '', language_list)                 AS languages
FROM steam.games_raw
-- excluded: no name, no valid date, test builds without a developer ("Playtest")
-- and releases dated in the future
WHERE name != '' AND release_year >= 1997 AND notEmpty(developers) AND release_date <= today();

OPTIMIZE TABLE steam.games FINAL;
OPTIMIZE TABLE steam.tag_pairs FINAL;
