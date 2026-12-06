import User from "@/app/models/user";
import { requireUser } from "@/lib/auth";
import { NextResponse } from "next/server";

// Returns the signed-in user's own roll number. Any ?email= parameter is ignored.
export async function GET() {
    try {
        const { userId, error } = await requireUser();
        if (error) return error;

        const user = await User.findById(userId).select("rollNumber").lean();
        if (!user) {
            return NextResponse.json({ message: "User not found." }, { status: 404 });
        }
        return NextResponse.json({ rollNumber: user.rollNumber }, { status: 200 });
    } catch (error) {
        console.error("Failed to fetch user roll number:", error);
        return NextResponse.json({ message: "Failed to fetch roll number" }, { status: 500 });
    }
}
