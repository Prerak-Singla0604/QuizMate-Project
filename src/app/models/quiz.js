import mongoose from 'mongoose';

const quizSchema = new mongoose.Schema({
  quizTitle: { type: String, required: true },
  description: { type: String },
  duration: { type: Number, required: true },
  batch: { type: String, required: true },
  courseCode: { type: String, required: true },
  rollRange: {
    from: { type: String },
    to: { type: String }
  },
  uniqueRolls: [{ type: String }],
  questions: [{ type: mongoose.Schema.Types.ObjectId, ref: 'Question' }],
  shuffleQuestions: { type: Boolean, default: false },
  showSingleQuestion: { type: Boolean, default: false },
  status: { type: String, enum: ['Draft', 'Published', 'Ongoing', 'Completed'], default: 'Draft' },
  createdBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
  startTime: { type: Date },
  endTime: { type: Date },
  createdAt: { type: Date, default: Date.now },
  updatedAt: { type: Date, default: Date.now }
});

// A teacher's quizzes by status, newest first (pending list, history).
quizSchema.index({ createdBy: 1, status: 1, createdAt: -1 });
// Quizzes by status for students (upcoming, ongoing, missed).
quizSchema.index({ status: 1 });

// Prevent overwriting the model
const Quiz = mongoose.models.Quiz || mongoose.model('Quiz', quizSchema);

export default Quiz;
