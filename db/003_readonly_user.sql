-- User for the app and the MCP. ClickHouse protects the database, not the prompt.
-- scripts/db-setup.ts replaces {{AGENT_PASSWORD}} with the value from .env

CREATE SETTINGS PROFILE OR REPLACE steam_agent_profile SETTINGS
    -- MAX values: the client may ask for less, never more
    -- 2 = cannot write or change the schema, but can adjust session settings
    readonly = 2,
    max_execution_time = 5 MAX 5,
    max_result_rows = 10000 MAX 10000,
    result_overflow_mode = 'throw' CONST,
    max_memory_usage = 2000000000 MAX 2000000000,
    -- JOIN keeps the right-hand table in memory: a dedicated limit so a bad JOIN cannot blow up
    max_bytes_in_join = 500000000 MAX 500000000,
    -- if the user clicks cancel and the connection drops, ClickHouse kills the query
    cancel_http_readonly_queries_on_client_close = 1 CONST;

CREATE USER OR REPLACE steam_agent
    IDENTIFIED WITH sha256_password BY '{{AGENT_PASSWORD}}'
    DEFAULT DATABASE steam
    SETTINGS PROFILE steam_agent_profile;

GRANT SELECT ON steam.* TO steam_agent;
-- dictGet is a separate privilege from SELECT
GRANT dictGet ON steam.* TO steam_agent;

CREATE QUOTA OR REPLACE steam_agent_quota
    FOR INTERVAL 1 hour MAX queries = 2000, read_rows = 5000000000
    TO steam_agent;
