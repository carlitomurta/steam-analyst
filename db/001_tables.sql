CREATE DATABASE IF NOT EXISTS steam;

-- "Raw" layer of the ELT: Node only moves the data, with no logic at all.
-- Each row is one game from games.json, stored as JSON text.
CREATE TABLE IF NOT EXISTS steam.games_raw
(
    app_id UInt32,
    raw    String CODEC(ZSTD(3))
)
ENGINE = MergeTree
ORDER BY app_id;

-- The clean table (steam.games) is created and filled by 002_transform.sql
