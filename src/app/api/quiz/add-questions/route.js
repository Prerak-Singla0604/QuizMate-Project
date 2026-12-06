import Question from "@/app/models/question";
import Quiz from "@/app/models/quiz";
import { findOwnQuiz, requireTeacher } from "@/lib/auth";
import { NextResponse } from "next/server";

const MAX_IMAGES = 5;

// Identifies a question by quiz, text, type and (for MCQs) its set of options.
const questionKey = (q) =>
  JSON.stringify([q.text, q.type, q.type === "Subjective" ? [] : [...(q.options || [])].sort()]);

export async function POST(req) {
  try {
    const { userId, error } = await requireTeacher();
    if (error) return error;

    const { quizId, questions } = await req.json();

    if (!quizId || !Array.isArray(questions) || questions.length === 0) {
      return NextResponse.json(
        { success: false, message: "Quiz ID and questions are required." },
        { status: 400 }
      );
    }

    const { error: notOwned } = await findOwnQuiz(quizId, userId, { _id: 1 });
    if (notOwned) return notOwned;

    const prepared = questions.map((q) => ({
      quizId,
      text: q.text,
      type: q.type,
      options: q.type === "Subjective" ? [] : q.options || [],
      correctAnswers: q.correctAnswers || [],
      points: q.points || 1,
      images: Array.isArray(q.images) ? q.images.filter((img) => typeof img === "string") : [],
    }));

    if (prepared.some((q) => q.images.length > MAX_IMAGES)) {
      return NextResponse.json(
        { success: false, message: `Max ${MAX_IMAGES} images allowed per question` },
        { status: 400 }
      );
    }

    // One query for the quiz's existing questions instead of one per new question.
    const existing = await Question.find({ quizId }).select("text type options").lean();
    const seen = new Set(existing.map(questionKey));
    const fresh = prepared.filter((q) => {
      const key = questionKey(q);
      if (seen.has(key)) return false;
      seen.add(key);
      return true;
    });

    if (fresh.length > 0) {
      const created = await Question.insertMany(fresh);
      await Quiz.updateOne(
        { _id: quizId, createdBy: userId },
        { $push: { questions: { $each: created.map((q) => q._id) } } }
      );
    }

    return NextResponse.json(
      { success: true, message: `${fresh.length} new question(s) added successfully!` },
      { status: 200 }
    );
  } catch (error) {
    console.error("Error adding questions:", error);
    const invalid = error?.name === "ValidationError";
    return NextResponse.json(
      { success: false, message: invalid ? "Some questions are invalid." : "Server error while adding questions." },
      { status: invalid ? 400 : 500 }
    );
  }
}
