import Question from "@/app/models/question";
import Quiz from "@/app/models/quiz";
import { findOwnQuiz, requireTeacher } from "@/lib/auth";
import mongoose from "mongoose";
import { NextResponse } from "next/server";

export async function DELETE(req) {
  try {
    const { userId, error } = await requireTeacher();
    if (error) return error;

    const { quizId, questionId } = await req.json();
    if (!quizId || !mongoose.isValidObjectId(questionId)) {
      return NextResponse.json({ success: false, message: "Quiz ID and Question ID are required." }, { status: 400 });
    }

    const { error: notOwned } = await findOwnQuiz(quizId, userId, { _id: 1 });
    if (notOwned) return notOwned;

    // The question must belong to this quiz, so a teacher cannot delete another quiz's question.
    const deletedQuestion = await Question.findOneAndDelete({ _id: questionId, quizId });
    if (!deletedQuestion) {
      return NextResponse.json({ success: false, message: "Question not found." }, { status: 404 });
    }

    await Quiz.updateOne({ _id: quizId }, { $pull: { questions: questionId } });

    return NextResponse.json({ success: true, message: "Question deleted successfully!" });
  } catch (error) {
    console.error("Error deleting question:", error);
    return NextResponse.json({ success: false, message: "Server error while deleting question." }, { status: 500 });
  }
}
