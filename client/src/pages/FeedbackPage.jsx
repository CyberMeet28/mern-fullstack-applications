import { useState, useEffect, useCallback } from "react";
import { Star, Send, MessageSquareQuote, AlertCircle } from "lucide-react";
import api from "../api";
import TaskLayout from "../components/ui/TaskLayout";
import { useToast } from "../context/ToastContext";
import "../styles/feedback.css";

const RATING_OPTIONS = [5, 4, 3, 2, 1];

function StarDisplay({ value, size = 16 }) {
    return (
        <span className="feedback-stars-row" aria-label={`${value} out of 5 stars`}>
            {[1, 2, 3, 4, 5].map(num => (
                <Star
                    key={num}
                    size={size}
                    strokeWidth={1.8}
                    className={num <= value ? "feedback-star-filled" : "feedback-star-empty"}
                    fill={num <= value ? "currentColor" : "none"}
                    aria-hidden="true"
                />
            ))}
        </span>
    );
}

function FeedbackPage() {
    const { showToast } = useToast();

    const [feedbacks, setFeedbacks] = useState([]);
    const [summary, setSummary] = useState({
        averageRating: 0,
        totalReviews: 0,
        countsByRating: { 1: 0, 2: 0, 3: 0, 4: 0, 5: 0 }
    });
    const [filterRating, setFilterRating] = useState("All");
    const [loading, setLoading] = useState(true);
    const [loadError, setLoadError] = useState("");

    const [rating, setRating] = useState(5);
    const [hoverRating, setHoverRating] = useState(0);
    const [comment, setComment] = useState("");
    const [formError, setFormError] = useState("");
    const [submitting, setSubmitting] = useState(false);

    const loadFeedback = useCallback(async () => {
        setLoading(true);
        setLoadError("");
        try {
            const params = {};
            if (filterRating !== "All") {
                params.rating = filterRating;
            }
            const res = await api.get("/feedback", { params });
            setFeedbacks(res.data.feedbacks);
            setSummary(res.data.summary);
        } catch (err) {
            setLoadError(err.response?.data?.message || "Failed to load feedback");
        } finally {
            setLoading(false);
        }
    }, [filterRating]);

    useEffect(() => {
        loadFeedback();
    }, [loadFeedback]);

    const handleSubmit = async (e) => {
        e.preventDefault();
        setFormError("");

        if (rating < 1 || rating > 5) {
            setFormError("Please select a rating between 1 and 5 stars.");
            return;
        }
        if (comment.trim().length < 3) {
            setFormError("Please enter a comment of at least 3 characters.");
            return;
        }

        setSubmitting(true);
        try {
            await api.post("/feedback", {
                rating,
                comment: comment.trim()
            });
            setComment("");
            setRating(5);
            showToast("Thank you! Your feedback has been submitted.", "success");
            await loadFeedback();
        } catch (err) {
            const msg = err.response?.data?.message || "Could not submit feedback";
            setFormError(msg);
            showToast(msg, "error");
        } finally {
            setSubmitting(false);
        }
    };

    const displayedStar = hoverRating || rating;

    return (
        <TaskLayout
            taskNumber="12"
            title="Feedback and Rating"
            subtitle="Submit validated 1–5 star ratings with comments, filter reviews by score, and inspect live server-computed MongoDB aggregation averages."
        >
            <div className="feedback-workspace">
                <div className="feedback-top-grid">
                    {/* Aggregated Summary Card */}
                    <section className="ui-card feedback-summary-card" aria-label="Rating summary">
                        <span className="feedback-summary-kicker">MongoDB Aggregation Summary</span>

                        <div className="feedback-avg-hero">
                            <span className="feedback-avg-number">
                                {summary.totalReviews > 0 ? summary.averageRating.toFixed(2) : "0.00"}
                            </span>
                            <div>
                                <StarDisplay value={Math.round(summary.averageRating)} size={20} />
                                <p className="feedback-total-text">
                                    Based on {summary.totalReviews} {summary.totalReviews === 1 ? "review" : "reviews"}
                                </p>
                            </div>
                        </div>

                        <div className="feedback-breakdown">
                            {RATING_OPTIONS.map(star => {
                                const count = summary.countsByRating?.[star] || 0;
                                const pct = summary.totalReviews > 0
                                    ? Math.round((count / summary.totalReviews) * 100)
                                    : 0;

                                return (
                                    <div className="feedback-bar-row" key={star}>
                                        <span className="feedback-bar-label">{star} ★</span>
                                        <div className="feedback-bar-track" aria-hidden="true">
                                            <div
                                                className="feedback-bar-fill"
                                                style={{ width: `${pct}%` }}
                                            />
                                        </div>
                                        <span className="feedback-bar-count">{count}</span>
                                    </div>
                                );
                            })}
                        </div>
                    </section>

                    {/* Submit Feedback Form */}
                    <form className="ui-card feedback-form-card" onSubmit={handleSubmit} noValidate>
                        <h2>Leave Feedback</h2>

                        {formError && (
                            <div className="ui-alert ui-alert-error" role="alert" style={{ marginBottom: "14px" }}>
                                <AlertCircle size={17} strokeWidth={2} aria-hidden="true" />
                                <span>{formError}</span>
                            </div>
                        )}

                        <div className="ui-field">
                            <span className="ui-label">
                                Your Rating (1–5) <span className="ui-required" aria-hidden="true">*</span>
                            </span>
                            <div className="feedback-star-picker" role="radiogroup" aria-label="Rating from 1 to 5 stars">
                                {[1, 2, 3, 4, 5].map(star => {
                                    const active = star <= displayedStar;
                                    return (
                                        <button
                                            key={star}
                                            type="button"
                                            role="radio"
                                            aria-checked={rating === star}
                                            aria-label={`${star} ${star === 1 ? "star" : "stars"}`}
                                            className={`feedback-star-btn${active ? " is-active" : ""}`}
                                            onMouseEnter={() => setHoverRating(star)}
                                            onMouseLeave={() => setHoverRating(0)}
                                            onClick={() => {
                                                setRating(star);
                                                setFormError("");
                                            }}
                                        >
                                            <Star
                                                size={24}
                                                strokeWidth={1.8}
                                                fill={active ? "currentColor" : "none"}
                                                aria-hidden="true"
                                            />
                                        </button>
                                    );
                                })}
                                <span className="feedback-selected-label">
                                    {rating} / 5
                                </span>
                            </div>
                        </div>

                        <div className="ui-field" style={{ marginTop: "14px" }}>
                            <label className="ui-label" htmlFor="feedback-comment">
                                Comment <span className="ui-required" aria-hidden="true">*</span>
                            </label>
                            <textarea
                                id="feedback-comment"
                                placeholder="Share your feedback..."
                                className={`ui-textarea${formError && comment.trim().length < 3 ? " is-invalid" : ""}`}
                                value={comment}
                                onChange={(e) => {
                                    setComment(e.target.value);
                                    if (formError) setFormError("");
                                }}
                                maxLength={1000}
                            />
                        </div>

                        <div className="feedback-form-actions">
                            <button type="submit" className="ui-btn ui-btn-primary" disabled={submitting}>
                                {submitting ? (
                                    <>
                                        <span className="ui-spinner" aria-hidden="true" />
                                        <span>Submitting...</span>
                                    </>
                                ) : (
                                    <>
                                        <Send size={16} strokeWidth={2} aria-hidden="true" />
                                        <span>Submit Feedback</span>
                                    </>
                                )}
                            </button>
                        </div>
                    </form>
                </div>

                {/* Filter & Review List */}
                <section className="feedback-list-section" aria-label="Submitted reviews">
                    <div className="feedback-list-header">
                        <h2>Submitted Feedback ({feedbacks.length})</h2>

                        <div className="feedback-filters" role="group" aria-label="Filter by star rating">
                            {["All", 5, 4, 3, 2, 1].map(opt => (
                                <button
                                    key={String(opt)}
                                    type="button"
                                    className={`feedback-filter-btn${filterRating === opt ? " is-active" : ""}`}
                                    aria-pressed={filterRating === opt}
                                    onClick={() => setFilterRating(opt)}
                                >
                                    {opt === "All" ? "All Ratings" : `${opt} Star${opt === 1 ? "" : "s"}`}
                                </button>
                            ))}
                        </div>
                    </div>

                    {loadError && (
                        <div className="ui-alert ui-alert-error" role="alert">
                            <AlertCircle size={17} strokeWidth={2} aria-hidden="true" />
                            <span>{loadError}</span>
                        </div>
                    )}

                    {loading ? (
                        <div className="ui-loading-box">
                            <span className="ui-spinner ui-spinner-dark" aria-hidden="true" />
                            <span>Loading feedback...</span>
                        </div>
                    ) : feedbacks.length === 0 ? (
                        <div className="ui-empty-state">
                            <div className="ui-empty-icon" aria-hidden="true">
                                <MessageSquareQuote size={22} strokeWidth={1.8} />
                            </div>
                            <h3>No feedback found</h3>
                            <p>
                                {filterRating === "All"
                                    ? "Be the first to submit a rating and comment above."
                                    : `No reviews with a ${filterRating}-star rating yet.`}
                            </p>
                        </div>
                    ) : (
                        <div className="feedback-cards-grid">
                            {feedbacks.map((item, idx) => (
                                <article
                                    className="ui-card feedback-item-card ui-stagger-item"
                                    style={{ "--stagger-index": Math.min(idx, 10) }}
                                    key={item._id}
                                >
                                    <div className="feedback-item-top">
                                        <div>
                                            <strong className="feedback-item-author">
                                                {item.user?.name || "Anonymous User"}
                                            </strong>
                                            <span className="feedback-item-date">
                                                {new Date(item.createdAt).toLocaleDateString(undefined, {
                                                    month: "short",
                                                    day: "numeric",
                                                    year: "numeric"
                                                })}
                                            </span>
                                        </div>
                                        <span className="feedback-score-pill">
                                            <StarDisplay value={item.rating} size={14} />
                                            <span>{item.rating}.0</span>
                                        </span>
                                    </div>
                                    <p className="feedback-item-comment">{item.comment}</p>
                                </article>
                            ))}
                        </div>
                    )}
                </section>
            </div>
        </TaskLayout>
    );
}

export default FeedbackPage;
