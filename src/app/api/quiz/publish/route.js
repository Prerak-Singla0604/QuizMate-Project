import Quiz from "@/app/models/quiz";
import { requireTeacher } from "@/lib/auth";
import { NextResponse } from "next/server";
import mongoose from "mongoose";

export async function PUT(req) {
    try {
        const { userId, error } = await requireTeacher();
        if (error) return error;

        const { quizId } = await req.json();
        if (!mongoose.isValidObjectId(quizId)) {
            return NextResponse.json({ message: "Quiz ID is required." }, { status: 400 });
        }

        const quiz = await Quiz.findOneAndUpdate(
            { _id: quizId, createdBy: userId, status: "Draft" },
            { status: "Published", updatedAt: new Date() }
        );
        if (!quiz) {
            const exists = await Quiz.exists({ _id: quizId, createdBy: userId });
            return exists
                ? NextResponse.json({ message: "Only draft quizzes can be published." }, { status: 400 })
                : NextResponse.json({ message: "Quiz not found." }, { status: 404 });
        }

        return NextResponse.json({ message: "Quiz published successfully!" });
    } catch (error) {
        console.error("Failed to publish quiz:", error);
        return NextResponse.json({ message: "Failed to publish quiz." }, { status: 500 });
    }
}
