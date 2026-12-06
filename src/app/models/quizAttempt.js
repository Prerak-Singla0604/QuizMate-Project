import mongoose from "mongoose";

// Records when a student first opened a quiz, so the server can enforce their time limit.
const quizAttemptSchema = new mongoose.Schema({
    quizId: { type: mongoose.Schema.Types.ObjectId, ref: "Quiz", required: true },
    studentId: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true },
    startedAt: { type: Date, required: true },
});

quizAttemptSchema.index({ quizId: 1, studentId: 1 }, { unique: true });

export default mongoose.models.QuizAttempt || mongoose.model("QuizAttempt", quizAttemptSchema);
