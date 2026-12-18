const { createClient } = require("redis");

let client = null;
let ready = false;

const isRedisConfigured = () => Boolean(process.env.REDIS_URL);

const initRedis = async () => {
    if (!isRedisConfigured() || client) return;
    try {
        client = createClient({ url: process.env.REDIS_URL });
        client.on("error", () => {
            ready = false;
        });
        await client.connect();
        ready = true;
        console.log("Redis connected");
    } catch (err) {
        ready = false;
        console.log("Redis connection skipped:", err.message);
    }
};

const getCachedJson = async (key) => {
    if (!ready || !client) return null;
    try {
        const val = await client.get(key);
        return val ? JSON.parse(val) : null;
    } catch {
        return null;
    }
};

const setCachedJson = async (key, data, ttlSeconds = 45) => {
    if (!ready || !client) return;
    try {
        await client.setEx(key, ttlSeconds, JSON.stringify(data));
    } catch {
        // Ignore cache write errors
    }
};

const invalidateUserFeedCache = async (userId) => {
    if (!ready || !client) return;
    try {
        const keys = await client.keys(`feed:${userId}:*`);
        if (keys.length > 0) {
            await client.del(keys);
        }
    } catch {
        // Ignore cache invalidation errors
    }
};

module.exports = {
    isRedisConfigured,
    initRedis,
    getCachedJson,
    setCachedJson,
    invalidateUserFeedCache
};
