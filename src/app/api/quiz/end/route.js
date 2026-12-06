import Quiz from "@/app/models/quiz";
import { requireTeacher } from "@/lib/auth";
import { NextResponse } from "next/server";
import mongoose from "mongoose";

// Ending a quiz closes it immediately: students still answering can no longer submit.
export async function PUT(req) {
    try {
        const { userId, error } = await requireTeacher();
        if (error) return error;

        const { quizId } = await req.json();
        if (!mongoose.isValidObjectId(quizId)) {
            return NextResponse.json({ message: "Quiz ID is required" }, { status: 400 });
        }

        const quiz = await Quiz.findOneAndUpdate(
            { _id: quizId, createdBy: userId, status: "Ongoing" },
            { status: "Completed", endTime: new Date() },
            { new: true }
        );
        if (!quiz) {
            const exists = await Quiz.exists({ _id: quizId, createdBy: userId });
            return exists
                ? NextResponse.json({ message: "Only ongoing quizzes can be ended." }, { status: 400 })
                : NextResponse.json({ message: "Quiz not found" }, { status: 404 });
        }

        return NextResponse.json({ message: "Quiz ended successfully!", quiz });
    } catch (error) {
        console.error("Failed to end quiz:", error);
        return NextResponse.json({ message: "Failed to end quiz" }, { status: 500 });
    }
}
