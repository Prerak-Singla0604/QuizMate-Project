import Question from "@/app/models/question";
import Quiz from "@/app/models/quiz";
import QuizAttempt from "@/app/models/quizAttempt";
import StudentResponse from "@/app/models/studentResponse";
import User from "@/app/models/user";
import { fail, requireStudent } from "@/lib/auth";
import { attemptDeadline, isEligible, scoreChoice } from "@/lib/quizAccess";
import { scoreSubjective } from "@/lib/scoring";
import mongoose from "mongoose";
import { NextResponse } from "next/server";

async function scoreAnswer(question, givenAnswer) {
    const choiceScore = scoreChoice(question, givenAnswer);
    if (choiceScore !== null) {
        return { questionId: question._id, givenAnswer, isCorrect: choiceScore > 0, autoScore: choiceScore };
    }

    const studentAnswer = (Array.isArray(givenAnswer) ? givenAnswer : [givenAnswer]).filter(Boolean).join("\n").trim();
    if (!studentAnswer) return { questionId: question._id, givenAnswer, isCorrect: null, autoScore: 0 };
    try {
        const score = await scoreSubjective({
            question: question.text,
            correctAnswer: question.correctAnswers[0] || "",
            studentAnswer,
            totalMarks: question.points,
        });
        return { questionId: question._id, givenAnswer, isCorrect: null, autoScore: score ?? 0 };
    } catch (error) {
        console.error(`❌ Failed to evaluate subjective question ${question._id}:`, error);
        return { questionId: question._id, givenAnswer, isCorrect: null, autoScore: 0 };
    }
}

export async function POST(req) {
    try {
        // The student is whoever is signed in; any studentEmail in the body is ignored.
        const { userId, error } = await requireStudent();
        if (error) return error;

        const { quizId, responses } = await req.json();
        if (!mongoose.isValidObjectId(quizId) || !responses || typeof responses !== "object") {
            return NextResponse.json({ success: false, message: "❌ Missing required fields." }, { status: 400 });
        }

        // Checked on arrival, before any slow AI scoring: no grace period.
        const receivedAt = new Date();
        const [quiz, user, attempt] = await Promise.all([
            Quiz.findById(quizId).select("status duration questions rollRange uniqueRolls").lean(),
            User.findById(userId).select("rollNumber").lean(),
            QuizAttempt.findOne({ quizId, studentId: userId }).lean(),
        ]);

        if (!quiz || !isEligible(quiz, user?.rollNumber)) return fail("❌ Quiz not found.", 404);
        if (quiz.status !== "Ongoing") return fail("⛔ This quiz is closed. Submissions are no longer accepted.", 403);
        if (!attempt) return fail("⛔ Open the quiz before submitting it.", 403);
        if (receivedAt > attemptDeadline(attempt.startedAt, quiz.duration)) {
            return fail("⛔ Your time ran out before this submission arrived.", 403);
        }
        if (await StudentResponse.exists({ quizId, studentId: userId })) {
            return fail("⛔ Quiz already submitted. You cannot submit again.", 403);
        }

        // Score only this quiz's questions, loaded in one query.
        const quizQuestionIds = new Set(quiz.questions.map(String));
        const answeredIds = Object.keys(responses).filter((id) => quizQuestionIds.has(id));
        const questions = await Question.find({ _id: { $in: answeredIds } }).lean();

        const scored = await Promise.all(questions.map((q) => scoreAnswer(q, responses[q._id.toString()])));
        const totalAutoScore = scored.reduce((sum, r) => sum + r.autoScore, 0);

        try {
            await StudentResponse.create({
                quizId,
                studentId: userId,
                rollNumber: user.rollNumber,
                responses: scored.map((r) => ({ ...r, finalScore: r.autoScore })),
                totalAutoScore,
                totalFinalScore: totalAutoScore,
            });
        } catch (saveError) {
            // The unique index on (quizId, studentId) stops a double submission from two tabs.
            if (saveError?.code === 11000) return fail("⛔ Quiz already submitted. You cannot submit again.", 403);
            throw saveError;
        }

        await User.updateOne({ _id: userId }, { $addToSet: { submittedQuizzes: quiz._id } });

        return NextResponse.json({
            success: true,
            message: "✅ Quiz submitted and evaluated successfully!",
            totalAutoScore,
            responses: scored,
        });
    } catch (err) {
        console.error("❌ Error submitting quiz:", err);
        return NextResponse.json({ success: false, message: "⚠️ Internal server error." }, { status: 500 });
    }
}
