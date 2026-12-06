// Creates the MongoDB indexes defined in the models. Safe to run more than once; it never drops indexes.
// Usage: npm run db:indexes
import mongoose from "mongoose";
import DocumentChunk from "../src/app/models/documentChunk.js";
import Question from "../src/app/models/question.js";
import Quiz from "../src/app/models/quiz.js";
import QuizAttempt from "../src/app/models/quizAttempt.js";
import StudentResponse from "../src/app/models/studentResponse.js";
import StudyDocument from "../src/app/models/studyDocument.js";
import User from "../src/app/models/user.js";

const MODELS = [User, Quiz, Question, StudentResponse, QuizAttempt, StudyDocument, DocumentChunk];

if (!process.env.MONGODB_URI) {
    console.error("Set MONGODB_URI first, for example: node --env-file=.env.local scripts/sync-indexes.mjs");
    process.exit(1);
}

try {
    await mongoose.connect(process.env.MONGODB_URI);

    // The unique index allows one submission per student per quiz; it cannot be built while duplicates exist.
    const duplicates = await StudentResponse.aggregate([
        { $group: { _id: { quizId: "$quizId", studentId: "$studentId" }, count: { $sum: 1 } } },
        { $match: { count: { $gt: 1 } } },
        { $count: "pairs" },
    ]);
    if (duplicates[0]?.pairs) {
        console.error(`${duplicates[0].pairs} student/quiz pairs have more than one submission. Remove the extras first.`);
        process.exitCode = 1;
    }

    for (const model of MODELS) {
        try {
            await model.createIndexes();
            const { toDrop } = await model.diffIndexes();
            const names = (await model.collection.indexes()).map((index) => index.name).join(", ");
            console.log(`${model.modelName}: ${names}${toDrop.length ? `  (not in the model, left alone: ${toDrop.join(", ")})` : ""}`);
        } catch (error) {
            console.error(`${model.modelName}: ${error.message}`);
            process.exitCode = 1;
        }
    }
} finally {
    await mongoose.disconnect();
}
