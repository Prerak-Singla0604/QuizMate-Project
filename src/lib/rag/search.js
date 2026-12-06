export const SEARCH_ATTEMPTS = 8;
export const SEARCH_RETRY_MS = 2000;

const wait = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

// Atlas Search indexes new documents asynchronously, so chunks uploaded a few
// seconds ago may not be searchable yet. Retry an empty result for a short time.
export async function searchUntilFound(search, { attempts = SEARCH_ATTEMPTS, delayMs = SEARCH_RETRY_MS, sleep = wait } = {}) {
    for (let attempt = 1; ; attempt++) {
        const results = await search();
        if (results.length > 0 || attempt >= attempts) return results;
        await sleep(delayMs);
    }
}
