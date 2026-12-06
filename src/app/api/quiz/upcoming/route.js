import Quiz from "@/app/models/quiz";
import User from "@/app/models/user";
import { requireStudent } from "@/lib/auth";
import { isEligible } from "@/lib/quizAccess";
import { NextResponse } from "next/server";

const LISTED_FIELDS = "quizTitle description duration batch courseCode status startTime endTime";

// GET: upcoming (published) quizzes the signed-in student is eligible for.
// The roll number comes from the student's account; any ?rollNumber= parameter is ignored.
export async function GET() {
    try {
        const { userId, error } = await requireStudent();
        if (error) return error;

        const [student, quizzes] = await Promise.all([
            User.findById(userId).select("rollNumber").lean(),
            Quiz.find({ status: "Published" }).select(LISTED_FIELDS + " rollRange uniqueRolls").lean(),
        ]);

        // Other students' roll numbers are not sent back.
        const eligible = quizzes
            .filter((quiz) => isEligible(quiz, student?.rollNumber))
            .map(({ rollRange, uniqueRolls, ...quiz }) => quiz);

        return NextResponse.json(eligible, { status: 200 });
    } catch (error) {
        console.error("Failed to fetch upcoming quizzes:", error);
        return NextResponse.json({ message: "Failed to fetch upcoming quizzes" }, { status: 500 });
    }
}
