"use client";
import axios from "axios";
import { useCallback, useEffect, useState } from "react";
import { toast } from "react-toastify";

const TYPES = ["Single Correct MCQ", "Multiple Correct MCQ", "Subjective"];

const errorMessage = (error, fallback) => error.response?.data?.message || fallback;

export default function DocumentQuestionDrawer({ quizId, onAddQuestion, onClose }) {
    const [documents, setDocuments] = useState([]);
    const [documentId, setDocumentId] = useState("");
    const [topic, setTopic] = useState("");
    const [type, setType] = useState(TYPES[0]);
    const [count, setCount] = useState(3);
    const [questions, setQuestions] = useState([]);
    const [busy, setBusy] = useState("");

    const loadDocuments = useCallback(async () => {
        try {
            const { data } = await axios.get("/api/rag/documents", { params: { quizId } });
            setDocuments(data.documents);
            setDocumentId((current) =>
                data.documents.some((d) => d._id === current) ? current : data.documents[0]?._id || ""
            );
        } catch (error) {
            toast.error(errorMessage(error, "Could not load documents."));
        }
    }, [quizId]);

    useEffect(() => {
        loadDocuments();
    }, [loadDocuments]);

    const upload = async (event) => {
        const input = event.target;
        const file = input.files?.[0];
        if (!file) return;
        if (file.size > 4 * 1024 * 1024) {
            toast.warning("The PDF must be 4 MB or smaller.");
            input.value = "";
            return;
        }

        const form = new FormData();
        form.append("file", file);
        form.append("quizId", quizId);

        setBusy("upload");
        try {
            const { data } = await axios.post("/api/rag/documents", form);
            await loadDocuments();
            setDocumentId(data.document._id);
            toast.success("Document processed. It can take a few seconds to become searchable.");
        } catch (error) {
            toast.error(errorMessage(error, "Upload failed."));
        } finally {
            input.value = "";
            setBusy("");
        }
    };

    const remove = async () => {
        setBusy("delete");
        try {
            await axios.delete("/api/rag/documents", { data: { documentId } });
            setQuestions([]);
            await loadDocuments();
        } catch (error) {
            toast.error(errorMessage(error, "Could not delete the document."));
        } finally {
            setBusy("");
        }
    };

    const generate = async () => {
        if (!documentId || !topic.trim()) {
            toast.warning("Choose a document and enter a topic.");
            return;
        }
        setBusy("generate");
        try {
            const { data } = await axios.post("/api/rag/generate", { documentId, topic, type, count });
            setQuestions(data.questions);
        } catch (error) {
            toast.error(errorMessage(error, "Could not generate questions."));
        } finally {
            setBusy("");
        }
    };

    const add = (selected) => {
        const { sourcePage, ...question } = selected;
        onAddQuestion(question);
        setQuestions((current) => current.filter((q) => q !== selected));
    };

    return (
        <div className="fixed right-0 top-0 h-full w-full sm:w-96 bg-white shadow-lg flex flex-col z-50">
            <div className="p-6 border-b flex justify-between items-center">
                <h2 className="text-xl font-bold">Questions From PDF</h2>
                <button className="text-red-500 font-bold" onClick={onClose} aria-label="Close">
                    ✖
                </button>
            </div>

            <div className="flex-1 overflow-y-auto p-6 space-y-3">
                <label className="block text-sm font-semibold">
                    Upload study material (PDF, up to 4 MB)
                    <input type="file" accept="application/pdf" className="mt-1 w-full text-sm" onChange={upload} disabled={!!busy} />
                </label>
                {busy === "upload" && <p className="text-sm text-gray-600">Reading and indexing the document...</p>}

                {documents.length > 0 && (
                    <>
                        <div className="flex gap-2">
                            <select className="flex-1 min-w-0 p-2 border rounded" value={documentId} onChange={(e) => setDocumentId(e.target.value)}>
                                {documents.map((d) => (
                                    <option key={d._id} value={d._id}>
                                        {d.filename} ({d.pageCount} pages)
                                    </option>
                                ))}
                            </select>
                            <button className="text-red-500 text-sm" onClick={remove} disabled={!!busy}>
                                Delete
                            </button>
                        </div>
                        <input
                            type="text"
                            className="w-full p-2 border rounded"
                            placeholder="Topic, e.g. database normalisation"
                            maxLength={300}
                            value={topic}
                            onChange={(e) => setTopic(e.target.value)}
                        />
                        <div className="flex gap-2">
                            <select className="flex-1 p-2 border rounded" value={type} onChange={(e) => setType(e.target.value)}>
                                {TYPES.map((t) => (
                                    <option key={t}>{t}</option>
                                ))}
                            </select>
                            <select className="p-2 border rounded" value={count} onChange={(e) => setCount(Number(e.target.value))} aria-label="Number of questions">
                                {[1, 3, 5, 10].map((n) => (
                                    <option key={n} value={n}>{n}</option>
                                ))}
                            </select>
                        </div>
                        <button className="w-full bg-blue-500 text-white px-4 py-2 rounded disabled:opacity-50" onClick={generate} disabled={!!busy}>
                            {busy === "generate" ? "Generating..." : "Generate Questions"}
                        </button>
                    </>
                )}

                {questions.map((question, qIndex) => (
                    <div key={qIndex} className="p-4 border rounded bg-gray-100">
                        <p className="font-semibold">{question.text}</p>
                        <p className="text-xs text-gray-500">Source: page {question.sourcePage}</p>
                        <ul className="mt-2">
                            {(question.type === "Subjective" ? question.correctAnswers : question.options).map((option, i) => (
                                <li key={i} className={`p-2 rounded ${question.correctAnswers.includes(option) ? "bg-green-200" : ""}`}>
                                    {option}
                                </li>
                            ))}
                        </ul>
                        <button className="mt-2 w-full bg-green-500 text-white px-4 py-2 rounded" onClick={() => add(question)}>
                            ✅ Add to Quiz
                        </button>
                    </div>
                ))}
            </div>
        </div>
    );
}
