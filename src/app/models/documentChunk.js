import mongoose from "mongoose";

const documentChunkSchema = new mongoose.Schema({
    documentId: { type: mongoose.Schema.Types.ObjectId, ref: "StudyDocument", required: true, index: true },
    ownerId: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true },
    index: { type: Number, required: true },
    page: { type: Number, required: true },
    text: { type: String, required: true },
    embedding: { type: [Number], required: true },
});

export default mongoose.models.DocumentChunk || mongoose.model("DocumentChunk", documentChunkSchema);
