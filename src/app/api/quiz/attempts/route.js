import StudentResponse from "@/app/models/studentResponse";
import "@/app/models/user";
import { findOwnQuiz, requireTeacher } from "@/lib/auth";
import { NextResponse } from "next/server";

// GET: students who attempted one of the signed-in teacher's quizzes
export async function GET(req) {
    try {
        const { userId, error } = await requireTeacher();
        if (error) return error;

        const quizId = new URL(req.url).searchParams.get("quizId");
        const { error: notOwned } = await findOwnQuiz(quizId, userId, { _id: 1 });
        if (notOwned) return notOwned;

        // One query with populate instead of one User lookup per response.
        const responses = await StudentResponse.find({ quizId })
            .select("studentId totalFinalScore totalAutoScore submittedAt")
            .populate({ path: "studentId", model: "User", select: "name rollNumber email" })
            .lean();

        return NextResponse.json(responses.map((response) => ({
            name: response.studentId?.name || "Unknown",
            rollNumber: response.studentId?.rollNumber || "N/A",
            email: response.studentId?.email || "N/A",
            totalScore: response.totalFinalScore,
            totalAutoScore: response.totalAutoScore,
            attemptTime: response.submittedAt,
            studentId: response.studentId?._id,
        })));
    } catch (error) {
        console.error("❌ Failed to fetch student attempts:", error);
        return NextResponse.json({ message: "Failed to fetch student attempts." }, { status: 500 });
    }
}
