import Quiz from "@/app/models/quiz";
import { requireTeacher } from "@/lib/auth";
import mongoose from "mongoose";
import { NextResponse } from "next/server";

export async function PUT(req, context) {
    try {
        const { userId, error } = await requireTeacher();
        if (error) return error;

        const { quizId } = await context.params;
        const { shuffleQuestions, duration } = await req.json();

        if (!mongoose.isValidObjectId(quizId)) {
            return NextResponse.json({ success: false, message: "Quiz ID is required." }, { status: 400 });
        }
        if (duration !== undefined && !(Number(duration) > 0)) {
            return NextResponse.json({ success: false, message: "Duration must be greater than 0." }, { status: 400 });
        }

        const updatedQuiz = await Quiz.findOneAndUpdate(
            { _id: quizId, createdBy: userId },
            { shuffleQuestions, duration },
            { new: true }
        );
        if (!updatedQuiz) {
            return NextResponse.json({ success: false, message: "Quiz not found." }, { status: 404 });
        }

        return NextResponse.json({ success: true, message: "Quiz settings updated successfully!" }, { status: 200 });
    } catch (error) {
        console.error("Error updating quiz settings:", error);
        return NextResponse.json({ success: false, message: "Server error while updating settings." }, { status: 500 });
    }
}
