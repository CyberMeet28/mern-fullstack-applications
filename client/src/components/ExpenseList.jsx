function ExpenseList({ expenses, onEdit, onDelete }) {
    if (expenses.length === 0) {
        return (
            <div className="expense-card">
                <h2>Transactions</h2>
                <p>No transactions found.</p>
            </div>
        );
    }

    return (
        <div className="expense-card">
            <h2>Transactions ({expenses.length})</h2>

            <div className="expense-table-wrapper">
                <table className="expense-table">
                    <thead>
                        <tr>
                            <th>Date</th>
                            <th>Title</th>
                            <th>Category</th>
                            <th>Type</th>
                            <th>Amount</th>
                            <th>Note</th>
                            <th>Actions</th>
                        </tr>
                    </thead>

                    <tbody>
                        {expenses.map(item => (
                            <tr key={item._id}>
                                <td>{new Date(item.date).toLocaleDateString()}</td>
                                <td>{item.title}</td>
                                <td>{item.category}</td>
                                <td>
                                    <span className={`type-badge type-${item.type}`}>
                                        {item.type}
                                    </span>
                                </td>
                                <td className={item.type === "income" ? "text-income" : "text-expense"}>
                                    {item.type === "income" ? "+" : "-"}₹{item.amount.toFixed(2)}
                                </td>
                                <td>{item.note || "-"}</td>
                                <td>
                                    <div className="table-actions">
                                        <button
                                            type="button"
                                            className="edit-btn"
                                            onClick={() => onEdit(item)}
                                        >
                                            Edit
                                        </button>
                                        <button
                                            type="button"
                                            className="delete-btn"
                                            onClick={() => onDelete(item._id)}
                                        >
                                            Delete
                                        </button>
                                    </div>
                                </td>
                            </tr>
                        ))}
                    </tbody>
                </table>
            </div>
        </div>
    );
}

export default ExpenseList;
