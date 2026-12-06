import mongoose from 'mongoose';

const MONGODB_URI = process.env.MONGODB_URI;

if (!MONGODB_URI) {
    throw new Error('Please define the MONGODB_URI environment variable inside .env.local');
}

// Kept on `global` so hot reloads in development and warm serverless invocations reuse one connection pool.
const cached = global.mongoose || (global.mongoose = { conn: null, promise: null });

export async function connectToDatabase() {
    if (cached.conn) {
        return cached.conn;
    }

    if (!cached.promise) {
        cached.promise = mongoose.connect(MONGODB_URI).then((connection) => {
            console.log('Connected to MongoDB');
            return connection;
        });
    }

    try {
        cached.conn = await cached.promise;
    } catch (err) {
        // Let the next request try again instead of reusing a failed attempt forever.
        cached.promise = null;
        console.error('MongoDB connection error:', err);
        throw err;
    }
    return cached.conn;
}
