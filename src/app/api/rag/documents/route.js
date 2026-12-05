import mongoose from "mongoose";
import { NextResponse } from "next/server";
import DocumentChunk from "@/app/models/documentChunk";
import StudyDocument from "@/app/models/studyDocument";
import { embedTexts } from "@/lib/gemini";
import { chunkPages } from "@/lib/rag/chunk";
import { connectToDatabase } from "@/lib/mongodb";
import { MAX_CHUNKS, MAX_PDF_BYTES } from "@/lib/rag/config";
import { extractPdfPages } from "@/lib/rag/extract";
import { fail, handleError, requireOwnQuiz, requireTeacher } from "@/lib/rag/guard";

export const maxDuration = 60;

export async function GET(req) {
    try {
        const { userId, error } = await requireTeacher();
        if (error) return error;

        const quizId = new URL(req.url).searchParams.get("quizId");
        const denied = await requireOwnQuiz(quizId, userId);
        if (denied) return denied;

        const documents = await StudyDocument.find({ quizId, ownerId: userId }).sort({ createdAt: -1 }).lean();
        return NextResponse.json({ success: true, documents });
    } catch (error) {
        return handleError(error);
    }
}

export async function POST(req) {
    try {
        const { userId, error } = await requireTeacher();
        if (error) return error;

        const form = await req.formData();
        const file = form.get("file");
        const quizId = form.get("quizId");

        if (!file || typeof file === "string") return fail("Choose a PDF file.", 400);
        if (file.size > MAX_PDF_BYTES) return fail("The PDF must be 4 MB or smaller.", 413);

        const denied = await requireOwnQuiz(quizId, userId);
        if (denied) return denied;

        const buffer = Buffer.from(await file.arrayBuffer());
        if (buffer.subarray(0, 5).toString() !== "%PDF-") return fail("Only PDF files are supported.", 415);

        const pages = await extractPdfPages(buffer);
        const chunks = chunkPages(pages);
        if (chunks.length > MAX_CHUNKS) return fail("The document is too long. Split it into smaller files.", 413);

        const filename = String(file.name || "document.pdf").slice(0, 200);
        const embeddings = await embedTexts(chunks.map((chunk) => `title: ${filename} | text: ${chunk.text}`));

        const documentId = new mongoose.Types.ObjectId();
        await DocumentChunk.insertMany(
            chunks.map((chunk, i) => ({ ...chunk, documentId, ownerId: userId, embedding: embeddings[i] }))
        );

        try {
            const document = await StudyDocument.create({
                _id: documentId,
                ownerId: userId,
                quizId,
                filename,
                pageCount: pages.length,
                chunkCount: chunks.length,
            });
            return NextResponse.json({ success: true, document }, { status: 201 });
        } catch (saveError) {
            await DocumentChunk.deleteMany({ documentId });
            throw saveError;
        }
    } catch (error) {
        return handleError(error);
    }
}

export async function DELETE(req) {
    try {
        const { userId, error } = await requireTeacher();
        if (error) return error;

        const { documentId } = await req.json();
        if (!mongoose.isValidObjectId(documentId)) return fail("A valid document ID is required.", 400);

        await connectToDatabase();
        const document = await StudyDocument.findOne({ _id: documentId, ownerId: userId });
        if (!document) return fail("Document not found.", 404);

        await DocumentChunk.deleteMany({ documentId });
        await document.deleteOne();
        return NextResponse.json({ success: true });
    } catch (error) {
        return handleError(error);
    }
}
