import mongoose from "mongoose";
import { NextResponse } from "next/server";
import DocumentChunk from "@/app/models/documentChunk";
import StudyDocument from "@/app/models/studyDocument";
import { embedTexts } from "@/lib/gemini";
import { connectToDatabase } from "@/lib/mongodb";
import { RETRIEVAL_LIMIT, VECTOR_INDEX_NAME } from "@/lib/rag/config";
import { fail, handleError, requireTeacher } from "@/lib/rag/guard";
import { generateQuestions, MAX_QUESTIONS, QUESTION_TYPES } from "@/lib/rag/questions";
import { searchUntilFound } from "@/lib/rag/search";

export const maxDuration = 60;

export async function POST(req) {
    try {
        const { userId, error } = await requireTeacher();
        if (error) return error;

        const { documentId, topic, count = 3, type = QUESTION_TYPES[0] } = await req.json();
        if (!mongoose.isValidObjectId(documentId)) return fail("Choose a document.", 400);
        if (typeof topic !== "string" || !topic.trim() || topic.length > 300) {
            return fail("Enter a topic of up to 300 characters.", 400);
        }
        if (!Number.isInteger(count) || count < 1 || count > MAX_QUESTIONS) {
            return fail(`Ask for 1 to ${MAX_QUESTIONS} questions.`, 400);
        }
        if (!QUESTION_TYPES.includes(type)) return fail("Unknown question type.", 400);

        await connectToDatabase();
        if (!(await StudyDocument.exists({ _id: documentId, ownerId: userId }))) {
            return fail("Document not found.", 404);
        }

        const [queryVector] = await embedTexts([`task: search result | query: ${topic.trim()}`]);
        const chunks = await searchUntilFound(() => DocumentChunk.aggregate([
            {
                $vectorSearch: {
                    index: VECTOR_INDEX_NAME,
                    path: "embedding",
                    queryVector,
                    numCandidates: RETRIEVAL_LIMIT * 20,
                    limit: RETRIEVAL_LIMIT,
                    filter: {
                        documentId: new mongoose.Types.ObjectId(documentId),
                        ownerId: new mongoose.Types.ObjectId(userId),
                    },
                },
            },
            { $project: { _id: 0, page: 1, text: 1, score: { $meta: "vectorSearchScore" } } },
        ]));

        if (chunks.length === 0) {
            return fail("This document is still being prepared for search. Wait a few seconds and try again.", 503);
        }

        const questions = await generateQuestions({ topic: topic.trim(), count, type, chunks });
        return NextResponse.json({ success: true, questions });
    } catch (error) {
        return handleError(error);
    }
}
