import { useState, useEffect, useCallback } from "react";
import {
    ChevronLeft,
    ChevronRight,
    CheckCircle2,
    XCircle,
    RotateCcw,
    Send,
    HelpCircle,
    AlertCircle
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
