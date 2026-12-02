import { createHash } from "node:crypto";

// ==========================================
// 1. CACHE CONFIGURATION
// ==========================================

const MAX_CACHE_SIZE = 200;

const DEFAULT_TTL = 15 * 60 * 1000;

const responseCache = new Map();

const pendingRequests = new Map();

const stats = {
  hits: 0,
  misses: 0,
  deduplicated: 0,
  evictions: 0,
};

// ==========================================
// 2. GENERATE CACHE KEY
// ==========================================

export function createAIKey(data) {
  return createHash("sha256")
    .update(JSON.stringify(data))
    .digest("hex");
}

// ==========================================
// 3. REMOVE EXPIRED ENTRIES
// ==========================================

function removeExpiredEntries() {
  const now = Date.now();

  for (const [key, entry] of responseCache) {
    if (entry.expiresAt <= now) {
      responseCache.delete(key);
    }
  }
}

// ==========================================
// 4. GET CACHED RESPONSE
// ==========================================

export function getCachedResponse(key) {
  const entry = responseCache.get(key);

  if (!entry) return undefined;

  if (entry.expiresAt <= Date.now()) {
    responseCache.delete(key);

    return undefined;
  }

  // Move recently accessed entry to the end.

  responseCache.delete(key);
  responseCache.set(key, entry);

  stats.hits++;

  return structuredClone(entry.value);
}

// ==========================================
// 5. STORE RESPONSE
// ==========================================

export function setCachedResponse(
  key,
  value,
  ttl = DEFAULT_TTL
) {
  if (
    value === null ||
    value === undefined
  ) return;

  removeExpiredEntries();

  responseCache.delete(key);

  while (
    responseCache.size >= MAX_CACHE_SIZE
  ) {
    const oldestKey =
      responseCache.keys().next().value;

    responseCache.delete(oldestKey);

    stats.evictions++;
  }

  responseCache.set(key, {
    value: structuredClone(value),

    expiresAt: Date.now() + ttl,
  });
}

// ==========================================
// 6. CACHE AND REQUEST DEDUPLICATION
// ==========================================

export async function withAICache(
  key,
  generator,
  {
    ttl = DEFAULT_TTL,
    force = false,
  } = {}
) {
  if (!force) {
    const cached = getCachedResponse(key);

    if (cached !== undefined) {
      console.log(
        "[AI Cache] Cached response reused."
      );

      return cached;
    }
  }

  // Reuse an identical request already running.

  if (pendingRequests.has(key)) {
    stats.deduplicated++;

    console.log(
      "[AI Cache] Duplicate request prevented."
    );

    return structuredClone(
      await pendingRequests.get(key)
    );
  }

  stats.misses++;

  const request = Promise.resolve()
    .then(generator)
    .then((result) => {
      if (
        result !== null &&
        result !== undefined
      ) {
        setCachedResponse(
          key,
          result,
          ttl
        );
      }

      return result;
    })
    .finally(() => {
      pendingRequests.delete(key);
    });

  pendingRequests.set(key, request);

  return structuredClone(await request);
}

// ==========================================
// 7. CACHE STATISTICS
// ==========================================

export function getAICacheStats() {
  removeExpiredEntries();

  return {
    ...stats,

    cachedResponses: responseCache.size,

    pendingRequests: pendingRequests.size,

    maxCacheSize: MAX_CACHE_SIZE,
  };
}

// ==========================================
// 8. CLEAR CACHE
// ==========================================

export function clearAICache() {
  responseCache.clear();

  console.log(
    "[AI Cache] Response cache cleared."
  );
}