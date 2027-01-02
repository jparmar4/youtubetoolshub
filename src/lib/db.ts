import mysql, { RowDataPacket } from "mysql2/promise";

let pool: mysql.Pool | null = null;

function normalizeMysqlHost(rawHost: string): string {
    const trimmed = rawHost.trim().toLowerCase();
    // Node 20 resolves "localhost" to IPv6 "::1" first, which Hostinger MariaDB denies.
    if (trimmed === "localhost" || trimmed === "::1" || trimmed === "[::1]") {
        return "127.0.0.1";
    }
    return rawHost.trim();
}

export function getPool(): mysql.Pool {
    if (!pool) {
        const connectionUrl = process.env.MYSQL_URL || process.env.DATABASE_URL;
        const rawHost = process.env.MYSQL_HOST || process.env.DB_HOST;
        const host = rawHost ? normalizeMysqlHost(rawHost) : rawHost;
        const user = process.env.MYSQL_USER || process.env.DB_USER;
        const password = process.env.MYSQL_PASSWORD || process.env.DB_PASSWORD;
        const database = process.env.MYSQL_DATABASE || process.env.DB_NAME;
        const port = Number(process.env.MYSQL_PORT || process.env.DB_PORT || 3306);

        if (connectionUrl && connectionUrl.startsWith("mysql://")) {
            let resolvedUrl = connectionUrl;
            try {
                const parsed = new URL(connectionUrl);
                if (parsed.hostname) {
                    parsed.hostname = normalizeMysqlHost(parsed.hostname);
                    resolvedUrl = parsed.toString();
                }
            } catch {
                // Keep raw connection string if URL parsing fails
            }
            pool = mysql.createPool(resolvedUrl);
        } else if (host && user && password && database) {
            pool = mysql.createPool({
                host,
                user,
                password,
                database,
                port,
                waitForConnections: true,
                connectionLimit: 10,
                queueLimit: 0,
                enableKeepAlive: true,
                connectTimeout: 10000,
            });
        } else {
            throw new Error(
                "Database not configured: set MYSQL_URL (mysql://…) or MYSQL_HOST, MYSQL_USER, MYSQL_PASSWORD, MYSQL_DATABASE."
            );
        }

        // Auto-recover if Hostinger drops idle connection
        const underlyingPool = (pool as unknown as { pool?: { on?: (event: string, fn: (err: { code?: string }) => void) => void } })?.pool;
        if (underlyingPool?.on) {
            underlyingPool.on("error", (err) => {
                console.error("MySQL connection pool error:", err);
                if (
                    err?.code === "PROTOCOL_CONNECTION_LOST" ||
                    err?.code === "ECONNRESET" ||
                    err?.code === "ER_ACCESS_DENIED_ERROR" ||
                    err?.code === "ECONNREFUSED"
                ) {
                    pool = null;
                }
            });
        }
    }
    return pool;
}

export interface DbRow {
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    [key: string]: any;
}

export async function sql<T = DbRow>(
    strings: TemplateStringsArray,
    ...values: unknown[]
): Promise<{ rows: T[] }> {
    if (!tablesEnsured) {
        await ensureTablesExist().catch((err) => {
            console.error("[Database] ensureTablesExist failed:", err);
        });
    }

    let queryText = "";
    const params: unknown[] = [];

    for (let i = 0; i < strings.length; i++) {
        queryText += strings[i];
        if (i < values.length) {
            queryText += "?";
            params.push(values[i]);
        }
    }

    const currentPool = getPool();
    const [result] = await currentPool.query<RowDataPacket[]>(queryText, params);
    return { rows: Array.isArray(result) ? (result as unknown as T[]) : [] };
}

export const db = {
    sql,
    query: async <T = DbRow>(
        queryText: string,
        params: unknown[] = []
    ): Promise<{ rows: T[] }> => {
        if (!tablesEnsured) {
            await ensureTablesExist().catch((err) => {
                console.error("[Database] ensureTablesExist failed:", err);
            });
        }
        const currentPool = getPool();
        const [result] = await currentPool.query<RowDataPacket[]>(queryText, params);
        return { rows: Array.isArray(result) ? (result as unknown as T[]) : [] };
    },
    getPool,
};

let tablesEnsured = false;
let tablesPromise: Promise<void> | null = null;

