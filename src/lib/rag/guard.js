import mongoose from "mongoose";
import { getServerSession } from "next-auth";
import { NextResponse } from "next/server";
import { authOptions } from "@/app/api/auth/[...nextauth]/route";
import Quiz from "@/app/models/quiz";
import { connectToDatabase } from "@/lib/mongodb";

export function fail(message, status) {
    return NextResponse.json({ success: false, message }, { status });
}

export async function requireTeacher() {
    const session = await getServerSession(authOptions);
    if (!session?.user?.id) return { error: fail("Please sign in.", 401) };
    if (session.user.role !== "teacher") return { error: fail("Only teachers can do this.", 403) };
    return { userId: session.user.id };
}

export async function requireOwnQuiz(quizId, userId) {
    if (!mongoose.isValidObjectId(quizId)) return fail("A valid quiz ID is required.", 400);
    await connectToDatabase();
    const owned = await Quiz.exists({ _id: quizId, createdBy: userId });
    return owned ? null : fail("Quiz not found.", 404);
}

export function handleError(error) {
    console.error("RAG request failed:", error);
    if (error?.name === "GeminiError") return fail(error.message, error.status);
    return fail("Something went wrong. Please try again.", 500);
}
