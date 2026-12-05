import { generateText } from "@/lib/gemini";
import { handleError, requireTeacher } from "@/lib/rag/guard";
import { NextResponse } from "next/server";

const MAX_COUNT = 20;

export async function POST(req) {
    try {
        const { error: denied } = await requireTeacher();
        if (denied) return denied;

        const { prompt, type = "single", count = 5 } = await req.json();

        if (!prompt) {
            return NextResponse.json({ error: "Prompt is required" }, { status: 400 });
        }
        if (!Number.isInteger(count) || count < 1 || count > MAX_COUNT) {
            return NextResponse.json({ error: `Ask for 1 to ${MAX_COUNT} questions.` }, { status: 400 });
        }

        let instruction = "";

        if (type === "single") {
            instruction = `Generate exactly ${count} single correct multiple-choice questions.`;
        } else if (type === "multiple") {
            instruction = `Generate exactly ${count} multiple correct multiple-choice questions (each question must have more than one correct answer).`;
        } else if (type === "mixed") {
            instruction = `Generate exactly ${count} questions with a mix of single and multiple correct multiple-choice questions.`;
        } else {
            instruction = "Generate exactly 3 single correct multiple-choice questions.";
        }

        const structuredPrompt = `
        ${instruction}
        Topic: "${prompt}".

        Each question must follow this JSON format inside triple backticks:
        \`\`\`json
        {
            "questions": [
                {
                    "question": "Generated question 1",
                    "options": ["Option A", "Option B", "Option C", "Option D"],
                    "correctAnswers": ["Correct Option"]
                },
                {
                    "question": "Generated question 2",
                    "options": ["Option A", "Option B", "Option C", "Option D"],
                    "correctAnswers": ["Correct Option"]
                },
                {
                    "question": "Generated question 3",
                    "options": ["Option A", "Option B", "Option C", "Option D"],
                    "correctAnswers": ["Correct Option"]
                }
            ]
        }
        \`\`\`

        Ensure that:
        - All correct answers exist inside the options array.
        - Do not include explanations.
        - Return only valid JSON inside triple backticks.
        `;

        let generatedText = await generateText([{ text: structuredPrompt }], {
            generationConfig: { responseMimeType: "application/json" }
        });

        // **Fix: Remove the enclosing triple backticks and "json" label**
        generatedText = generatedText.replace(/^```json|```$/g, "").trim();

        // Parse the extracted JSON
        let structuredQuestions;
        try {
            structuredQuestions = JSON.parse(generatedText);
        } catch (parseError) {
            console.error("❌ AI response parsing error:", parseError);
            console.error("❌ AI raw output:", generatedText);
            return NextResponse.json({ error: "AI response format error" }, { status: 500 });
        }

        // Validate the response
        if (!structuredQuestions.questions || !Array.isArray(structuredQuestions.questions) || structuredQuestions.questions.length === 0) {
            console.error("❌ Invalid AI-generated structure:", structuredQuestions);
            return NextResponse.json({ error: "Generated questions are not in the expected format" }, { status: 500 });
        }

        // Format the response properly for frontend
        const parsedQuestions = structuredQuestions.questions.map((q, index) => ({
            id: index + 1,
            text: q.question,
            options: q.options.map((opt, idx) => ({ id: idx + 1, text: opt })),
            correctAnswers: q.correctAnswers,
            type: q.correctAnswers.length > 1 ? "Multiple Correct MCQ" : "Single Correct MCQ",
        }));

        return NextResponse.json({ success: true, data: parsedQuestions });
    } catch (error) {
        return handleError(error);
    }
}
