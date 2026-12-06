import mongoose from "mongoose";
import { getServerSession } from "next-auth";
import { NextResponse } from "next/server";
import { authOptions } from "@/app/api/auth/[...nextauth]/route";
import Quiz from "@/app/models/quiz";
import { connectToDatabase } from "@/lib/mongodb";

export function fail(message, status) {
    return NextResponse.json({ success: false, message }, { status });
}

// Returns { userId, role } for the signed-in user, or { error } with a response to send.
export async function requireUser(role) {
    const session = await getServerSession(authOptions);
    const user = session?.user;
    if (!user?.id) return { error: fail("Please sign in.", 401) };
    if (role && user.role !== role) {
        return { error: fail(role === "teacher" ? "Only teachers can do this." : "Only students can do this.", 403) };
    }
    await connectToDatabase();
    return { userId: user.id, role: user.role };
}

export const requireTeacher = () => requireUser("teacher");
export const requireStudent = () => requireUser("student");

// Loads a quiz only if it belongs to the given teacher. Returns { quiz } or { error }.
export async function findOwnQuiz(quizId, userId, projection) {
    if (!mongoose.isValidObjectId(quizId)) return { error: fail("A valid quiz ID is required.", 400) };
    const quiz = await Quiz.findOne({ _id: quizId, createdBy: userId }, projection);
    return quiz ? { quiz } : { error: fail("Quiz not found.", 404) };
}
