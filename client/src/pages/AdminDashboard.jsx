import { useState, useEffect } from "react";
import axios from "axios";
import { useAuth } from "../context/AuthContext";
import { useNavigate } from "react-router-dom";

const AdminDashboard = () => {
  const [activeTab, setActiveTab] = useState("stats");
  const [books, setBooks] = useState([]);
  const [borrowings, setBorrowings] = useState([]);
  const [stats, setStats] = useState({});
  const [message, setMessage] = useState("");
  const [messageType, setMessageType] = useState("success");
  const [showForm, setShowForm] = useState(false);
  const [editBook, setEditBook] = useState(null);
  const [form, setForm] = useState({ title: "", author: "", isbn: "", category: "", total_copies: "" });
  const { token, logout } = useAuth();
  const navigate = useNavigate();

  const showMessage = (msg, type = "success") => {
    setMessage(msg); setMessageType(type);
    setTimeout(() => setMessage(""), 3000);
  };

  const fetchStats = async () => {
    try {
      const res = await axios.get("http://localhost:5000/api/borrowings/stats", { headers: { Authorization: `Bearer ${token}` } });
      setStats(res.data);
    } catch (err) { console.error(err); }
  };

  const fetchBooks = async () => {
    try {
      const res = await axios.get("http://localhost:5000/api/books", { headers: { Authorization: `Bearer ${token}` } });
      setBooks(res.data);
    } catch (err) { console.error(err); }
  };

  const fetchBorrowings = async () => {
    try {
      const res = await axios.get("http://localhost:5000/api/borrowings/all", { headers: { Authorization: `Bearer ${token}` } });
      setBorrowings(res.data);
    } catch (err) { console.error(err); }
  };

  useEffect(() => { fetchStats(); fetchBooks(); fetchBorrowings(); }, []);

  const handleAddBook = async () => {
    try {
      await axios.post("http://localhost:5000/api/books", form, { headers: { Authorization: `Bearer ${token}` } });
      showMessage("Book added successfully!");
      setForm({ title: "", author: "", isbn: "", category: "", total_copies: "" });
      setShowForm(false);
      fetchBooks(); fetchStats();
    } catch (err) { showMessage(err.response?.data?.error || "Failed to add book", "error"); }
  };

  const handleEditBook = async () => {
    try {
      await axios.put(`http://localhost:5000/api/books/${editBook.id}`, form, { headers: { Authorization: `Bearer ${token}` } });
      showMessage("Book updated successfully!");
      setEditBook(null);
      setForm({ title: "", author: "", isbn: "", category: "", total_copies: "" });
      fetchBooks();
    } catch (err) { showMessage(err.response?.data?.error || "Failed to update book", "error"); }
  };

  const handleDeleteBook = async (id) => {
    if (!window.confirm("Are you sure you want to delete this book?")) return;
    try {
      await axios.delete(`http://localhost:5000/api/books/${id}`, { headers: { Authorization: `Bearer ${token}` } });
      showMessage("Book deleted!");
      fetchBooks(); fetchStats();
    } catch (err) { showMessage(err.response?.data?.error || "Failed to delete", "error"); }
  };

  const startEdit = (book) => {
    setEditBook(book);
    setShowForm(false);
    setForm({ title: book.title, author: book.author, isbn: book.isbn, category: book.category, total_copies: book.total_copies });
  };

  const handleApprove = async (id) => {
    try {
      await axios.post(`http://localhost:5000/api/borrowings/approve/${id}`, {}, { headers: { Authorization: `Bearer ${token}` } });
      showMessage("Borrowing approved!");
      fetchBorrowings(); fetchStats();
    } catch (err) { showMessage(err.response?.data?.error || "Failed to approve", "error"); }
  };

  const handleReject = async (id) => {
    try {
      await axios.post(`http://localhost:5000/api/borrowings/reject/${id}`, {}, { headers: { Authorization: `Bearer ${token}` } });
      showMessage("Borrowing rejected!", "error");
      fetchBorrowings(); fetchStats();
    } catch (err) { showMessage(err.response?.data?.error || "Failed to reject", "error"); }
  };

  const handleMarkPaid = async (id) => {
    try {
      await axios.post(`http://localhost:5000/api/borrowings/mark-paid/${id}`, {}, { headers: { Authorization: `Bearer ${token}` } });
      showMessage("Fine marked as paid!");
      fetchBorrowings(); fetchStats();
    } catch (err) { showMessage(err.response?.data?.error || "Failed to mark paid", "error"); }
  };

  const isOverdue = (due_date, status) => status === "borrowed" && new Date(due_date) < new Date();

  const pending = borrowings.filter(b => b.status === "pending");
  const active = borrowings.filter(b => b.status === "borrowed");
  const history = borrowings.filter(b => b.status !== "pending" && b.status !== "borrowed");
  const unpaidFines = history.filter(b => b.fine_amount > 0 && !b.fine_paid);

  return (
    <div style={styles.container}>
      <div style={styles.header}>
        <h2 style={styles.title}>Admin Dashboard</h2>
        <div style={{ display: "flex", gap: "0.75rem" }}>
          <button onClick={() => navigate("/books")} style={styles.btnSecondary}>View Library</button>
          <button onClick={() => { logout(); navigate("/login"); }} style={styles.btnDanger}>Logout</button>
        </div>
      </div>

      {message && (
        <div style={messageType === "success" ? styles.successMsg : styles.errorMsg}>{message}</div>
      )}

      {/* Tabs */}
      <div style={styles.tabs}>
        {["stats", "books", "borrowings"].map(tab => (
          <button key={tab} style={{ ...styles.tab, ...(activeTab === tab ? styles.tabActive : {}) }}
            onClick={() => setActiveTab(tab)}>
            {tab === "stats" ? "Stats" : tab === "books" ? "Books" : "Borrowings"}
            {tab === "borrowings" && pending.length > 0 && (
              <span style={styles.badge}>{pending.length}</span>
            )}
            {tab === "borrowings" && unpaidFines.length > 0 && (
              <span style={styles.badgeRed}>{unpaidFines.length}</span>
            )}
          </button>
        ))}
      </div>

      {/* STATS TAB */}
      {activeTab === "stats" && (
        <div style={styles.statsGrid}>
          <div style={{ ...styles.statCard, borderTop: "4px solid #4f46e5" }}>
            <div style={styles.statNum}>{stats.totalBooks || 0}</div>
            <div style={styles.statLabel}>Total Books</div>
          </div>
          <div style={{ ...styles.statCard, borderTop: "4px solid #10b981" }}>
            <div style={styles.statNum}>{stats.totalUsers || 0}</div>
            <div style={styles.statLabel}>Total Users</div>
          </div>
          <div style={{ ...styles.statCard, borderTop: "4px solid #4f46e5" }}>
            <div style={styles.statNum}>{stats.activeBorrowings || 0}</div>
            <div style={styles.statLabel}>Active Borrowings</div>
          </div>
          <div style={{ ...styles.statCard, borderTop: "4px solid #ef4444" }}>
            <div style={styles.statNum}>{stats.overdue || 0}</div>
            <div style={styles.statLabel}>Overdue</div>
          </div>
          <div style={{ ...styles.statCard, borderTop: "4px solid #f59e0b" }}>
            <div style={styles.statNum}>{stats.pending || 0}</div>
            <div style={styles.statLabel}>Pending Requests</div>
          </div>
          <div style={{ ...styles.statCard, borderTop: "4px solid #dc2626" }}>
            <div style={styles.statNum}>{stats.unpaidFines || 0}</div>
            <div style={styles.statLabel}>Unpaid Fines</div>
          </div>
        </div>
      )}

      {/* BOOKS TAB */}
      {activeTab === "books" && (
        <div>
          <button style={styles.btnAdd} onClick={() => { setShowForm(!showForm); setEditBook(null); setForm({ title: "", author: "", isbn: "", category: "", total_copies: "" }); }}>
            + Add New Book
          </button>
          {(showForm || editBook) && (
            <div style={styles.formBox}>
              <h3 style={{ marginBottom: "1rem", color: "#1e293b" }}>{editBook ? "Edit Book" : "Add New Book"}</h3>
              {["title", "author", "isbn", "category", "total_copies"].map(field => (
                <input key={field} style={styles.input}
                  placeholder={field.replace("_", " ").replace(/\b\w/g, l => l.toUpperCase())}
                  value={form[field]} onChange={e => setForm({ ...form, [field]: e.target.value })} />
              ))}
              <div style={{ display: "flex", gap: "0.75rem" }}>
                <button style={styles.btnPrimary} onClick={editBook ? handleEditBook : handleAddBook}>
                  {editBook ? "Update Book" : "Add Book"}
                </button>
                <button style={styles.btnCancel} onClick={() => { setShowForm(false); setEditBook(null); }}>Cancel</button>
              </div>
            </div>
          )}
          <div style={styles.tableWrapper}>
            <table style={styles.table}>
              <thead>
                <tr style={styles.tableHead}>
                  <th style={styles.th}>Title</th>
                  <th style={styles.th}>Author</th>
                  <th style={styles.th}>Category</th>
                  <th style={styles.th}>Available</th>
                  <th style={styles.th}>Actions</th>
                </tr>
              </thead>
              <tbody>
                {books.map(book => (
                  <tr key={book.id} style={{ borderBottom: "1px solid #f0f0f0" }}>
                    <td style={styles.td}>{book.title}</td>
                    <td style={styles.td}>{book.author}</td>
                    <td style={styles.td}>{book.category}</td>
                    <td style={styles.td}>{book.available_copies} / {book.total_copies}</td>
                    <td style={styles.td}>
                      <div style={{ display: "flex", gap: "0.5rem" }}>
                        <button style={styles.btnEdit} onClick={() => startEdit(book)}>Edit</button>
                        <button style={styles.btnDelete} onClick={() => handleDeleteBook(book.id)}>Delete</button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* BORROWINGS TAB */}
      {activeTab === "borrowings" && (
        <div>
          {/* Pending Requests */}
          {pending.length > 0 && (
            <>
              <h3 style={{ ...styles.sectionTitle, color: "#d97706" }}>Pending Requests ({pending.length})</h3>
              <div style={styles.tableWrapper}>
                <table style={styles.table}>
                  <thead>
                    <tr style={{ background: "#f59e0b" }}>
                      <th style={styles.th}>User</th>
                      <th style={styles.th}>Book</th>
                      <th style={styles.th}>Requested On</th>
                      <th style={styles.th}>Actions</th>
                    </tr>
                  </thead>
                  <tbody>
                    {pending.map(b => (
                      <tr key={b.id} style={{ background: "#fffbeb", borderBottom: "1px solid #fde68a" }}>
                        <td style={styles.td}>{b.user_name}</td>
                        <td style={styles.td}>{b.title}</td>
                        <td style={styles.td}>{new Date(b.borrow_date).toLocaleDateString()}</td>
                        <td style={styles.td}>
                          <div style={{ display: "flex", gap: "0.5rem" }}>
                            <button style={styles.btnApprove} onClick={() => handleApprove(b.id)}>Approve</button>
                            <button style={styles.btnReject} onClick={() => handleReject(b.id)}>Reject</button>
                          </div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </>
          )}

          {/* Unpaid Fines */}
          {unpaidFines.length > 0 && (
            <>
              <h3 style={{ ...styles.sectionTitle, color: "#dc2626", marginTop: "1.5rem" }}>Unpaid Fines ({unpaidFines.length})</h3>
              <div style={styles.tableWrapper}>
                <table style={styles.table}>
                  <thead>
                    <tr style={{ background: "#dc2626" }}>
                      <th style={styles.th}>User</th>
                      <th style={styles.th}>Book</th>
                      <th style={styles.th}>Fine Amount</th>
                      <th style={styles.th}>Return Date</th>
                      <th style={styles.th}>Action</th>
                    </tr>
                  </thead>
                  <tbody>
                    {unpaidFines.map(b => (
                      <tr key={b.id} style={{ background: "#fff5f5", borderBottom: "1px solid #fecaca" }}>
                        <td style={styles.td}>{b.user_name}</td>
                        <td style={styles.td}>{b.title}</td>
                        <td style={{ ...styles.td, color: "#dc2626", fontWeight: "700" }}>Rs {b.fine_amount}</td>
                        <td style={styles.td}>{b.return_date ? new Date(b.return_date).toLocaleDateString() : "—"}</td>
                        <td style={styles.td}>
                          <button style={styles.btnMarkPaid} onClick={() => handleMarkPaid(b.id)}>Mark as Paid</button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </>
          )}

          {/* Active Borrowings */}
          <h3 style={{ ...styles.sectionTitle, marginTop: "1.5rem" }}>Active Borrowings ({active.length})</h3>
          <div style={styles.tableWrapper}>
            <table style={styles.table}>
              <thead>
                <tr style={styles.tableHead}>
                  <th style={styles.th}>User</th>
                  <th style={styles.th}>Book</th>
                  <th style={styles.th}>Borrow Date</th>
                  <th style={styles.th}>Due Date</th>
                  <th style={styles.th}>Status</th>
                </tr>
              </thead>
              <tbody>
                {active.map(b => (
                  <tr key={b.id} style={{ background: isOverdue(b.due_date, b.status) ? "#fff5f5" : "white", borderBottom: "1px solid #f0f0f0" }}>
                    <td style={styles.td}>{b.user_name}</td>
                    <td style={styles.td}>{b.title}</td>
                    <td style={styles.td}>{new Date(b.borrow_date).toLocaleDateString()}</td>
                    <td style={{ ...styles.td, color: isOverdue(b.due_date, b.status) ? "#ef4444" : "#444" }}>
                      {new Date(b.due_date).toLocaleDateString()}
                      {isOverdue(b.due_date, b.status) && <span style={styles.overdueBadge}>OVERDUE</span>}
                    </td>
                    <td style={styles.td}><span style={styles.badgeBorrowed}>Borrowed</span></td>
                  </tr>
                ))}
                {active.length === 0 && <tr><td colSpan="5" style={{ ...styles.td, textAlign: "center", color: "#94a3b8" }}>No active borrowings</td></tr>}
              </tbody>
            </table>
          </div>

          {/* History */}
          {history.length > 0 && (
            <>
              <h3 style={{ ...styles.sectionTitle, marginTop: "1.5rem" }}>History</h3>
              <div style={styles.tableWrapper}>
                <table style={styles.table}>
                  <thead>
                    <tr style={styles.tableHead}>
                      <th style={styles.th}>User</th>
                      <th style={styles.th}>Book</th>
                      <th style={styles.th}>Return Date</th>
                      <th style={styles.th}>Fine</th>
                      <th style={styles.th}>Status</th>
                    </tr>
                  </thead>
                  <tbody>
                    {history.map(b => (
                      <tr key={b.id} style={{ borderBottom: "1px solid #f0f0f0" }}>
                        <td style={styles.td}>{b.user_name}</td>
                        <td style={styles.td}>{b.title}</td>
                        <td style={styles.td}>{b.return_date ? new Date(b.return_date).toLocaleDateString() : "—"}</td>
                        <td style={{ ...styles.td, fontWeight: "600" }}>
                          {b.fine_amount > 0
                            ? b.fine_paid
                              ? <span style={{ color: "#10b981" }}>Rs {b.fine_amount} (Paid)</span>
                              : <span style={{ color: "#dc2626" }}>Rs {b.fine_amount} (Unpaid)</span>
                            : <span style={{ color: "#10b981" }}>No Fine</span>}
                        </td>
                        <td style={styles.td}>
                          <span style={b.status === "returned" ? styles.badgeReturned : styles.badgeRejected}>
                            {b.status}
                          </span>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </>
          )}
        </div>
      )}
    </div>
  );
};

const styles = {
  container: { padding: "2rem", maxWidth: "1200px", margin: "0 auto", background: "#f8fafc", minHeight: "100vh" },
  header: { display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: "1.5rem" },
  title: { color: "#1e293b", fontSize: "1.5rem", fontWeight: "700" },
  tabs: { display: "flex", gap: "0.5rem", marginBottom: "1.5rem" },
  tab: { padding: "0.6rem 1.5rem", border: "none", borderRadius: "8px", cursor: "pointer", fontWeight: "600", background: "#e2e8f0", color: "#64748b", fontSize: "0.95rem", position: "relative", display: "flex", alignItems: "center", gap: "0.5rem" },
  tabActive: { background: "#4f46e5", color: "white" },
  badge: { background: "#f59e0b", color: "white", borderRadius: "10px", padding: "0.1rem 0.5rem", fontSize: "0.75rem", fontWeight: "700" },
  badgeRed: { background: "#dc2626", color: "white", borderRadius: "10px", padding: "0.1rem 0.5rem", fontSize: "0.75rem", fontWeight: "700" },
  statsGrid: { display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(160px, 1fr))", gap: "1rem" },
  statCard: { background: "white", borderRadius: "10px", padding: "1.5rem", textAlign: "center", boxShadow: "0 2px 8px rgba(0,0,0,0.07)" },
  statNum: { fontSize: "2.5rem", fontWeight: "800", color: "#1e293b" },
  statLabel: { color: "#64748b", fontSize: "0.9rem", marginTop: "0.25rem" },
  sectionTitle: { color: "#1e293b", fontSize: "1.1rem", fontWeight: "700", marginBottom: "0.75rem" },
  formBox: { background: "white", padding: "1.5rem", borderRadius: "10px", marginBottom: "1.5rem", boxShadow: "0 2px 8px rgba(0,0,0,0.07)" },
  input: { width: "100%", padding: "0.75rem", border: "1.5px solid #e2e8f0", borderRadius: "8px", marginBottom: "0.75rem", fontSize: "0.95rem", boxSizing: "border-box" },
  tableWrapper: { background: "white", borderRadius: "10px", boxShadow: "0 2px 8px rgba(0,0,0,0.07)", overflow: "hidden", marginBottom: "1rem" },
  table: { width: "100%", borderCollapse: "collapse" },
  tableHead: { background: "#4f46e5" },
  th: { padding: "0.75rem 1rem", color: "white", textAlign: "left", fontWeight: "600", fontSize: "0.9rem" },
  td: { padding: "0.75rem 1rem", fontSize: "0.9rem", color: "#374151", borderBottom: "1px solid #f0f0f0" },
  successMsg: { background: "#f0fdf4", border: "1px solid #bbf7d0", color: "#15803d", padding: "0.75rem 1rem", borderRadius: "8px", marginBottom: "1rem" },
  errorMsg: { background: "#fef2f2", border: "1px solid #fecaca", color: "#dc2626", padding: "0.75rem 1rem", borderRadius: "8px", marginBottom: "1rem" },
  btnAdd: { padding: "0.6rem 1.25rem", background: "#10b981", color: "white", border: "none", borderRadius: "8px", cursor: "pointer", fontWeight: "600", marginBottom: "1rem" },
  btnPrimary: { padding: "0.6rem 1.25rem", background: "#4f46e5", color: "white", border: "none", borderRadius: "8px", cursor: "pointer", fontWeight: "600" },
  btnCancel: { padding: "0.6rem 1.25rem", background: "#e2e8f0", color: "#64748b", border: "none", borderRadius: "8px", cursor: "pointer", fontWeight: "600" },
  btnEdit: { padding: "0.35rem 0.75rem", background: "#4f46e5", color: "white", border: "none", borderRadius: "6px", cursor: "pointer", fontSize: "0.85rem" },
  btnDelete: { padding: "0.35rem 0.75rem", background: "#ef4444", color: "white", border: "none", borderRadius: "6px", cursor: "pointer", fontSize: "0.85rem" },
  btnApprove: { padding: "0.35rem 0.75rem", background: "#10b981", color: "white", border: "none", borderRadius: "6px", cursor: "pointer", fontWeight: "600", fontSize: "0.85rem" },
  btnReject: { padding: "0.35rem 0.75rem", background: "#ef4444", color: "white", border: "none", borderRadius: "6px", cursor: "pointer", fontWeight: "600", fontSize: "0.85rem" },
  btnMarkPaid: { padding: "0.35rem 0.75rem", background: "#10b981", color: "white", border: "none", borderRadius: "6px", cursor: "pointer", fontWeight: "600", fontSize: "0.85rem" },
  btnSecondary: { padding: "0.5rem 1rem", background: "#6b7280", color: "white", border: "none", borderRadius: "6px", cursor: "pointer", fontWeight: "500" },
  btnDanger: { padding: "0.5rem 1rem", background: "#ef4444", color: "white", border: "none", borderRadius: "6px", cursor: "pointer", fontWeight: "500" },
  badgeBorrowed: { background: "#e0e7ff", color: "#4f46e5", padding: "0.2rem 0.6rem", borderRadius: "4px", fontSize: "0.8rem", fontWeight: "600" },
  badgeReturned: { background: "#d1fae5", color: "#065f46", padding: "0.2rem 0.6rem", borderRadius: "4px", fontSize: "0.8rem", fontWeight: "600" },
  badgeRejected: { background: "#fee2e2", color: "#dc2626", padding: "0.2rem 0.6rem", borderRadius: "4px", fontSize: "0.8rem", fontWeight: "600" },
  overdueBadge: { background: "#fee2e2", color: "#dc2626", padding: "0.1rem 0.4rem", borderRadius: "4px", fontSize: "0.75rem", fontWeight: "700", marginLeft: "0.4rem" },
};

export default AdminDashboard;