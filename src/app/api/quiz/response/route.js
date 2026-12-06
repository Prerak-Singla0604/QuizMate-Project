import StudentResponse from "@/app/models/studentResponse";
import Quiz from "@/app/models/quiz";
import User from "@/app/models/user";
import "@/app/models/question";
import { fail, requireUser } from "@/lib/auth";
import mongoose from "mongoose";
import { NextResponse } from "next/server";

// A teacher can review any response to their own quiz; a student only their own.
// Students see the correct answers only after the quiz is completed.
export async function GET(req) {
    try {
        const { userId, role, error } = await requireUser();
        if (error) return error;

        const { searchParams } = new URL(req.url);
        const quizId = searchParams.get("quizId");
        const studentId = searchParams.get("studentId");
        if (!mongoose.isValidObjectId(quizId) || !mongoose.isValidObjectId(studentId)) {
            return NextResponse.json({ message: "Quiz ID and Student ID are required." }, { status: 400 });
        }

        const isTeacher = role === "teacher";
        if (!isTeacher && studentId !== userId) return fail("Response not found.", 404);

        const quiz = await Quiz.findOne(isTeacher ? { _id: quizId, createdBy: userId } : { _id: quizId })
            .populate({ path: "questions", model: "Question" })
            .lean();
        if (!quiz) return fail("Response not found.", 404);

        const [response, student] = await Promise.all([
            StudentResponse.findOne({ quizId, studentId }).lean(),
            User.findById(studentId).select("name").lean(),
        ]);
        if (!response) return fail("Response not found.", 404);

        const answersVisible = isTeacher || quiz.status === "Completed";

        return NextResponse.json({
            response: {
                studentName: student?.name || "Unknown",
                rollNumber: response.rollNumber,
                responses: response.responses.map((resp) => ({
                    questionId: resp.questionId.toString(),
                    givenAnswer: resp.givenAnswer,
                    autoScore: resp.autoScore,
                    finalScore: resp.finalScore,
                    feedback: resp.feedback,
                })),
                totalAutoScore: response.totalAutoScore,
                totalFinalScore: response.totalFinalScore,
                submittedAt: response.submittedAt,
            },
            quiz: {
                quizTitle: quiz.quizTitle,
                answersVisible,
                questions: quiz.questions.map((q) => ({
                    _id: q._id.toString(),
                    type: q.type,
                    text: q.text,
                    options: q.options,
                    correctAnswers: answersVisible ? q.correctAnswers : [],
                    points: q.points,
                    images: q.images || [],
                })),
            },
        });
    } catch (error) {
        console.error("Failed to fetch response details:", error);
        return NextResponse.json({ message: "Failed to fetch response details." }, { status: 500 });
    }
}
