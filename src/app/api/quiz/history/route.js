import Question from "@/app/models/question";
import Quiz from "@/app/models/quiz";
import StudentResponse from "@/app/models/studentResponse";
import { requireTeacher } from "@/lib/auth";
import { NextResponse } from "next/server";

const byQuizId = (rows) => new Map(rows.map((row) => [row._id.toString(), row]));

// GET: the signed-in teacher's completed quizzes with attempt counts and average scores.
// Any ?email= parameter is ignored.
export async function GET() {
    try {
        const { userId, error } = await requireTeacher();
        if (error) return error;

        const completedQuizzes = await Quiz.find({ createdBy: userId, status: "Completed" })
            .select("quizTitle courseCode rollRange createdAt batch")
            .sort({ createdAt: -1 })
            .lean();
        const quizIds = completedQuizzes.map((quiz) => quiz._id);

        // Two grouped queries for all quizzes, instead of two queries per quiz.
        const [scoreRows, pointRows] = await Promise.all([
            StudentResponse.aggregate([
                { $match: { quizId: { $in: quizIds } } },
                {
                    $group: {
                        _id: "$quizId",
                        studentCount: { $sum: 1 },
                        totalScore: { $sum: "$totalFinalScore" },
                        totalAutoScore: { $sum: "$totalAutoScore" },
                    },
                },
            ]),
            Question.aggregate([
                { $match: { quizId: { $in: quizIds } } },
                { $group: { _id: "$quizId", maxScore: { $sum: "$points" } } },
            ]),
        ]);
        const scores = byQuizId(scoreRows);
        const points = byQuizId(pointRows);

        const quizHistory = completedQuizzes.map((quiz) => {
            const id = quiz._id.toString();
            const { studentCount = 0, totalScore = 0, totalAutoScore = 0 } = scores.get(id) || {};
            const maxScore = points.get(id)?.maxScore || 0;
            const possible = studentCount * maxScore;

            return {
                _id: quiz._id,
                quizTitle: quiz.quizTitle,
                courseCode: quiz.courseCode,
                rollRange: quiz.rollRange,
                studentCount,
                avgFinalScore: possible > 0 ? (totalScore / possible).toFixed(2) : 0,
                avgAutoFinalScore: possible > 0 ? (totalAutoScore / possible).toFixed(2) : 0,
                totalScore,
                totalAutoScore,
                maxScore,
                createdAt: quiz.createdAt,
                status: "Completed",
                batch: quiz.batch,
            };
        });

        return NextResponse.json(quizHistory);
    } catch (error) {
        console.error("❌ Failed to fetch teacher quiz history:", error);
        return NextResponse.json({ message: "Failed to fetch history." }, { status: 500 });
    }
}
