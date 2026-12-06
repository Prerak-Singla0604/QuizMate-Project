import Quiz from "@/app/models/quiz";
import { requireTeacher } from "@/lib/auth";

// A new quiz can only start as a draft or be published straight away; starting it is a separate step.
const CREATE_STATUSES = ["Draft", "Published"];

export async function POST(request) {
    try {
        const { userId, error } = await requireTeacher();
        if (error) return error;

        const {
            quizTitle,
            description,
            duration,
            batch,
            courseCode,
            rollRange,
            uniqueRolls,
            startTime,
            endTime,
            status
        } = await request.json();
        if (!quizTitle || !description || !duration || !batch || !courseCode) {
            return Response.json({ message: "Missing required fields" }, { status: 400 });
        }
        if (!(Number(duration) > 0)) {
            return Response.json({ message: "Duration must be greater than 0" }, { status: 400 });
        }

        const quiz = await Quiz.create({
            quizTitle,
            description,
            duration,
            batch,
            courseCode,
            rollRange,
            uniqueRolls,
            status: CREATE_STATUSES.includes(status) ? status : "Draft",
            startTime: startTime ? new Date(startTime) : null,
            endTime: endTime ? new Date(endTime) : null,
            createdBy: userId,
        });

        return Response.json({ quizId: quiz._id }, { status: 201 });
    } catch (err) {
        console.error(err);
        return Response.json({ message: "Failed to create quiz" }, { status: 500 });
    }
}
