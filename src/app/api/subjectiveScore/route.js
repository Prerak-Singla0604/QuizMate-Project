import { NextResponse } from "next/server";
import { requireTeacher } from "@/lib/auth";
import { scoreSubjective } from "@/lib/scoring";

// Lets a teacher try the AI marker on one answer. Quiz submissions call scoreSubjective directly.
export async function POST(req) {
    try {
        const { error: denied } = await requireTeacher();
        if (denied) return denied;

        const { question, correctAnswer, studentAnswer, totalMarks } = await req.json();

        if (!question || !correctAnswer || !studentAnswer || !totalMarks) {
            return NextResponse.json({ error: "All fields are required." }, { status: 400 });
        }

        const score = await scoreSubjective({ question, correctAnswer, studentAnswer, totalMarks });
        if (score === null) {
            return NextResponse.json({ error: "Invalid score received from Gemini API." }, { status: 500 });
        }

        return NextResponse.json({ score });
    } catch (error) {
        console.error("Error evaluating subjective score:", error);
        return NextResponse.json({ error: "Failed to evaluate the answer." }, { status: 500 });
    }
}
