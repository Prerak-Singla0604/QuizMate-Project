import { fail, findOwnQuiz } from "@/lib/auth";

export { fail, requireTeacher } from "@/lib/auth";

export async function requireOwnQuiz(quizId, userId) {
    const { error } = await findOwnQuiz(quizId, userId, { _id: 1 });
    return error || null;
}

export function handleError(error) {
    console.error("RAG request failed:", error);
    if (error?.name === "GeminiError") return fail(error.message, error.status);
    return fail("Something went wrong. Please try again.", 500);
}
