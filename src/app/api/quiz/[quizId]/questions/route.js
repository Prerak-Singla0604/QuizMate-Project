import Quiz from '@/app/models/quiz';
import QuizAttempt from '@/app/models/quizAttempt';
import StudentResponse from '@/app/models/studentResponse';
import User from '@/app/models/user';
import '@/app/models/question';
import { fail, findOwnQuiz, requireUser } from '@/lib/auth';
import { attemptDeadline, isEligible, secondsLeft } from '@/lib/quizAccess';
import mongoose from 'mongoose';
import { NextResponse } from 'next/server';

const quizSummary = (quiz) => ({
    _id: quiz._id,
    quizTitle: quiz.quizTitle,
    description: quiz.description,
    duration: quiz.duration,
    shuffleQuestions: quiz.shuffleQuestions,
    showSingleQuestion: quiz.showSingleQuestion,
    startTime: quiz.startTime,
    endTime: quiz.endTime,
});

// Starts the student's attempt the first time they open the quiz, and returns it.
async function startAttempt(quizId, studentId) {
    try {
        return await QuizAttempt.findOneAndUpdate(
            { quizId, studentId },
            { $setOnInsert: { startedAt: new Date() } },
            { upsert: true, new: true }
        ).lean();
    } catch (error) {
        // Two tabs opened at once: the other request created the attempt first.
        if (error?.code === 11000) return QuizAttempt.findOne({ quizId, studentId }).lean();
        throw error;
    }
}

export async function GET(req, context) {
    try {
        const { userId, role, error } = await requireUser();
        if (error) return error;

        const { quizId } = await context.params;
        if (!mongoose.isValidObjectId(quizId)) return fail('Quiz ID is required.', 400);

        // Teachers see their own quizzes in full, including correct answers, to edit them.
        if (role === 'teacher') {
            const { quiz, error: notOwned } = await findOwnQuiz(quizId, userId);
            if (notOwned) return notOwned;
            await quiz.populate({ path: 'questions', model: 'Question' });
            return NextResponse.json({ success: true, questions: quiz.questions, quiz: quizSummary(quiz) });
        }

        // Students: only an ongoing quiz they are eligible for, once, within their time limit.
        const [quiz, student] = await Promise.all([
            Quiz.findById(quizId)
                .populate({ path: 'questions', model: 'Question', select: '-correctAnswers' })
                .lean(),
            User.findById(userId).select('rollNumber').lean(),
        ]);
        if (!quiz || !isEligible(quiz, student?.rollNumber)) return fail('Quiz not found.', 404);
        if (quiz.status !== 'Ongoing') return fail('This quiz is not open right now.', 403);
        if (await StudentResponse.exists({ quizId, studentId: userId })) {
            return fail('You have already submitted this quiz.', 409);
        }

        const attempt = await startAttempt(quiz._id, userId);
        const deadline = attemptDeadline(attempt.startedAt, quiz.duration);
        const remaining = secondsLeft(deadline);
        if (remaining <= 0) return fail('Your time for this quiz is over.', 403);

        return NextResponse.json({
            success: true,
            questions: quiz.questions,
            quiz: { ...quizSummary(quiz), deadline, secondsLeft: remaining },
        });
    } catch (error) {
        console.error('❌ Failed to fetch quiz questions:', error);
        return NextResponse.json({ success: false, message: 'Failed to fetch questions.' }, { status: 500 });
    }
}
