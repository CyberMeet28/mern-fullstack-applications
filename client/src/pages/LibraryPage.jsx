import { useState, useEffect, useCallback } from "react";
import {
    BookOpen,
    Plus,
    ArrowRightLeft,
    RotateCcw,
    Users,
    AlertCircle,
    CheckCircle2
} from "lucide-react";
import api from "../api";
import TaskLayout from "../components/ui/TaskLayout";
import { useToast } from "../context/ToastContext";
import "../styles/library.css";

function LibraryPage() {
    const { showToast } = useToast();

    const [books, setBooks] = useState([]);
    const [students, setStudents] = useState([]);
    const [borrows, setBorrows] = useState([]);
    const [loading, setLoading] = useState(true);
    const [loadError, setLoadError] = useState("");

    const [bookForm, setBookForm] = useState({
        title: "",
        author: "",
        isbn: "",
        copies: "1"
    });
    const [bookErrors, setBookErrors] = useState({});
    const [addingBook, setAddingBook] = useState(false);

    const [issueForm, setIssueForm] = useState({
        bookId: "",
        studentId: ""
    });
    const [issueError, setIssueError] = useState("");
    const [issuing, setIssuing] = useState(false);

    const [returningId, setReturningId] = useState(null);

    const loadLibraryData = useCallback(async () => {
        setLoading(true);
        setLoadError("");
        try {
            const [booksRes, studentsRes, borrowsRes] = await Promise.all([
                api.get("/library/books"),
                api.get("/students", { params: { limit: 100, sortBy: "name", order: "asc" } }),
                api.get("/library/borrows")
            ]);

            setBooks(booksRes.data);
            setStudents(studentsRes.data.students || []);
            setBorrows(borrowsRes.data);
        } catch (err) {
            setLoadError(err.response?.data?.message || "Failed to load library data");
        } finally {
            setLoading(false);
        }
    }, []);

    useEffect(() => {
        loadLibraryData();
    }, [loadLibraryData]);

    const handleAddBook = async (e) => {
        e.preventDefault();
        const errors = {};
        if (bookForm.title.trim().length < 2) {
            errors.title = "Book title must be at least 2 characters.";
        }
        if (!bookForm.author.trim()) {
            errors.author = "Author name is required.";
        }
        const parsedCopies = Number(bookForm.copies);
        if (!Number.isInteger(parsedCopies) || parsedCopies < 1) {
            errors.copies = "Copies must be a whole number of at least 1.";
        }

        setBookErrors(errors);
        if (Object.keys(errors).length > 0) return;

        setAddingBook(true);
        try {
            await api.post("/library/books", {
                title: bookForm.title.trim(),
                author: bookForm.author.trim(),
                isbn: bookForm.isbn.trim(),
                copies: parsedCopies
            });
            setBookForm({ title: "", author: "", isbn: "", copies: "1" });
            setBookErrors({});
            showToast("Book added to library inventory", "success");
            await loadLibraryData();
        } catch (err) {
            showToast(err.response?.data?.message || "Failed to add book", "error");
        } finally {
            setAddingBook(false);
        }
    };

    const handleIssueBook = async (e) => {
        e.preventDefault();
        setIssueError("");

        if (!issueForm.bookId) {
            setIssueError("Please select a book to issue.");
            return;
        }
        if (!issueForm.studentId) {
            setIssueError("Please select a student.");
            return;
        }

        setIssuing(true);
        try {
            await api.post("/library/issue", issueForm);
            setIssueForm(prev => ({ ...prev, bookId: "" }));
            showToast("Book issued successfully", "success");
            await loadLibraryData();
        } catch (err) {
            const msg = err.response?.data?.message || "Could not issue book";
            setIssueError(msg);
            showToast(msg, "error");
        } finally {
            setIssuing(false);
        }
    };

    const handleReturnBook = async (borrowId) => {
        if (returningId) return;
        setReturningId(borrowId);
        try {
            await api.post(`/library/return/${borrowId}`);
            showToast("Book returned and available count updated", "success");
            await loadLibraryData();
        } catch (err) {
            showToast(err.response?.data?.message || "Could not return book", "error");
        } finally {
            setReturningId(null);
        }
    };

    return (
        <TaskLayout
            taskNumber="11"
            title="Library Management"
            subtitle="Manage book inventory, issue books to students using Mongoose references and populate, and enforce atomic stock and return rules."
        >
            {loading ? (
                <div className="ui-loading-box">
                    <span className="ui-spinner ui-spinner-dark" aria-hidden="true" />
                    <span>Loading library inventory...</span>
                </div>
            ) : loadError ? (
                <div className="ui-alert ui-alert-error" role="alert">
                    <AlertCircle size={18} strokeWidth={2} aria-hidden="true" />
                    <span>{loadError}</span>
                </div>
            ) : (
                <div className="library-workspace">
                    <div className="library-forms-grid">
                        {/* Add Book Form */}
                        <form className="ui-card library-form-card" onSubmit={handleAddBook} noValidate>
                            <h2>Add Book to Inventory</h2>
                            <div className="library-form-fields">
                                <div className="ui-field">
                                    <label className="ui-label" htmlFor="book-title">
                                        Book Title <span className="ui-required" aria-hidden="true">*</span>
                                    </label>
                                    <input
                                        id="book-title"
                                        type="text"
                                        placeholder="e.g. Clean Code"
                                        className={`ui-input${bookErrors.title ? " is-invalid" : ""}`}
                                        value={bookForm.title}
                                        onChange={(e) => {
                                            setBookForm(prev => ({ ...prev, title: e.target.value }));
                                            setBookErrors(prev => ({ ...prev, title: "" }));
                                        }}
                                    />
                                    {bookErrors.title && (
                                        <p className="ui-field-error" role="alert">{bookErrors.title}</p>
                                    )}
                                </div>

                                <div className="library-two-col">
                                    <div className="ui-field">
                                        <label className="ui-label" htmlFor="book-author">
                                            Author <span className="ui-required" aria-hidden="true">*</span>
                                        </label>
                                        <input
                                            id="book-author"
                                            type="text"
                                            placeholder="e.g. Robert C. Martin"
                                            className={`ui-input${bookErrors.author ? " is-invalid" : ""}`}
                                            value={bookForm.author}
                                            onChange={(e) => {
                                                setBookForm(prev => ({ ...prev, author: e.target.value }));
                                                setBookErrors(prev => ({ ...prev, author: "" }));
                                            }}
                                        />
                                        {bookErrors.author && (
                                            <p className="ui-field-error" role="alert">{bookErrors.author}</p>
                                        )}
                                    </div>

                                    <div className="ui-field">
                                        <label className="ui-label" htmlFor="book-copies">
                                            Available Copies <span className="ui-required" aria-hidden="true">*</span>
                                        </label>
                                        <input
                                            id="book-copies"
                                            type="number"
                                            min="1"
                                            step="1"
                                            className={`ui-input${bookErrors.copies ? " is-invalid" : ""}`}
                                            value={bookForm.copies}
                                            onChange={(e) => {
                                                setBookForm(prev => ({ ...prev, copies: e.target.value }));
                                                setBookErrors(prev => ({ ...prev, copies: "" }));
                                            }}
                                        />
                                        {bookErrors.copies && (
                                            <p className="ui-field-error" role="alert">{bookErrors.copies}</p>
                                        )}
                                    </div>
                                </div>

                                <div className="ui-field">
                                    <label className="ui-label" htmlFor="book-isbn">ISBN (Optional)</label>
                                    <input
                                        id="book-isbn"
                                        type="text"
                                        placeholder="e.g. 978-0132350884"
                                        className="ui-input"
                                        value={bookForm.isbn}
                                        onChange={(e) => setBookForm(prev => ({ ...prev, isbn: e.target.value }))}
                                    />
                                </div>
                            </div>

                            <div className="library-form-actions">
                                <button type="submit" className="ui-btn ui-btn-primary" disabled={addingBook}>
                                    {addingBook ? (
                                        <>
                                            <span className="ui-spinner" aria-hidden="true" />
                                            <span>Adding...</span>
                                        </>
                                    ) : (
                                        <>
                                            <Plus size={16} strokeWidth={2} aria-hidden="true" />
                                            <span>Add Book</span>
                                        </>
                                    )}
                                </button>
                            </div>
                        </form>

                        {/* Issue Book Form */}
                        <form className="ui-card library-form-card" onSubmit={handleIssueBook} noValidate>
                            <h2>Issue Book to Student</h2>

                            {issueError && (
                                <div className="ui-alert ui-alert-error" role="alert" style={{ marginBottom: "14px" }}>
                                    <AlertCircle size={17} strokeWidth={2} aria-hidden="true" />
                                    <span>{issueError}</span>
                                </div>
                            )}

                            <div className="library-form-fields">
                                <div className="ui-field">
                                    <label className="ui-label" htmlFor="issue-book-select">
                                        Select Book <span className="ui-required" aria-hidden="true">*</span>
                                    </label>
                                    <select
                                        id="issue-book-select"
                                        className="ui-select"
                                        value={issueForm.bookId}
                                        onChange={(e) => {
                                            setIssueForm(prev => ({ ...prev, bookId: e.target.value }));
                                            setIssueError("");
                                        }}
                                    >
                                        <option value="">-- Choose a book --</option>
                                        {books.map(book => (
                                            <option key={book._id} value={book._id}>
                                                {book.title} ({book.availableCopies} available)
                                            </option>
                                        ))}
                                    </select>
                                </div>

                                <div className="ui-field">
                                    <label className="ui-label" htmlFor="issue-student-select">
                                        Select Student <span className="ui-required" aria-hidden="true">*</span>
                                    </label>
                                    <select
                                        id="issue-student-select"
                                        className="ui-select"
                                        value={issueForm.studentId}
                                        onChange={(e) => {
                                            setIssueForm(prev => ({ ...prev, studentId: e.target.value }));
                                            setIssueError("");
                                        }}
                                    >
                                        <option value="">-- Choose a student --</option>
                                        {students.map(student => (
                                            <option key={student._id} value={student._id}>
                                                {student.name} ({student.rollNumber} · {student.course})
                                            </option>
                                        ))}
                                    </select>
                                    {students.length === 0 && (
                                        <p className="ui-field-hint">
                                            No students found yet. Add students in Task 09 (Student Management) as an admin.
                                        </p>
                                    )}
                                </div>
                            </div>

                            <div className="library-form-actions">
                                <button
                                    type="submit"
                                    className="ui-btn ui-btn-primary"
                                    disabled={issuing || books.length === 0 || students.length === 0}
                                >
                                    {issuing ? (
                                        <>
                                            <span className="ui-spinner" aria-hidden="true" />
                                            <span>Issuing...</span>
                                        </>
                                    ) : (
                                        <>
                                            <ArrowRightLeft size={16} strokeWidth={2} aria-hidden="true" />
                                            <span>Issue Book</span>
                                        </>
                                    )}
                                </button>
                            </div>
                        </form>
                    </div>

                    {/* Book Inventory */}
                    <section className="library-section" aria-label="Book inventory">
                        <div className="library-section-head">
                            <h2>Book Inventory ({books.length})</h2>
                        </div>

                        {books.length === 0 ? (
                            <div className="ui-empty-state">
                                <div className="ui-empty-icon" aria-hidden="true">
                                    <BookOpen size={22} strokeWidth={1.8} />
                                </div>
                                <h3>No books in inventory</h3>
                                <p>Add a book using the form above to begin issuing copies.</p>
                            </div>
                        ) : (
                            <div className="library-books-grid">
                                {books.map(book => {
                                    const inStock = book.availableCopies > 0;
                                    return (
                                        <article className="ui-card library-book-card" key={book._id}>
                                            <div className="library-book-top">
                                                <div>
                                                    <h3 className="library-book-title">{book.title}</h3>
                                                    <p className="library-book-author">by {book.author}</p>
                                                    {book.isbn && (
                                                        <p className="library-book-isbn">ISBN: {book.isbn}</p>
                                                    )}
                                                </div>

                                                <span className={`library-stock-pill${inStock ? " is-available" : " is-empty"}`}>
                                                    {book.availableCopies} / {book.totalCopies} available
                                                </span>
                                            </div>

                                            <div className="library-borrowers-box">
                                                <div className="library-borrowers-label">
                                                    <Users size={14} strokeWidth={2} aria-hidden="true" />
                                                    <span>Currently Borrowed By</span>
                                                </div>

                                                {book.activeBorrowers.length === 0 ? (
                                                    <p className="library-no-borrowers">All copies on shelf</p>
                                                ) : (
                                                    <ul className="library-borrowers-list">
                                                        {book.activeBorrowers.map(item => (
                                                            <li key={item.borrowId} className="library-borrower-item">
                                                                <div>
                                                                    <strong>{item.student?.name || "Unknown Student"}</strong>
                                                                    <span>
                                                                        {item.student?.rollNumber} · {item.student?.course}
                                                                    </span>
                                                                </div>
                                                                <button
                                                                    type="button"
                                                                    className="ui-btn ui-btn-secondary ui-btn-sm"
                                                                    disabled={returningId === item.borrowId}
                                                                    onClick={() => handleReturnBook(item.borrowId)}
                                                                >
                                                                    <RotateCcw size={13} strokeWidth={2} aria-hidden="true" />
                                                                    <span>
                                                                        {returningId === item.borrowId ? "Returning..." : "Return"}
                                                                    </span>
                                                                </button>
                                                            </li>
                                                        ))}
                                                    </ul>
                                                )}
                                            </div>
                                        </article>
                                    );
                                })}
                            </div>
                        )}
                    </section>

                    {/* Populated Borrowing History */}
                    <section className="ui-card library-history-card" aria-label="Borrowing history">
                        <div className="library-history-head">
                            <h2>Borrowing History ({borrows.length})</h2>
                        </div>

                        {borrows.length === 0 ? (
                            <p className="library-history-empty">No books have been issued yet.</p>
                        ) : (
                            <div className="library-table-wrap">
                                <table className="library-table">
                                    <thead>
                                        <tr>
                                            <th>Book</th>
                                            <th>Student</th>
                                            <th>Issued Date</th>
                                            <th>Status</th>
                                            <th className="library-actions-col">Action</th>
                                        </tr>
                                    </thead>
                                    <tbody>
                                        {borrows.map(rec => (
                                            <tr key={rec._id}>
                                                <td data-label="Book">
                                                    <strong>{rec.book?.title || "Removed Book"}</strong>
                                                    <div className="library-cell-sub">{rec.book?.author}</div>
                                                </td>
                                                <td data-label="Student">
                                                    <strong>{rec.student?.name || "Unknown"}</strong>
                                                    <div className="library-cell-sub">
                                                        {rec.student?.rollNumber} · {rec.student?.course}
                                                    </div>
                                                </td>
                                                <td data-label="Issued Date" className="library-date-cell">
                                                    {new Date(rec.issuedAt).toLocaleDateString()}
                                                </td>
                                                <td data-label="Status">
                                                    <span className={`library-status-badge is-${rec.status}`}>
                                                        {rec.status === "returned" && (
                                                            <CheckCircle2 size={12} strokeWidth={2.2} aria-hidden="true" />
                                                        )}
                                                        <span>{rec.status}</span>
                                                    </span>
                                                </td>
                                                <td data-label="Action" className="library-actions-cell">
                                                    {rec.status === "issued" ? (
                                                        <button
                                                            type="button"
                                                            className="ui-btn ui-btn-secondary ui-btn-sm"
                                                            disabled={returningId === rec._id}
                                                            onClick={() => handleReturnBook(rec._id)}
                                                        >
                                                            <RotateCcw size={14} strokeWidth={2} aria-hidden="true" />
                                                            <span>
                                                                {returningId === rec._id ? "Returning..." : "Return Book"}
                                                            </span>
                                                        </button>
                                                    ) : (
                                                        <span className="library-returned-note">
                                                            Returned {rec.returnedAt ? new Date(rec.returnedAt).toLocaleDateString() : ""}
                                                        </span>
                                                    )}
                                                </td>
                                            </tr>
                                        ))}
                                    </tbody>
                                </table>
                            </div>
                        )}
                    </section>
                </div>
            )}
        </TaskLayout>
    );
}

export default LibraryPage;
