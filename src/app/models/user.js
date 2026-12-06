import mongoose from "mongoose";

const userSchema = new mongoose.Schema(
    {
        name: { type: String, required: true },
        email: { type: String, unique: true, required: true },
        password: { type: String, required: true, select: false }, // never returned unless asked for with +password
        role: { type: String, enum: ["teacher", "student"], required: true },

        // Students only. Unique through the partial index below, which ignores teachers (no roll number).
        rollNumber: { type: String },

        // ✅ Only students will have batch & courses
        batch: { type: String, default: null },
        courseCodes: { type: [String], default: [] },

        // ✅ Quizzes submitted by the user (students only)
        submittedQuizzes: {
            type: [{ type: mongoose.Schema.Types.ObjectId, ref: "Quiz" }],
            default: []
        },

        // ✅ Automatically managed timestamps
    },
    { timestamps: true } // Adds `createdAt` and `updatedAt`
);

// A sparse index still indexes null, so every teacher after the first clashed on rollNumber: null.
// A partial index only covers real roll numbers.
userSchema.index({ rollNumber: 1 }, { unique: true, partialFilterExpression: { rollNumber: { $type: "string" } } });

// ✅ Ensure model isn't recompiled if already defined
export default mongoose.models.User || mongoose.model("User", userSchema);
