import User from "@/app/models/user";
import { requireUser } from "@/lib/auth";
import { NextResponse } from "next/server";

// Returns the signed-in user's own submitted quiz IDs. Any ?email= parameter is ignored.
export async function GET() {
    try {
        const { userId, error } = await requireUser();
        if (error) return error;

        const user = await User.findById(userId).select("submittedQuizzes").lean();
        return NextResponse.json({ success: true, submittedQuizzes: user?.submittedQuizzes || [] });
    } catch (err) {
        console.error("Failed to fetch submitted quizzes:", err);
        return NextResponse.json({ success: false, message: "Failed to fetch submitted quizzes." }, { status: 500 });
    }
}
