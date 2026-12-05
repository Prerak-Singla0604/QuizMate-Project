import mongoose from "mongoose";

const studyDocumentSchema = new mongoose.Schema(
    {
        ownerId: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true },
        quizId: { type: mongoose.Schema.Types.ObjectId, ref: "Quiz", required: true, index: true },
        filename: { type: String, required: true },
        pageCount: { type: Number, required: true },
        chunkCount: { type: Number, required: true },
    },
    { timestamps: true }
);

export default mongoose.models.StudyDocument || mongoose.model("StudyDocument", studyDocumentSchema);
