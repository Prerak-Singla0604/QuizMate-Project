import assert from "node:assert/strict";
import { after, test } from "node:test";
import mongoose from "mongoose";
import DocumentChunk from "../src/app/models/documentChunk.js";
import { EMBEDDING_DIMENSIONS } from "../src/lib/gemini.js";
import { VECTOR_INDEX_NAME } from "../src/lib/rag/config.js";

const vector = (position) => Array.from({ length: EMBEDDING_DIMENSIONS }, (_, i) => (i === position ? 1 : 0.001));
const ownerId = new mongoose.Types.ObjectId();
const documentId = new mongoose.Types.ObjectId();

after(() => mongoose.disconnect());

test("vector search returns the closest chunk from the requested document only", async () => {
    await mongoose.connect(process.env.MONGODB_URI);
    await DocumentChunk.insertMany([
        { documentId, ownerId, index: 0, page: 1, text: "near", embedding: vector(0) },
        { documentId, ownerId, index: 1, page: 2, text: "far", embedding: vector(1) },
        { documentId: new mongoose.Types.ObjectId(), ownerId, index: 0, page: 1, text: "other document", embedding: vector(0) },
    ]);

    let results = [];
    for (let attempt = 0; attempt < 60 && results.length < 2; attempt++) {
        try {
            results = await DocumentChunk.aggregate([
                { $vectorSearch: { index: VECTOR_INDEX_NAME, path: "embedding", queryVector: vector(0), numCandidates: 100, limit: 5, filter: { documentId, ownerId } } },
            ]);
        } catch (error) {
            if (!/INITIAL_SYNC|NOT_STARTED/.test(error.message)) throw error;
        }
        if (results.length < 2) await new Promise((resolve) => setTimeout(resolve, 2000));
    }

    assert.deepEqual(results.map((r) => r.text), ["near", "far"]);
});
