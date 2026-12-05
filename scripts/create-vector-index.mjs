import mongoose from "mongoose";
import { EMBEDDING_DIMENSIONS } from "../src/lib/gemini.js";
import { VECTOR_INDEX_NAME } from "../src/lib/rag/config.js";

if (!process.env.MONGODB_URI) {
    console.error("Set MONGODB_URI first, for example: node --env-file=.env.local scripts/create-vector-index.mjs");
    process.exit(1);
}

try {
    await mongoose.connect(process.env.MONGODB_URI);
    const db = mongoose.connection.db;
    const existing = await db.listCollections({ name: "documentchunks" }).toArray();
    if (existing.length === 0) await db.createCollection("documentchunks");

    await db.collection("documentchunks").createSearchIndex({
        name: VECTOR_INDEX_NAME,
        type: "vectorSearch",
        definition: {
            fields: [
                { type: "vector", path: "embedding", numDimensions: EMBEDDING_DIMENSIONS, similarity: "cosine" },
                { type: "filter", path: "documentId" },
                { type: "filter", path: "ownerId" },
            ],
        },
    });
    console.log(`Index "${VECTOR_INDEX_NAME}" requested. Atlas may take a few minutes to build it.`);
} catch (error) {
    console.error("Could not create the index:", error.message);
    process.exitCode = 1;
} finally {
    await mongoose.disconnect();
}
