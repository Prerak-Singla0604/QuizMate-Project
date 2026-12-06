import Quiz from "@/app/models/quiz";
import StudentResponse from "@/app/models/studentResponse";
import User from "@/app/models/user";
import { requireStudent } from "@/lib/auth";
import { isEligible } from "@/lib/quizAccess";
import { NextResponse } from "next/server";

// GET: the signed-in student's quiz history (attempted + missed). Any ?email= parameter is ignored.
export async function GET() {
    try {
        const { userId, error } = await requireStudent();
        if (error) return error;

        const user = await User.findById(userId).select("rollNumber").lean();
        if (!user) {
            return NextResponse.json({ message: "User not found." }, { status: 404 });
        }

        const [history, completedQuizzes] = await Promise.all([
            StudentResponse.find({ studentId: userId })
                .select("quizId rollNumber totalAutoScore totalFinalScore submittedAt")
                .populate({ path: "quizId", model: "Quiz", select: "quizTitle" })
                .lean(),
            Quiz.find({ status: "Completed" }).select("quizTitle rollRange uniqueRolls createdAt").lean(),
        ]);

        const attemptedQuizIds = new Set(history.map((entry) => entry.quizId?._id?.toString()));

        const attemptedQuizzes = history.map((entry) => ({
            _id: entry._id,
            id: user._id,
            quizId: entry.quizId?._id || null,
            quizTitle: entry.quizId?.quizTitle || "Unknown Quiz",
            rollNumber: entry.rollNumber,
            totalAutoScore: entry.totalAutoScore || 0,
            totalFinalScore: entry.totalFinalScore || 0,
            submittedAt: entry.submittedAt,
            status: "Attempted"
        }));

        // Missed: completed quizzes this student was eligible for but did not attempt.
        const missedQuizzes = completedQuizzes
            .filter((quiz) => isEligible(quiz, user.rollNumber) && !attemptedQuizIds.has(quiz._id.toString()))
            .map((quiz) => ({
                _id: null,
                id: user._id,
                quizId: quiz._id,
                quizTitle: quiz.quizTitle,
                rollNumber: user.rollNumber,
                totalAutoScore: 0,
                totalFinalScore: 0,
                submittedAt: null,
                status: "Missed",
                createdTime: quiz.createdAt
            }));

        const fullHistory = [...attemptedQuizzes, ...missedQuizzes];
        fullHistory.sort((a, b) => new Date(b.submittedAt || 0) - new Date(a.submittedAt || 0));

        return NextResponse.json(fullHistory);
    } catch (error) {
        console.error("❌ Failed to fetch quiz history:", error);
        return NextResponse.json({ message: "Failed to fetch history." }, { status: 500 });
    }
}
