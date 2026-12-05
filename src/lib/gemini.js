const BASE_URL = "https://generativelanguage.googleapis.com/v1beta/models";

export const GENERATION_MODEL = process.env.GEMINI_MODEL || "gemini-3.5-flash-lite";
export const EMBEDDING_MODEL = process.env.GEMINI_EMBEDDING_MODEL || "gemini-embedding-2";
export const EMBEDDING_DIMENSIONS = 768;

const RETRYABLE = new Set([429, 500, 502, 503, 504]);
const EMBEDDING_BATCH_SIZE = 50;

export class GeminiError extends Error {
    constructor(message, status = 502) {
        super(message);
        this.name = "GeminiError";
        this.status = status;
    }
}

async function callGemini(model, method, body, { fetchImpl = fetch, retries = 2, retryDelayMs = 1000 } = {}) {
    if (!process.env.GEMINI_API_KEY) {
        throw new GeminiError("GEMINI_API_KEY is not configured.", 500);
    }

    for (let attempt = 0; ; attempt++) {
        const response = await fetchImpl(`${BASE_URL}/${model}:${method}`, {
            method: "POST",
            headers: {
                "Content-Type": "application/json",
                "x-goog-api-key": process.env.GEMINI_API_KEY,
            },
            body: JSON.stringify(body),
        });

        if (response.ok) return response.json();

        if (attempt >= retries || !RETRYABLE.has(response.status)) {
            const detail = await response.text().catch(() => "");
            console.error(`Gemini ${method} failed with ${response.status}: ${detail.slice(0, 500)}`);
            throw new GeminiError(
                response.status === 429 ? "AI rate limit reached. Try again in a minute." : "The AI service request failed.",
                response.status === 429 ? 429 : 502
            );
        }

        await new Promise((resolve) => setTimeout(resolve, retryDelayMs * 2 ** attempt));
    }
}

export async function generateText(parts, { generationConfig, ...options } = {}) {
    const data = await callGemini(
        GENERATION_MODEL,
        "generateContent",
        { contents: [{ parts }], ...(generationConfig && { generationConfig }) },
        options
    );

    const candidate = data?.candidates?.[0];
    if (candidate?.finishReason === "MAX_TOKENS") {
        throw new GeminiError("The document is too long to process. Split it into smaller files.", 413);
    }
    if (candidate?.finishReason === "RECITATION") {
        throw new GeminiError("The AI service declined to read this document. Try your own notes or another file.", 422);
    }

    const text = candidate?.content?.parts?.map((part) => part.text || "").join("").trim();
    if (!text) throw new GeminiError("The AI service returned an empty response.");
    return text;
}

export async function generateJson(parts, schema, options = {}) {
    const text = await generateText(parts, {
        ...options,
        generationConfig: { responseMimeType: "application/json", responseSchema: schema },
    });
    try {
        return JSON.parse(text);
    } catch {
        throw new GeminiError("The AI service returned invalid JSON.");
    }
}

export async function embedTexts(texts, options = {}) {
    const vectors = [];
    for (let start = 0; start < texts.length; start += EMBEDDING_BATCH_SIZE) {
        const batch = texts.slice(start, start + EMBEDDING_BATCH_SIZE);
        const data = await callGemini(
            EMBEDDING_MODEL,
            "batchEmbedContents",
            {
                requests: batch.map((text) => ({
                    model: `models/${EMBEDDING_MODEL}`,
                    content: { parts: [{ text }] },
                    outputDimensionality: EMBEDDING_DIMENSIONS,
                })),
            },
            options
        );

        const embeddings = data?.embeddings;
        if (embeddings?.length !== batch.length || embeddings.some((e) => e.values?.length !== EMBEDDING_DIMENSIONS)) {
            throw new GeminiError("The AI service returned unexpected embeddings.");
        }
        vectors.push(...embeddings.map((e) => e.values));
    }
    return vectors;
}
