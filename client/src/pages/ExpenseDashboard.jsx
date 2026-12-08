import { useState, useEffect, useCallback } from "react";
import {
    ResponsiveContainer,
    PieChart,
    Pie,
    Cell,
    Tooltip,
    Legend,
    BarChart,
    Bar,
    XAxis,
    YAxis,
    CartesianGrid
} from "recharts";
import api from "../api";
import Navbar from "../components/Navbar";
import ExpenseForm from "../components/ExpenseForm";
import ExpenseList from "../components/ExpenseList";

const PIE_COLORS = [
    "#2563eb",
    "#dc2626",
    "#16a34a",
    "#f59e0b",
    "#7c3aed",
    "#0891b2",
    "#db2777",
    "#64748b"
];

const MONTHS = [
    { value: "1", label: "January" },
    { value: "2", label: "February" },
    { value: "3", label: "March" },
    { value: "4", label: "April" },
    { value: "5", label: "May" },
    { value: "6", label: "June" },
    { value: "7", label: "July" },
    { value: "8", label: "August" },
    { value: "9", label: "September" },
    { value: "10", label: "October" },
    { value: "11", label: "November" },
    { value: "12", label: "December" }
];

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

function ExpenseDashboard() {
    const [expenses, setExpenses] = useState([]);
    const [summary, setSummary] = useState({
        totalIncome: 0,
        totalExpense: 0,
        balance: 0
    });
    const [categoryData, setCategoryData] = useState([]);
    const [monthlyData, setMonthlyData] = useState([]);

    const [month, setMonth] = useState("");
    const [year, setYear] = useState("");
    const [category, setCategory] = useState("All");

    const [editingExpense, setEditingExpense] = useState(null);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState("");

    const currentYear = new Date().getFullYear();
    const yearOptions = [
        currentYear - 2,
        currentYear - 1,
        currentYear,
        currentYear + 1
    ];

    const loadDashboardData = useCallback(async () => {
        setLoading(true);
        setError("");

        const params = {};
        if (month) params.month = month;
        if (year) params.year = year;
        if (category && category !== "All") params.category = category;

        try {
            const [listRes, summaryRes, categoryRes, monthlyRes] = await Promise.all([
                api.get("/expenses", { params }),
                api.get("/expenses/summary", { params }),
                api.get("/expenses/by-category", {
                    params: {
                        ...(month ? { month } : {}),
                        ...(year ? { year } : {})
                    }
                }),
                api.get("/expenses/monthly", {
                    params: {
                        ...(year ? { year } : {}),
                        ...(category && category !== "All" ? { category } : {})
                    }
                })
            ]);

            setExpenses(listRes.data);
            setSummary(summaryRes.data);
            setCategoryData(categoryRes.data);
            setMonthlyData(monthlyRes.data);
        } catch (err) {
            setError(err.response?.data?.message || "Failed to load expense data");
        } finally {
            setLoading(false);
        }
    }, [month, year, category]);

    useEffect(() => {
        loadDashboardData();
    }, [loadDashboardData]);

    const handleSave = async (formData) => {
        setError("");

        try {
            if (editingExpense) {
                await api.put(`/expenses/${editingExpense._id}`, formData);
                setEditingExpense(null);
            } else {
                await api.post("/expenses", formData);
            }

            await loadDashboardData();
            return true;
        } catch (err) {
            setError(err.response?.data?.message || "Failed to save transaction");
            return false;
        }
    };

    const handleDelete = async (id) => {
        if (!window.confirm("Delete this transaction?")) return;

        try {
            await api.delete(`/expenses/${id}`);
            if (editingExpense && editingExpense._id === id) {
                setEditingExpense(null);
            }
            await loadDashboardData();
        } catch (err) {
            setError(err.response?.data?.message || "Failed to delete transaction");
        }
    };

    const resetFilters = () => {
        setMonth("");
        setYear("");
        setCategory("All");
    };

    const filterCategories = [
        "All",
        ...new Set([...DEFAULT_CATEGORIES, ...expenses.map(e => e.category)])
    ];

    return (
        <>
            <Navbar />

            <div className="expense-container">
                <h1>Expense Tracker Dashboard</h1>

                {error && <p className="expense-error">{error}</p>}

                {/* Three Summary Cards */}
                <div className="summary-grid">
                    <div className="summary-card income-card">
                        <h3>Total Income</h3>
                        <p>₹{summary.totalIncome.toFixed(2)}</p>
                    </div>

                    <div className="summary-card expense-total-card">
                        <h3>Total Expense</h3>
                        <p>₹{summary.totalExpense.toFixed(2)}</p>
                    </div>

                    <div className="summary-card balance-card">
                        <h3>Balance</h3>
                        <p>₹{summary.balance.toFixed(2)}</p>
                    </div>
                </div>

                {/* Filters */}
                <div className="expense-filters">
                    <select value={month} onChange={e => setMonth(e.target.value)}>
                        <option value="">All Months</option>
                        {MONTHS.map(m => (
                            <option key={m.value} value={m.value}>{m.label}</option>
                        ))}
                    </select>

                    <select value={year} onChange={e => setYear(e.target.value)}>
                        <option value="">All Years</option>
                        {yearOptions.map(y => (
                            <option key={y} value={y}>{y}</option>
                        ))}
                    </select>

                    <select value={category} onChange={e => setCategory(e.target.value)}>
                        {filterCategories.map(cat => (
                            <option key={cat} value={cat}>
                                {cat === "All" ? "All Categories" : cat}
                            </option>
                        ))}
                    </select>

                    <button type="button" onClick={resetFilters}>
                        Reset Filters
                    </button>
                </div>

                {/* Charts */}
                <div className="charts-grid">
                    <div className="expense-card">
                        <h2>Expenses by Category</h2>

                        {categoryData.length === 0 ? (
                            <p>No expense data for pie chart.</p>
                        ) : (
                            <div className="chart-box">
                                <ResponsiveContainer width="100%" height={280}>
                                    <PieChart>
                                        <Pie
                                            data={categoryData}
                                            dataKey="total"
                                            nameKey="category"
                                            cx="50%"
                                            cy="50%"
                                            outerRadius={90}
                                            label
                                        >
                                            {categoryData.map((entry, idx) => (
                                                <Cell
                                                    key={entry.category}
                                                    fill={PIE_COLORS[idx % PIE_COLORS.length]}
                                                />
                                            ))}
                                        </Pie>
                                        <Tooltip formatter={(value) => `₹${Number(value).toFixed(2)}`} />
                                        <Legend />
                                    </PieChart>
                                </ResponsiveContainer>
                            </div>
                        )}
                    </div>

                    <div className="expense-card">
                        <h2>Monthly Expenses</h2>

                        {monthlyData.length === 0 ? (
                            <p>No expense data for bar chart.</p>
                        ) : (
                            <div className="chart-box">
                                <ResponsiveContainer width="100%" height={280}>
                                    <BarChart data={monthlyData}>
                                        <CartesianGrid strokeDasharray="3 3" />
                                        <XAxis dataKey="month" />
                                        <YAxis />
                                        <Tooltip formatter={(value) => `₹${Number(value).toFixed(2)}`} />
                                        <Bar dataKey="total" fill="#2563eb" name="Expense" />
                                    </BarChart>
                                </ResponsiveContainer>
                            </div>
                        )}
                    </div>
                </div>

                {/* Add / Edit Transaction Form */}
                <ExpenseForm
                    onSave={handleSave}
                    editingExpense={editingExpense}
                    onCancelEdit={() => setEditingExpense(null)}
                />

                {/* Transactions Table */}
                {loading ? (
                    <p>Loading transactions...</p>
                ) : (
                    <ExpenseList
                        expenses={expenses}
                        onEdit={setEditingExpense}
                        onDelete={handleDelete}
                    />
                )}
            </div>
        </>
    );
}

export default ExpenseDashboard;
