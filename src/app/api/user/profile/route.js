import User from "@/app/models/user";
import { requireUser } from "@/lib/auth";
import { NextResponse } from "next/server";

const PUBLIC_FIELDS = "name email role rollNumber batch courseCodes createdAt";

// Returns the signed-in user's own profile. Any ?email= parameter is ignored.
export async function GET() {
    try {
        const { userId, error } = await requireUser();
        if (error) return error;

        const user = await User.findById(userId).select(PUBLIC_FIELDS).lean();
        if (!user) {
            return NextResponse.json({ success: false, message: "User not found." }, { status: 404 });
        }
        return NextResponse.json({ success: true, user });
    } catch (error) {
        console.error("Error fetching user profile:", error);
        return NextResponse.json({ success: false, message: "Failed to fetch user profile." }, { status: 500 });
    }
}
