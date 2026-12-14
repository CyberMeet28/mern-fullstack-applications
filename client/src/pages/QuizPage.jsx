import { useState, useEffect, useCallback } from "react";
import {
    ChevronLeft,
    ChevronRight,
    CheckCircle2,
    XCircle,
    RotateCcw,
    Send,
    HelpCircle,
    AlertCircle,
    Plus,
    X
} from "lucide-react";
import api from "../api";
import TaskLayout from "../components/ui/TaskLayout";
import { useToast } from "../context/ToastContext";
import "../styles/quiz.css";

const OPTION_LETTERS = ["A", "B", "C", "D"];

function QuizPage() {
    const { showToast } = useToast();

    const [questions, setQuestions] = useState([]);
    const [loading, setLoading] = useState(true);
    const [loadError, setLoadError] = useState("");

    const [currentIndex, setCurrentIndex] = useState(0);
    const [selectedAnswers, setSelectedAnswers] = useState({});
    const [submitting, setSubmitting] = useState(false);
    const [result, setResult] = useState(null);

    const [showCreate, setShowCreate] = useState(false);
    const [newQuestion, setNewQuestion] = useState("");
    const [newTopic, setNewTopic] = useState("MERN Stack");
    const [newOptions, setNewOptions] = useState(["", "", "", ""]);
    const [correctIndex, setCorrectIndex] = useState(0);
    const [creating, setCreating] = useState(false);

    const loadQuestions = useCallback(async () => {
        setLoading(true);
        setLoadError("");
        try {
            const res = await api.get("/quiz/questions");
            setQuestions(res.data);
        } catch (err) {
            setLoadError(err.response?.data?.message || "Failed to load quiz questions");
        } finally {
            setLoading(false);
        }
    }, []);

    useEffect(() => {
        loadQuestions();
    }, [loadQuestions]);

    const handleSelectOption = (questionId, optionIndex) => {
        setSelectedAnswers(prev => ({
            ...prev,
            [questionId]: optionIndex
        }));
    };

    const handleSubmitQuiz = async () => {
        setSubmitting(true);
        try {
            const answers = questions.map(q => ({
                questionId: q._id,
                selectedIndex: selectedAnswers[q._id] ?? null
            }));

            const res = await api.post("/quiz/submit", { answers });
            setResult(res.data);
            showToast(`Quiz scored: ${res.data.score} / ${res.data.totalQuestions}`, "success");
        } catch (err) {
            showToast(err.response?.data?.message || "Could not submit quiz", "error");
        } finally {
            setSubmitting(false);
        }
    };

    const handleRestart = async () => {
        setResult(null);
        setSelectedAnswers({});
        setCurrentIndex(0);
        await loadQuestions();
    };

    const handleOptionChange = (idx, value) => {
        setNewOptions(prev => prev.map((opt, i) => (i === idx ? value : opt)));
    };

    const handleCreateQuestion = async (e) => {
        e.preventDefault();
        const trimmedQ = newQuestion.trim();
        const trimmedOpts = newOptions.map(o => o.trim());

        if (!trimmedQ) {
            showToast("Question text is required", "error");
            return;
        }
        if (trimmedOpts.some(o => !o)) {
            showToast("All 4 options are required", "error");
            return;
        }

        setCreating(true);
        try {
            await api.post("/quiz/questions", {
                question: trimmedQ,
                topic: newTopic.trim() || "MERN Stack",
                options: trimmedOpts,
                correctIndex: Number(correctIndex)
            });

            showToast("Question added to quiz!", "success");
            setNewQuestion("");
            setNewTopic("MERN Stack");
            setNewOptions(["", "", "", ""]);
            setCorrectIndex(0);
            setShowCreate(false);
            setResult(null);
            await loadQuestions();
        } catch (err) {
            showToast(err.response?.data?.message || "Failed to add question", "error");
        } finally {
            setCreating(false);
        }
    };

    const currentQuestion = questions[currentIndex];
    const answeredCount = questions.filter(q => selectedAnswers[q._id] !== undefined).length;
    const progressPct = questions.length > 0
        ? Math.round(((currentIndex + 1) / questions.length) * 100)
        : 0;

    return (
        <TaskLayout
            taskNumber="14"
            title="Quiz App"
            subtitle="Answer one question at a time. Correct answers stay hidden on the server and your final score is calculated by the backend upon submission."
        >
            <div className="quiz-workspace">
                <div className="quiz-toolbar">
                    <button
                        type="button"
                        className="ui-btn ui-btn-secondary ui-btn-sm"
                        onClick={() => setShowCreate(prev => !prev)}
                    >
                        {showCreate ? <X size={15} /> : <Plus size={15} />}
                        <span>{showCreate ? "Close Form" : "Add Question"}</span>
                    </button>
                </div>

                {showCreate && (
                    <form className="ui-card quiz-create-form" onSubmit={handleCreateQuestion}>
                        <h2>Add New Quiz Question</h2>

                        <div className="ui-field">
                            <label className="ui-label" htmlFor="quiz-new-question">Question *</label>
                            <input
                                id="quiz-new-question"
                                type="text"
                                className="ui-input"
                                placeholder="Enter your question..."
                                value={newQuestion}
                                onChange={(e) => setNewQuestion(e.target.value)}
                                required
                            />
                        </div>

                        <div className="ui-field">
                            <label className="ui-label" htmlFor="quiz-new-topic">Topic</label>
                            <input
                                id="quiz-new-topic"
                                type="text"
                                className="ui-input"
                                placeholder="e.g. React, MongoDB"
                                value={newTopic}
                                onChange={(e) => setNewTopic(e.target.value)}
                            />
                        </div>

                        <div className="quiz-create-options">
                            {newOptions.map((opt, idx) => (
                                <div className="ui-field" key={idx}>
                                    <label className="ui-label" htmlFor={`quiz-opt-${idx}`}>
                                        Option {OPTION_LETTERS[idx]} *
                                    </label>
                                    <input
                                        id={`quiz-opt-${idx}`}
                                        type="text"
                                        className="ui-input"
                                        placeholder={`Option ${OPTION_LETTERS[idx]}`}
                                        value={opt}
                                        onChange={(e) => handleOptionChange(idx, e.target.value)}
                                        required
                                    />
                                </div>
                            ))}
                        </div>

                        <div className="ui-field">
                            <label className="ui-label" htmlFor="quiz-correct-opt">Correct Answer *</label>
                            <select
                                id="quiz-correct-opt"
                                className="ui-select"
                                value={correctIndex}
                                onChange={(e) => setCorrectIndex(Number(e.target.value))}
                            >
                                {OPTION_LETTERS.map((letter, idx) => (
                                    <option key={letter} value={idx}>
                                        Option {letter}
                                    </option>
                                ))}
                            </select>
                        </div>

                        <button type="submit" className="ui-btn ui-btn-primary" disabled={creating}>
                            {creating ? "Saving..." : "Save Question"}
                        </button>
                    </form>
                )}

                {loadError && (
                    <div className="ui-alert ui-alert-error" role="alert">
                        <AlertCircle size={18} strokeWidth={2} aria-hidden="true" />
                        <span>{loadError}</span>
                    </div>
                )}

                {loading ? (
                    <div className="ui-loading-box">
                        <span className="ui-spinner ui-spinner-dark" aria-hidden="true" />
                        <span>Loading quiz questions...</span>
                    </div>
                ) : questions.length === 0 ? (
                    <div className="ui-empty-state">
                        <div className="ui-empty-icon" aria-hidden="true">
                            <HelpCircle size={22} strokeWidth={1.8} />
                        </div>
                        <h3>No quiz questions available</h3>
                        <p>
                            Run <code>node seedQuiz.js</code> in the server folder to add sample quiz questions.
                        </p>
                    </div>
                ) : result ? (
                    <div className="quiz-result-stack ui-page-enter">
                        <section className="ui-card quiz-result-card" aria-label="Quiz results">
                            <span className="quiz-topic-tag">Server-Calculated Result</span>
                            <h2 className="quiz-result-heading">
                                You scored {result.score} out of {result.totalQuestions}
                            </h2>
                            <p className="quiz-result-pct">{result.percentage}% Accuracy</p>

                            <button
                                type="button"
                                className="ui-btn ui-btn-primary"
                                onClick={handleRestart}
                            >
                                <RotateCcw size={16} strokeWidth={2} aria-hidden="true" />
                                <span>Restart Quiz</span>
                            </button>
                        </section>

                        <section className="quiz-review-list" aria-label="Answer review">
                            {result.breakdown.map((item, idx) => (
                                <article
                                    key={item.questionId}
                                    className={`ui-card quiz-review-item${item.isCorrect ? " is-correct" : " is-wrong"}`}
                                >
                                    <div className="quiz-review-head">
                                        <span className="quiz-review-num">Question {idx + 1}</span>
                                        <span className={`quiz-review-badge${item.isCorrect ? " is-correct" : " is-wrong"}`}>
                                            {item.isCorrect ? (
                                                <>
                                                    <CheckCircle2 size={14} strokeWidth={2.2} aria-hidden="true" />
                                                    <span>Correct</span>
                                                </>
                                            ) : (
                                                <>
                                                    <XCircle size={14} strokeWidth={2.2} aria-hidden="true" />
                                                    <span>Incorrect</span>
                                                </>
                                            )}
                                        </span>
                                    </div>

                                    <h3 className="quiz-review-question">{item.question}</h3>

                                    <div className="quiz-review-answers">
                                        <p>
                                            <strong>Your answer:</strong>{" "}
                                            {item.selectedIndex !== null
                                                ? item.options[item.selectedIndex]
                                                : "Not answered"}
                                        </p>
                                        {!item.isCorrect && (
                                            <p className="quiz-correct-reveal">
                                                <strong>Correct answer:</strong> {item.options[item.correctIndex]}
                                            </p>
                                        )}
                                    </div>
                                </article>
                            ))}
                        </section>
                    </div>
                ) : currentQuestion && (
                    <section className="ui-card quiz-card" aria-label="Active quiz question">
                        {/* Progress Header */}
                        <div className="quiz-progress-header">
                            <div className="quiz-progress-meta">
                                <span className="quiz-step-label">
                                    Question {currentIndex + 1} of {questions.length}
                                </span>
                                <span className="quiz-answered-count">
                                    {answeredCount} of {questions.length} answered
                                </span>
                            </div>

                            <div
                                className="quiz-progress-track"
                                role="progressbar"
                                aria-valuenow={progressPct}
                                aria-valuemin={0}
                                aria-valuemax={100}
                            >
                                <div className="quiz-progress-fill" style={{ width: `${progressPct}%` }} />
                            </div>

                            <div className="quiz-step-dots" aria-label="Jump to question">
                                {questions.map((q, idx) => {
                                    const isCurrent = idx === currentIndex;
                                    const isAnswered = selectedAnswers[q._id] !== undefined;
                                    return (
                                        <button
                                            key={q._id}
                                            type="button"
                                            className={`quiz-dot-btn${isCurrent ? " is-current" : ""}${isAnswered ? " is-answered" : ""}`}
                                            onClick={() => setCurrentIndex(idx)}
                                            aria-label={`Question ${idx + 1}${isAnswered ? ", answered" : ""}`}
                                            aria-current={isCurrent ? "step" : undefined}
                                        >
                                            {idx + 1}
                                        </button>
                                    );
                                })}
                            </div>
                        </div>

                        {/* Single Question View */}
                        <div key={currentQuestion._id} className="quiz-question-stage">
                            <span className="quiz-topic-tag">{currentQuestion.topic}</span>
                            <h2 className="quiz-question-text">{currentQuestion.question}</h2>

                            <div className="quiz-options-list" role="radiogroup" aria-label={currentQuestion.question}>
                                {currentQuestion.options.map((opt, optIdx) => {
                                    const isSelected = selectedAnswers[currentQuestion._id] === optIdx;
                                    return (
                                        <button
                                            key={optIdx}
                                            type="button"
                                            role="radio"
                                            aria-checked={isSelected}
                                            className={`quiz-option-btn${isSelected ? " is-selected" : ""}`}
                                            onClick={() => handleSelectOption(currentQuestion._id, optIdx)}
                                        >
                                            <span className="quiz-option-letter" aria-hidden="true">
                                                {OPTION_LETTERS[optIdx] || optIdx + 1}
                                            </span>
                                            <span className="quiz-option-text">{opt}</span>
                                        </button>
                                    );
                                })}
                            </div>
                        </div>

                        {/* Navigation Footer */}
                        <div className="quiz-footer">
                            <button
                                type="button"
                                className="ui-btn ui-btn-secondary"
                                disabled={currentIndex === 0}
                                onClick={() => setCurrentIndex(prev => Math.max(0, prev - 1))}
                            >
                                <ChevronLeft size={16} strokeWidth={2} aria-hidden="true" />
                                <span>Previous</span>
                            </button>

                            <div className="quiz-footer-right">
                                {currentIndex < questions.length - 1 ? (
                                    <button
                                        type="button"
                                        className="ui-btn ui-btn-primary"
                                        onClick={() => setCurrentIndex(prev => Math.min(questions.length - 1, prev + 1))}
                                    >
                                        <span>Next</span>
                                        <ChevronRight size={16} strokeWidth={2} aria-hidden="true" />
                                    </button>
                                ) : (
                                    <button
                                        type="button"
                                        className="ui-btn ui-btn-primary"
                                        disabled={submitting}
                                        onClick={handleSubmitQuiz}
                                    >
                                        {submitting ? (
                                            <>
                                                <span className="ui-spinner" aria-hidden="true" />
                                                <span>Calculating Score...</span>
                                            </>
                                        ) : (
                                            <>
                                                <Send size={15} strokeWidth={2} aria-hidden="true" />
                                                <span>Submit Quiz</span>
                                            </>
                                        )}
                                    </button>
                                )}
                            </div>
                        </div>
                    </section>
                )}
            </div>
        </TaskLayout>
    );
}

export default QuizPage;
