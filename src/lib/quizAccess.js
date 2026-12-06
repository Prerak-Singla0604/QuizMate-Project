// Pure rules for who may take a quiz and until when. Kept free of database code so they are unit tested.

const asNumber = (value) => (/^\d+$/.test(String(value).trim()) ? Number(value) : NaN);

// A student may take a quiz if their roll number is listed, or falls inside the quiz's roll range.
// Ranges compare numerically when all three values are numbers ("5" is inside "1".."10"), otherwise as text.
export function isEligible(quiz, rollNumber) {
    if (rollNumber === null || rollNumber === undefined || String(rollNumber).trim() === "") return false;
    const roll = String(rollNumber).trim();

    if ((quiz.uniqueRolls || []).some((r) => String(r).trim() === roll)) return true;

    const from = quiz.rollRange?.from?.trim();
    const to = quiz.rollRange?.to?.trim();
    if (!from || !to) return false;

    const [n, lo, hi] = [roll, from, to].map(asNumber);
    if (![n, lo, hi].some(Number.isNaN)) return n >= lo && n <= hi;
    return roll >= from && roll <= to;
}

// Each student gets the quiz duration from the moment they first open it. There is no grace period.
export function attemptDeadline(startedAt, durationMinutes) {
    return new Date(new Date(startedAt).getTime() + durationMinutes * 60 * 1000);
}

export function secondsLeft(deadline, now = new Date()) {
    return Math.max(0, Math.floor((deadline.getTime() - now.getTime()) / 1000));
}

function sameAnswers(given, correct) {
    const a = [...new Set(given.map(String))].sort();
    const b = [...new Set(correct.map(String))].sort();
    return a.length === b.length && a.every((value, i) => value === b[i]);
}

// Scores one MCQ answer. Returns null for subjective questions, which are scored by the AI.
export function scoreChoice(question, givenAnswer) {
    if (question.type === "Subjective") return null;
    const given = (Array.isArray(givenAnswer) ? givenAnswer : [givenAnswer]).filter((a) => a !== undefined && a !== null && a !== "");
    return sameAnswers(given, question.correctAnswers || []) ? question.points ?? 1 : 0;
}
