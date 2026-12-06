import User from '@/app/models/user';
import { connectToDatabase } from '@/lib/mongodb';
import bcrypt from 'bcryptjs';

const ROLES = ['teacher', 'student'];

export async function POST(request) {
    const body = await request.json();
    const name = String(body.name || '').trim();
    const email = String(body.email || '').trim().toLowerCase();
    const password = String(body.password || '');
    const role = body.role;

    if (!name || !email || !password) {
        return Response.json({ message: 'Name, email and password are required.' }, { status: 400 });
    }
    if (password.length < 6) {
        return Response.json({ message: 'Password must be at least 6 characters.' }, { status: 400 });
    }
    if (!ROLES.includes(role)) {
        return Response.json({ message: 'Choose teacher or student.' }, { status: 400 });
    }

    const isStudent = role === 'student';
    const rollNumber = isStudent ? String(body.rollNumber || '').trim() : '';
    if (isStudent && !rollNumber) {
        return Response.json({ message: 'Students need a roll number.' }, { status: 400 });
    }
    const courseCodes = Array.isArray(body.courseCodes) ? body.courseCodes : String(body.courseCodes || '').split(',');

    await connectToDatabase();

    if (await User.exists({ email })) {
        return Response.json({ message: 'User already exists' }, { status: 400 });
    }
    if (isStudent && (await User.exists({ rollNumber }))) {
        return Response.json({ message: 'That roll number is already registered.' }, { status: 400 });
    }

    const user = await User.create({
        name,
        email,
        password: await bcrypt.hash(password, 10),
        role,
        // Teachers have no roll number at all, so the partial unique index ignores them.
        rollNumber: isStudent ? rollNumber : undefined,
        batch: isStudent ? body.batch || null : null,
        courseCodes: isStudent ? courseCodes.map((c) => String(c).trim()).filter(Boolean) : [],
    });

    return Response.json({
        message: 'User registered successfully',
        user: { id: user._id.toString(), name: user.name, email: user.email, role: user.role },
    }, { status: 201 });
}
