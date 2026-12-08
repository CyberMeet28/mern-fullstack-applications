import { useState, useEffect } from "react";

const DEFAULT_CATEGORIES = [
    "Food",
    "Transport",
    "Bills",
    "Shopping",
    "Health",
    "Entertainment",
    "Salary",
    "Freelance",
    "Other"
];

const getToday = () => new Date().toISOString().split("T")[0];

function ExpenseForm({ onSave, editingExpense, onCancelEdit }) {
    const [title, setTitle] = useState("");
    const [amount, setAmount] = useState("");
    const [type, setType] = useState("expense");
    const [category, setCategory] = useState("Food");
    const [date, setDate] = useState(getToday());
    const [note, setNote] = useState("");
    const [error, setError] = useState("");

    useEffect(() => {
        if (editingExpense) {
            setTitle(editingExpense.title || "");
            setAmount(String(editingExpense.amount || ""));
            setType(editingExpense.type || "expense");
            setCategory(editingExpense.category || "Food");
            setDate(
                editingExpense.date
                    ? new Date(editingExpense.date).toISOString().split("T")[0]
                    : getToday()
            );
            setNote(editingExpense.note || "");
            setError("");
        } else {
            setTitle("");
            setAmount("");
            setType("expense");
            setCategory("Food");
            setDate(getToday());
            setNote("");
            setError("");
        }
    }, [editingExpense]);

    const categoryOptions = DEFAULT_CATEGORIES.includes(category)
        ? DEFAULT_CATEGORIES
        : [...DEFAULT_CATEGORIES, category];

    const handleSubmit = async (e) => {
        e.preventDefault();
        setError("");

        if (!title.trim()) {
            setError("Title is required");
            return;
        }

        const parsedAmount = Number(amount);
        if (Number.isNaN(parsedAmount) || parsedAmount < 1) {
            setError("Amount must be at least 1");
            return;
        }

        if (!["income", "expense"].includes(type)) {
            setError("Please select a valid transaction type");
            return;
        }

        if (!category.trim()) {
            setError("Category is required");
            return;
        }

        if (!date) {
            setError("Date is required");
            return;
        }

        const success = await onSave({
            title: title.trim(),
            amount: parsedAmount,
            type,
            category: category.trim(),
            date,
            note: note.trim()
        });

        if (success && !editingExpense) {
            setTitle("");
            setAmount("");
            setType("expense");
            setCategory("Food");
            setDate(getToday());
            setNote("");
        }
    };

    return (
        <form className="expense-form" onSubmit={handleSubmit}>
            <h2>{editingExpense ? "Edit Transaction" : "Add Transaction"}</h2>

            {error && <p className="expense-error">{error}</p>}

            <div className="expense-form-grid">
                <input
                    type="text"
                    placeholder="Title (e.g. Grocery, Salary)"
                    value={title}
                    onChange={e => setTitle(e.target.value)}
                />

                <input
                    type="number"
                    placeholder="Amount"
                    value={amount}
                    onChange={e => setAmount(e.target.value)}
                />

                <select value={type} onChange={e => setType(e.target.value)}>
                    <option value="expense">Expense</option>
                    <option value="income">Income</option>
                </select>

                <select value={category} onChange={e => setCategory(e.target.value)}>
                    {categoryOptions.map(cat => (
                        <option key={cat} value={cat}>
                            {cat}
                        </option>
                    ))}
                </select>

                <input
                    type="date"
                    value={date}
                    onChange={e => setDate(e.target.value)}
                />

                <input
                    type="text"
                    placeholder="Note (optional)"
                    value={note}
                    onChange={e => setNote(e.target.value)}
                />
            </div>

            <div className="expense-form-actions">
                <button type="submit">
                    {editingExpense ? "Update Transaction" : "Add Transaction"}
                </button>

                {editingExpense && (
                    <button
                        type="button"
                        className="expense-cancel-btn"
                        onClick={onCancelEdit}
                    >
                        Cancel
                    </button>
                )}
            </div>
        </form>
    );
}

export default ExpenseForm;
