import assert from "node:assert/strict";
import { test } from "node:test";
import { attemptDeadline, isEligible, scoreChoice, secondsLeft } from "../src/lib/quizAccess.js";

test("isEligible compares numeric roll ranges as numbers", () => {
    const quiz = { rollRange: { from: "1", to: "10" }, uniqueRolls: [] };
    assert.equal(isEligible(quiz, "5"), true); // "5" > "10" as text, but 5 is inside 1..10
    assert.equal(isEligible(quiz, "10"), true);
    assert.equal(isEligible(quiz, "11"), false);
    assert.equal(isEligible(quiz, ""), false);
    assert.equal(isEligible(quiz, null), false);
});

test("isEligible accepts listed rolls and text ranges", () => {
    assert.equal(isEligible({ uniqueRolls: ["22BCS007"] }, "22BCS007"), true);
    assert.equal(isEligible({ uniqueRolls: [] }, "22BCS007"), false);
    const textRange = { rollRange: { from: "22BCS001", to: "22BCS050" } };
    assert.equal(isEligible(textRange, "22BCS020"), true);
    assert.equal(isEligible(textRange, "22BCS051"), false);
    assert.equal(isEligible({ rollRange: { from: "", to: "" } }, "5"), false);
});

test("each student gets the full duration from when they opened the quiz, with no grace", () => {
    const started = new Date("2026-12-06T10:00:00Z");
    const deadline = attemptDeadline(started, 30);
    assert.equal(deadline.toISOString(), "2026-12-06T10:30:00.000Z");
    assert.equal(secondsLeft(deadline, new Date("2026-12-06T10:29:00Z")), 60);
    assert.equal(secondsLeft(deadline, new Date("2026-12-06T10:30:01Z")), 0);
});

test("scoreChoice needs exactly the correct set of options", () => {
    const single = { type: "Single Correct MCQ", correctAnswers: ["A"], points: 2 };
    assert.equal(scoreChoice(single, ["A"]), 2);
    assert.equal(scoreChoice(single, "A"), 2);
    assert.equal(scoreChoice(single, ["A", "B"]), 0);
    assert.equal(scoreChoice(single, []), 0);

    const multi = { type: "Multiple Correct MCQ", correctAnswers: ["A", "C"], points: 1 };
    assert.equal(scoreChoice(multi, ["C", "A"]), 1);
    assert.equal(scoreChoice(multi, ["A"]), 0);
    assert.equal(scoreChoice({ type: "Subjective", correctAnswers: ["x"] }, ["x"]), null);
});