// Helper to ensure MySQL tables exist
export async function ensureTablesExist() {
    if (tablesEnsured) return;
    if (tablesPromise) return tablesPromise;

    tablesPromise = (async () => {
        try {
            const currentPool = getPool();

            await currentPool.query(`
                CREATE TABLE IF NOT EXISTS history_items (
                    id VARCHAR(36) PRIMARY KEY,
                    user_email VARCHAR(255) NOT NULL,
                    tool_slug VARCHAR(100) NOT NULL,
                    content JSON NOT NULL,
                    type VARCHAR(50) DEFAULT 'other',
                    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
                    expires_at TIMESTAMP NULL,
                    INDEX idx_history_user_email (user_email),
                    INDEX idx_history_expires_at (expires_at)
                ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
            `);

            await currentPool.query(`
                CREATE TABLE IF NOT EXISTS user_usage (
                    user_email VARCHAR(255) PRIMARY KEY,
                    date DATE NOT NULL,
                    usage_data JSON NULL
                ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
            `);

            await currentPool.query(`
                CREATE TABLE IF NOT EXISTS subscriptions (
                    user_email VARCHAR(255) PRIMARY KEY,
                    plan VARCHAR(50) NOT NULL,
                    status VARCHAR(50) NOT NULL,
                    start_date TIMESTAMP NULL,
                    end_date TIMESTAMP NULL,
                    payment_id VARCHAR(100) NULL,
                    INDEX idx_sub_status (status)
                ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
            `);

            await currentPool.query(`
                CREATE TABLE IF NOT EXISTS newsletter_subscribers (
                    email VARCHAR(255) PRIMARY KEY,
                    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
                    source VARCHAR(255) DEFAULT 'website'
                ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
            `);

            await currentPool.query(`
                CREATE TABLE IF NOT EXISTS billing_profiles (
                    user_email VARCHAR(255) PRIMARY KEY,
                    provider VARCHAR(32) NOT NULL DEFAULT 'razorpay',
                    plan_tier VARCHAR(32) NOT NULL DEFAULT 'pro',
                    customer_id VARCHAR(128) NULL,
                    subscription_id VARCHAR(128) NULL,
                    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
                ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
            `);

            await currentPool.query(`
                CREATE TABLE IF NOT EXISTS user_workspaces (
                    user_email VARCHAR(255) PRIMARY KEY,
                    workspace_json JSON NULL,
                    video_packs_json JSON NULL,
                    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
                ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
            `);

            await currentPool.query(`
                CREATE TABLE IF NOT EXISTS tracked_channels (
                    id VARCHAR(36) PRIMARY KEY,
                    user_email VARCHAR(255) NOT NULL,
                    channel_handle VARCHAR(120) NOT NULL,
                    channel_id VARCHAR(64) NOT NULL,
                    channel_title VARCHAR(255) NOT NULL,
                    avatar VARCHAR(512) NULL,
                    subscribers BIGINT NULL,
                    median_views BIGINT NOT NULL DEFAULT 0,
                    latest_video_id VARCHAR(32) NULL,
                    latest_video_title VARCHAR(300) NULL,
                    latest_thumbnail VARCHAR(512) NULL,
                    top_outlier_ratio DECIMAL(6,2) NOT NULL DEFAULT 1.00,
                    change_alert VARCHAR(300) NULL,
                    last_checked_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
                    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
                    UNIQUE KEY uniq_user_channel (user_email, channel_id),
                    INDEX idx_tracked_user (user_email)
                ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
            `);

            await currentPool.query(`
                CREATE TABLE IF NOT EXISTS channel_snapshots (
                    id VARCHAR(36) PRIMARY KEY,
                    tracked_channel_id VARCHAR(36) NOT NULL,
                    subscribers BIGINT NULL,
                    median_views BIGINT NOT NULL DEFAULT 0,
                    top_outlier_ratio DECIMAL(6,2) NOT NULL DEFAULT 1.00,
                    snapshot_date DATE NOT NULL,
                    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
                    INDEX idx_snap_channel (tracked_channel_id, snapshot_date)
                ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
            `);

            await currentPool.query(`
                CREATE TABLE IF NOT EXISTS user_api_keys (
                    id VARCHAR(36) PRIMARY KEY,
                    user_email VARCHAR(255) NOT NULL,
                    key_prefix VARCHAR(24) NOT NULL,
                    key_hash VARCHAR(64) NOT NULL,
                    label VARCHAR(100) NOT NULL DEFAULT 'Default API Key',
                    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
                    last_used_at TIMESTAMP NULL,
                    INDEX idx_api_key_user (user_email),
                    UNIQUE KEY uniq_key_hash (key_hash)
                ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
            `);

            await currentPool.query(`
                CREATE TABLE IF NOT EXISTS redeemed_payments (
                    payment_id VARCHAR(128) PRIMARY KEY,
                    provider VARCHAR(32) NOT NULL,
                    user_email VARCHAR(255) NOT NULL,
                    plan VARCHAR(64) NOT NULL,
                    redeemed_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
                    INDEX idx_redeemed_user (user_email)
                ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
            `);

            tablesEnsured = true;
            console.log("[Database] MySQL tables verified and initialized.");
        } catch (error) {
            console.error("[Database] Error initializing MySQL tables:", error);
        } finally {
            tablesPromise = null;
        }
    })();

    return tablesPromise;
}
