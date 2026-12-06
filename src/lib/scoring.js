import { generateText } from "@/lib/gemini";

// Asks the AI to mark a subjective answer. Returns a number between 0 and totalMarks, or null if the reply is unusable.
export async function scoreSubjective({ question, correctAnswer, studentAnswer, totalMarks }) {
    const prompt = `
        Evaluate the student's answer based on the given question and correct answer.
        Assign marks out of ${totalMarks} considering clarity, correctness, and depth.
        If the student's answer is better than the correct answer, award full marks.
        Only return a numeric score (like 7.5) without additional text and if student has covered all concepts proided in the answer of teacher then student should be awarded full marks.

        Question: ${question}
        Correct Answer: ${correctAnswer}
        Student's Answer: ${studentAnswer}
        `;

    const score = parseFloat(await generateText([{ text: prompt }]));
    return Number.isNaN(score) || score < 0 || score > totalMarks ? null : score;
}
