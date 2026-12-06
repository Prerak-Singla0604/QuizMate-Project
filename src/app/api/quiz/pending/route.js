import DocumentChunk from '@/app/models/documentChunk';
import Question from '@/app/models/question';
import Quiz from '@/app/models/quiz';
import QuizAttempt from '@/app/models/quizAttempt';
import StudyDocument from '@/app/models/studyDocument';
import User from '@/app/models/user';
import { requireTeacher } from '@/lib/auth';
import mongoose from 'mongoose';
import { NextResponse } from 'next/server';

// GET: the signed-in teacher's quizzes that are not completed yet
export async function GET() {
    try {
        const { userId, error } = await requireTeacher();
        if (error) return error;

        const [pendingQuizzes, user] = await Promise.all([
            Quiz.find({ status: { $in: ['Draft', 'Published', 'Ongoing'] }, createdBy: userId }).lean(),
            User.findById(userId).select('name').lean(),
        ]);

        return NextResponse.json(pendingQuizzes.map((quiz) => ({ ...quiz, createdByName: user?.name || 'Unknown' })));
    } catch (error) {
        console.error('Error fetching pending quizzes:', error);
        return NextResponse.json({ message: 'Failed to fetch pending quizzes' }, { status: 500 });
    }
}

// PUT: edit the details of one of the teacher's own quizzes
export async function PUT(req) {
    try {
        const { userId, error } = await requireTeacher();
        if (error) return error;

        const { quizId, quizTitle, description, courseCode, batch } = await req.json();
        if (!mongoose.isValidObjectId(quizId)) {
            return NextResponse.json({ message: 'Quiz ID is required' }, { status: 400 });
        }

        const updatedQuiz = await Quiz.findOneAndUpdate(
            { _id: quizId, createdBy: userId },
            { quizTitle, description, courseCode, batch, updatedAt: new Date() },
            { new: true, runValidators: true }
        );
        if (!updatedQuiz) {
            return NextResponse.json({ message: 'Quiz not found' }, { status: 404 });
        }

        return NextResponse.json(updatedQuiz);
    } catch (error) {
        console.error('Error updating quiz:', error);
        return NextResponse.json({ message: 'Failed to update quiz' }, { status: 500 });
    }
}

// DELETE: delete one of the teacher's own quizzes with its questions, study documents and attempts
export async function DELETE(req) {
    try {
        const { userId, error } = await requireTeacher();
        if (error) return error;

        const { quizId } = await req.json();
        if (!mongoose.isValidObjectId(quizId)) {
            return NextResponse.json({ message: 'Quiz ID is required' }, { status: 400 });
        }

        const deletedQuiz = await Quiz.findOneAndDelete({ _id: quizId, createdBy: userId });
        if (!deletedQuiz) {
            return NextResponse.json({ message: 'Quiz not found' }, { status: 404 });
        }

        const documentIds = await StudyDocument.find({ quizId }).distinct('_id');
        const [deletedQuestions] = await Promise.all([
            Question.deleteMany({ quizId }),
            DocumentChunk.deleteMany({ documentId: { $in: documentIds } }),
            StudyDocument.deleteMany({ quizId }),
            QuizAttempt.deleteMany({ quizId }),
        ]);

        return NextResponse.json({
            message: `Quiz deleted successfully. ${deletedQuestions.deletedCount || 0} associated questions removed.`,
        });
    } catch (error) {
        console.error('Error deleting quiz and questions:', error);
        return NextResponse.json({ message: 'Failed to delete quiz and questions' }, { status: 500 });
    }
}
