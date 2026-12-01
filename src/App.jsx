import { useEffect, useState, useMemo } from "react";
import { supabase, isSupabaseConfigured } from "./supabase";
import "./App.css";

const SAMPLE_PROMPTS = [
  "Coffee at Starbucks, $6.50",
  "Uber ride to office, $24.00",
  "Comcast Home Internet bill, $75.00",
  "Trader Joe's groceries, $84.50",
];

const CATEGORY_META = {
  "Food & Dining": { color: "#d97706", bg: "#fef3c7" },
  "Transportation": { color: "#0284c7", bg: "#e0f2fe" },
  "Shopping": { color: "#db2777", bg: "#fce7f3" },
  "Bills & Utilities": { color: "#dc2626", bg: "#fee2e2" },
  "Entertainment": { color: "#0d9488", bg: "#ccfbf1" },
  "Healthcare": { color: "#16a34a", bg: "#dcfce7" },
  "Education": { color: "#2563eb", bg: "#dbeafe" },
  "Travel": { color: "#0891b2", bg: "#cffafe" },
  "Other": { color: "#57534e", bg: "#f5f5f4" },
};

export default function App() {
  const [expenses, setExpenses] = useState([]);
  const [input, setInput] = useState("");
  const [loading, setLoading] = useState(false);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState("");
  const [successNotice, setSuccessNotice] = useState("");
  const [filterStatus, setFilterStatus] = useState("all");
  const [searchQuery, setSearchQuery] = useState("");

  async function loadExpenses(showSpin = false) {
    if (!isSupabaseConfigured || !supabase) return;

    if (showSpin) setRefreshing(true);
    const { data, error } = await supabase
      .from("expenses")
      .select("*")
      .order("created_at", { ascending: false });

    if (error) {
      setError(error.message);
    } else {
      setExpenses(data || []);
      setError("");
    }
    if (showSpin) setRefreshing(false);
  }

  async function addExpense(e) {
    if (e) e.preventDefault();
    if (!input.trim()) return;

    if (!isSupabaseConfigured || !supabase) {
      setError("Supabase is not configured. Check your .env file.");
      return;
    }

    setLoading(true);
    setError("");
    setSuccessNotice("");

    const rawInput = input.trim();
    const { error } = await supabase.from("expenses").insert({
      raw_input: rawInput,
      source: "manual",
      status: "pending",
    });

    if (error) {
      setError(error.message);
    } else {
      setInput("");
      setSuccessNotice("Expense saved. Gemini is categorizing it now.");
      setTimeout(() => setSuccessNotice(""), 5000);
      await loadExpenses();
    }

    setLoading(false);
  }

  useEffect(() => {
    let ignore = false;

    async function fetchExpenses() {
      if (!isSupabaseConfigured || !supabase) return;
      const { data, error } = await supabase
        .from("expenses")
        .select("*")
        .order("created_at", { ascending: false });

      if (!ignore) {
        if (error) {
          setError(error.message);
        } else {
          setExpenses(data || []);
          setError("");
        }
      }
    }

    void fetchExpenses();

    const interval = setInterval(() => {
      void fetchExpenses();
    }, 4000);

    return () => {
      ignore = true;
      clearInterval(interval);
    };
  }, []);

  const totalAmount = useMemo(() => {
    return expenses.reduce((sum, item) => sum + (Number(item.amount) || 0), 0);
  }, [expenses]);

  const completedCount = useMemo(() => {
    return expenses.filter((item) => item.status === "completed").length;
  }, [expenses]);

  const pendingCount = useMemo(() => {
    return expenses.filter((item) => item.status === "pending").length;
  }, [expenses]);

  const reviewCount = useMemo(() => {
    return expenses.filter((item) => item.status === "needs_review").length;
  }, [expenses]);

  const categoryBreakdown = useMemo(() => {
    const totals = {};
    let categorizedTotal = 0;

    for (const item of expenses) {
      const amt = Number(item.amount);
      if (!amt || amt <= 0) continue;
      const cat = item.category || "Other";
      totals[cat] = (totals[cat] || 0) + amt;
      categorizedTotal += amt;
    }

    return Object.entries(totals)
      .sort((a, b) => b[1] - a[1])
      .slice(0, 4)
      .map(([name, amount]) => ({
        name,
        amount,
        pct: categorizedTotal > 0 ? Math.round((amount / categorizedTotal) * 100) : 0,
        color: (CATEGORY_META[name] || CATEGORY_META["Other"]).color,
      }));
  }, [expenses]);

  const filteredExpenses = useMemo(() => {
    return expenses.filter((item) => {
      const matchesStatus =
        filterStatus === "all" ? true : item.status === filterStatus;

      const q = searchQuery.toLowerCase().trim();
      const matchesSearch =
        !q ||
        (item.merchant && item.merchant.toLowerCase().includes(q)) ||
        (item.raw_input && item.raw_input.toLowerCase().includes(q)) ||
        (item.category && item.category.toLowerCase().includes(q)) ||
        (item.description && item.description.toLowerCase().includes(q));

      return matchesStatus && matchesSearch;
    });
  }, [expenses, filterStatus, searchQuery]);

  return (
    <div className="app-shell">
      {/* Top Navigation */}
      <header className="topbar">
        <div className="topbar-inner">
          <div className="brand">
            <span className="brand-dot" aria-hidden="true"></span>
            <span className="brand-name">Ledger</span>
            <span className="brand-divider">/</span>
            <span className="brand-sub">Expense Tracker</span>
          </div>

          <div className="topbar-right">
            <span
              className={`sync-pill ${
                isSupabaseConfigured ? "is-online" : "is-offline"
              }`}
            >
              <span className="sync-dot"></span>
              {isSupabaseConfigured ? "Live Sync" : "Disconnected"}
            </span>

            <button
              type="button"
              className={`refresh-btn ${refreshing ? "spinning" : ""}`}
              onClick={() => loadExpenses(true)}
              aria-label="Refresh expenses"
            >
              <svg
                width="14"
                height="14"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="2.2"
                strokeLinecap="round"
                strokeLinejoin="round"
              >
                <path d="M21.5 2v6h-6M2.5 22v-6h6M2 11.5a10 10 0 0 1 18.8-4.3M22 12.5a10 10 0 0 1-18.8 4.2" />
              </svg>
              <span>Sync</span>
            </button>
          </div>
        </div>
      </header>

      {/* Main Workspace */}
      <main className="workspace">
        {!isSupabaseConfigured && (
          <div className="setup-banner">
            <strong>Supabase not connected:</strong> Add{" "}
            <code>VITE_SUPABASE_URL</code> and{" "}
            <code>VITE_SUPABASE_ANON_KEY</code> to your <code>.env</code> file
            and restart Vite.
          </div>
        )}

        <div className="workspace-grid">
          {/* Left Column: Summary + Quick Entry */}
          <aside className="sidebar-col">
            {/* Forest Green Summary Card */}
            <section className="balance-card">
              <div className="balance-top">
                <span className="balance-label">Total Recorded Spend</span>
                <span className="balance-count">{expenses.length} entries</span>
              </div>

              <div className="balance-amount">
                ${totalAmount.toLocaleString("en-US", {
                  minimumFractionDigits: 2,
                  maximumFractionDigits: 2,
                })}
              </div>

              <div className="balance-stats">
                <div className="b-stat">
                  <span className="b-stat-num">{completedCount}</span>
                  <span className="b-stat-lbl">Completed</span>
                </div>
                <div className="b-stat">
                  <span className="b-stat-num">{pendingCount}</span>
                  <span className="b-stat-lbl">Pending</span>
                </div>
                <div className="b-stat">
                  <span className="b-stat-num">{reviewCount}</span>
                  <span className="b-stat-lbl">Review</span>
                </div>
              </div>

              {categoryBreakdown.length > 0 && (
                <div className="breakdown-section">
                  <div className="breakdown-bar">
                    {categoryBreakdown.map((cat) => (
                      <div
                        key={cat.name}
                        className="breakdown-seg"
                        style={{
                          width: `${Math.max(cat.pct, 4)}%`,
                          backgroundColor: cat.color,
                        }}
                        title={`${cat.name}: $${cat.amount.toLocaleString("en-US", {
                          minimumFractionDigits: 2,
                          maximumFractionDigits: 2,
                        })}`}
                      />
                    ))}
                  </div>
                  <div className="breakdown-legend">
                    {categoryBreakdown.map((cat) => (
                      <div key={cat.name} className="legend-item">
                        <span
                          className="legend-dot"
                          style={{ backgroundColor: cat.color }}
                        ></span>
                        <span className="legend-name">{cat.name}</span>
                        <span className="legend-pct">{cat.pct}%</span>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </section>

            {/* Quick Add Card */}
            <section className="entry-card">
              <h2 className="card-heading">Log an expense</h2>
              <p className="card-sub">
                Type a purchase in plain text. Receipts sent to Gmail are
                captured automatically.
              </p>

              <form onSubmit={addExpense} className="entry-form">
                <div className="textarea-wrap">
                  <textarea
                    rows={3}
                    value={input}
                    onChange={(e) => setInput(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === "Enter" && !e.shiftKey) {
                        e.preventDefault();
                        void addExpense(e);
                      }
                    }}
                    placeholder="e.g. Coffee at Starbucks, $6.50"
                    disabled={loading}
                    className="entry-input"
                  />
                </div>

                <button
                  type="submit"
                  disabled={loading || !input.trim()}
                  className="submit-btn"
                >
                  {loading ? "Saving..." : "Add Expense"}
                </button>
              </form>

              <div className="examples-block">
                <span className="examples-title">Quick fill</span>
                <div className="examples-list">
                  {SAMPLE_PROMPTS.map((prompt, idx) => (
                    <button
                      key={idx}
                      type="button"
                      className="example-chip"
                      onClick={() => setInput(prompt)}
                    >
                      {prompt}
                    </button>
                  ))}
                </div>
              </div>

              {error && <div className="msg-box msg-error">{error}</div>}
              {successNotice && (
                <div className="msg-box msg-success">{successNotice}</div>
              )}
            </section>
          </aside>

          {/* Right Column: Activity Feed */}
          <section className="feed-col">
            <div className="feed-card">
              <div className="feed-header">
                <div className="feed-title-row">
                  <h2>Transactions</h2>
                  <div className="search-wrap">
                    <svg
                      className="search-ico"
                      width="14"
                      height="14"
                      viewBox="0 0 24 24"
                      fill="none"
                      stroke="currentColor"
                      strokeWidth="2"
                    >
                      <circle cx="11" cy="11" r="8" />
                      <line x1="21" y1="21" x2="16.65" y2="16.65" />
                    </svg>
                    <input
                      type="text"
                      placeholder="Search..."
                      value={searchQuery}
                      onChange={(e) => setSearchQuery(e.target.value)}
                      className="search-input"
                    />
                  </div>
                </div>

                <div className="filter-row">
                  <button
                    type="button"
                    className={`filter-pill ${
                      filterStatus === "all" ? "active" : ""
                    }`}
                    onClick={() => setFilterStatus("all")}
                  >
                    All ({expenses.length})
                  </button>
                  <button
                    type="button"
                    className={`filter-pill ${
                      filterStatus === "completed" ? "active" : ""
                    }`}
                    onClick={() => setFilterStatus("completed")}
                  >
                    Completed ({completedCount})
                  </button>
                  <button
                    type="button"
                    className={`filter-pill ${
                      filterStatus === "pending" ? "active" : ""
                    }`}
                    onClick={() => setFilterStatus("pending")}
                  >
                    Pending ({pendingCount})
                  </button>
                  <button
                    type="button"
                    className={`filter-pill ${
                      filterStatus === "needs_review" ? "active" : ""
                    }`}
                    onClick={() => setFilterStatus("needs_review")}
                  >
                    Needs Review ({reviewCount})
                  </button>
                </div>
              </div>

              <div className="tx-list">
                {filteredExpenses.map((expense) => {
                  const catInfo =
                    CATEGORY_META[expense.category] || CATEGORY_META["Other"];
                  const displayName =
                    expense.merchant ||
                    (expense.status === "pending"
                      ? "Processing entry..."
                      : "Unspecified merchant");
                  const initial = (expense.merchant || expense.raw_input || "E")
                    .trim()
                    .charAt(0)
                    .toUpperCase();

                  const formattedDate = expense.expense_date
                    ? expense.expense_date
                    : expense.created_at
                    ? new Date(expense.created_at).toLocaleDateString("en-US", {
                        month: "short",
                        day: "numeric",
                        year: "numeric",
                      })
                    : "-";

                  return (
                    <article key={expense.id} className="tx-row">
                      <div
                        className="tx-avatar"
                        style={{
                          backgroundColor: catInfo.bg,
                          color: catInfo.color,
                        }}
                        aria-hidden="true"
                      >
                        {initial}
                      </div>

                      <div className="tx-main">
                        <div className="tx-top">
                          <span
                            className={`tx-merchant ${
                              !expense.merchant ? "is-muted" : ""
                            }`}
                          >
                            {displayName}
                          </span>
                          <span className="tx-amount">
                            {expense.amount != null ? (
                              <>
                                {expense.currency === "USD" || !expense.currency
                                  ? "$"
                                  : `${expense.currency} `}
                                {Number(expense.amount).toLocaleString("en-US", {
                                  minimumFractionDigits: 2,
                                  maximumFractionDigits: 2,
                                })}
                              </>
                            ) : (
                              <span className="tx-pending-amt">Pending</span>
                            )}
                          </span>
                        </div>

                        {expense.raw_input && (
                          <p className="tx-raw" title={expense.raw_input}>
                            {expense.raw_input}
                          </p>
                        )}

                        <div className="tx-meta">
                          <div className="tx-tags">
                            {expense.category && (
                              <span className="tx-category">
                                {expense.category}
                              </span>
                            )}
                            <span className="tx-sep">·</span>
                            <span className="tx-date">{formattedDate}</span>
                            <span className="tx-sep">·</span>
                            <span className="tx-source">
                              {expense.source === "email" ? "Gmail" : "Manual"}
                            </span>
                          </div>

                          <span
                            className={`tx-status st-${
                              expense.status || "pending"
                            }`}
                          >
                            {expense.status === "completed"
                              ? "Completed"
                              : expense.status === "needs_review"
                              ? "Needs Review"
                              : "Pending"}
                          </span>
                        </div>
                      </div>
                    </article>
                  );
                })}

                {filteredExpenses.length === 0 && (
                  <div className="tx-empty">
                    <p className="tx-empty-title">No transactions found</p>
                    <p className="tx-empty-sub">
                      {expenses.length === 0
                        ? "Log your first expense on the left to get started."
                        : "Try clearing your search or switching filters."}
                    </p>
                  </div>
                )}
              </div>
            </div>
          </section>
        </div>
      </main>
    </div>
  );
}
