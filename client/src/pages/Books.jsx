import { useState, useEffect } from "react";
import axios from "axios";
import { useAuth } from "../context/AuthContext";
import { useNavigate } from "react-router-dom";

const BookCover = ({ title, author }) => {
  const [coverUrl, setCoverUrl] = useState(null);

  useEffect(() => {
    const fetchCover = async () => {
      try {
        const query = encodeURIComponent(`${title} ${author}`);
        const res = await fetch(`https://www.googleapis.com/books/v1/volumes?q=${query}&maxResults=1`);
        const data = await res.json();
        const image = data.items?.[0]?.volumeInfo?.imageLinks?.thumbnail;
        if (image) { setCoverUrl(image.replace("http://", "https://")); return; }
      } catch {}
      try {
        const query = encodeURIComponent(`${title} ${author}`);
        const res = await fetch(`https://openlibrary.org/search.json?q=${query}&limit=1`);
        const data = await res.json();
        const coverId = data.docs?.[0]?.cover_i;
        if (coverId) setCoverUrl(`https://covers.openlibrary.org/b/id/${coverId}-M.jpg`);
      } catch { setCoverUrl(null); }
    };
    fetchCover();
  }, [title, author]);

  return (
    <div style={styles.coverWrapper}>
      {coverUrl ? (
        <img src={coverUrl} alt={title} style={styles.coverImg} onError={(e) => { e.target.style.display = "none"; }} />
      ) : (
        <div style={styles.coverPlaceholder}>
          <span style={{ fontSize: "2.5rem" }}>📚</span>
          <span style={{ fontSize: "0.75rem", color: "#94a3b8", marginTop: "0.5rem", textAlign: "center", padding: "0 0.5rem" }}>{title}</span>
        </div>
      )}
    </div>
  );
};

const BookModal = ({ book, token, onClose }) => {
  const [borrowings, setBorrowings] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const fetchBorrowings = async () => {
      try {
        const res = await axios.get("http://localhost:5000/api/borrowings/all", {
          headers: { Authorization: `Bearer ${token}` },
        });
        const bookBorrowings = res.data.filter(b => b.title === book.title);
        setBorrowings(bookBorrowings);
      } catch {}
      setLoading(false);
    };
    fetchBorrowings();
  }, [book, token]);

  return (
    <div style={styles.modalOverlay} onClick={onClose}>
      <div style={styles.modalBox} onClick={(e) => e.stopPropagation()}>
        <div style={styles.modalHeader}>
          <h3 style={styles.modalTitle}>📖 {book.title}</h3>
          <button style={styles.closeBtn} onClick={onClose}>✕</button>
        </div>
        <div style={styles.modalBody}>
          <p><strong>Author:</strong> {book.author}</p>
          <p><strong>Category:</strong> {book.category || "—"}</p>
          <p><strong>ISBN:</strong> {book.isbn || "—"}</p>
          <p><strong>Total Copies:</strong> {book.total_copies}</p>
          <p><strong>Available:</strong> {book.available_copies}</p>
          <p><strong>Borrowed:</strong> {book.total_copies - book.available_copies}</p>
          <hr style={{ margin: "1rem 0", border: "none", borderTop: "1px solid #e2e8f0" }} />
          <h4 style={{ marginBottom: "0.75rem", color: "#1e293b" }}>👥 Borrowing History</h4>
          {loading ? <p style={{ color: "#94a3b8" }}>Loading...</p> : borrowings.length === 0 ? (
            <p style={{ color: "#94a3b8" }}>No one has borrowed this book yet.</p>
          ) : (
            <table style={styles.modalTable}>
              <thead>
                <tr style={{ background: "#4f46e5" }}>
                  <th style={styles.mth}>User</th>
                  <th style={styles.mth}>Borrow Date</th>
                  <th style={styles.mth}>Due Date</th>
                  <th style={styles.mth}>Status</th>
                </tr>
              </thead>
              <tbody>
                {borrowings.map((b) => (
                  <tr key={b.id} style={{ borderBottom: "1px solid #f0f0f0" }}>
                    <td style={styles.mtd}>{b.user_name}</td>
                    <td style={styles.mtd}>{new Date(b.borrow_date).toLocaleDateString()}</td>
                    <td style={{ ...styles.mtd, color: b.status === "borrowed" && new Date(b.due_date) < new Date() ? "#ef4444" : "#444" }}>
                      {new Date(b.due_date).toLocaleDateString()}
                    </td>
                    <td style={styles.mtd}>
                      <span style={b.status === "borrowed" ? styles.badgeBorrowed : styles.badgeReturned}>
                        {b.status}
                      </span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>
      </div>
    </div>
  );
};

const Books = () => {
  const [books, setBooks] = useState([]);
  const [search, setSearch] = useState("");
  const [message, setMessage] = useState("");
  const [messageType, setMessageType] = useState("success");
  const [selectedBook, setSelectedBook] = useState(null);
  const { token, user, logout } = useAuth();
  const navigate = useNavigate();

  const fetchBooks = async () => {
    try {
      const res = await axios.get(`http://localhost:5000/api/books${search ? `?search=${search}` : ""}`);
      setBooks(res.data);
    } catch (err) { console.error(err); }
  };

  useEffect(() => { fetchBooks(); }, []);

  const showMessage = (msg, type = "success") => {
    setMessage(msg); setMessageType(type);
    setTimeout(() => setMessage(""), 3000);
  };

  const handleBorrow = async (book_id) => {
    try {
      await axios.post("http://localhost:5000/api/borrowings/borrow", { book_id }, { headers: { Authorization: `Bearer ${token}` } });
      showMessage("Book borrowed successfully! 🎉");
      fetchBooks();
    } catch (err) { showMessage(err.response?.data?.error || "Failed to borrow", "error"); }
  };

  const handleLogout = () => { logout(); navigate("/login"); };

  return (
    <div style={styles.container}>
      <div style={styles.header}>
        <div style={styles.headerLeft}>
          <span style={styles.logoIcon}>📖</span>
          <h2 style={styles.title}>Library Books</h2>
        </div>
        <div style={styles.headerRight}>
          <span style={styles.welcome}>Hello, {user?.name} 👋</span>

          {/* ADMIN ONLY buttons */}
          {user?.role === "admin" && (
            <button onClick={() => navigate("/admin")} style={styles.btnAdmin}>🛠️ Admin Dashboard</button>
          )}

          {/* USER ONLY buttons */}
          {user?.role !== "admin" && (
            <button onClick={() => navigate("/my-borrowings")} style={styles.btnSecondary}>My Borrowings</button>
          )}

          <button onClick={handleLogout} style={styles.btnDanger}>Logout</button>
        </div>
      </div>

      {message && (
        <div style={messageType === "success" ? styles.successMsg : styles.errorMsg}>
          {messageType === "success" ? "✅" : "⚠️"} {message}
        </div>
      )}

      <div style={styles.searchBar}>
        <input
          style={styles.input}
          type="text"
          placeholder="🔍 Search by title or author..."
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          onKeyDown={(e) => e.key === "Enter" && fetchBooks()}
        />
        <button style={styles.btnPrimary} onClick={fetchBooks}>Search</button>
      </div>

      <div style={styles.grid}>
        {books.map((book) => (
          <div
            key={book.id}
            style={{ ...styles.card, cursor: user?.role === "admin" ? "pointer" : "default" }}
            onClick={() => user?.role === "admin" && setSelectedBook(book)}
          >
            <BookCover title={book.title} author={book.author} />
            <div style={styles.cardBody}>
              <h3 style={styles.bookTitle}>{book.title}</h3>
              <p style={styles.bookAuthor}>✍️ {book.author}</p>
              <p style={styles.bookCategory}>📂 {book.category || "Uncategorized"}</p>
              <div style={styles.availabilityRow}>
                <span style={book.available_copies > 0 ? styles.availableBadge : styles.unavailableBadge}>
                  {book.available_copies > 0 ? `${book.available_copies} Available` : "Unavailable"}
                </span>
                <span style={styles.totalCopies}>/ {book.total_copies} total</span>
              </div>

              {user?.role === "admin" ? (
                <button style={styles.btnViewDetails}>View Details</button>
              ) : (
                <button
                  style={book.available_copies > 0 ? styles.btnBorrow : styles.btnDisabled}
                  disabled={book.available_copies === 0}
                  onClick={(e) => { e.stopPropagation(); handleBorrow(book.id); }}
                >
                  {book.available_copies > 0 ? "Borrow" : "Unavailable"}
                </button>
              )}
            </div>
          </div>
        ))}
        {books.length === 0 && (
          <div style={styles.emptyState}>
            <p style={{ fontSize: "3rem" }}>📭</p>
            <p style={{ color: "#64748b" }}>No books found.</p>
          </div>
        )}
      </div>

      {selectedBook && (
        <BookModal book={selectedBook} token={token} onClose={() => setSelectedBook(null)} />
      )}
    </div>
  );
};

const styles = {
  container: { padding: "2rem", maxWidth: "1200px", margin: "0 auto", background: "#f8fafc", minHeight: "100vh" },
  header: { display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: "1.5rem", flexWrap: "wrap", gap: "1rem" },
  headerLeft: { display: "flex", alignItems: "center", gap: "0.75rem" },
  logoIcon: { fontSize: "1.8rem" },
  headerRight: { display: "flex", gap: "0.75rem", alignItems: "center", flexWrap: "wrap" },
  title: { color: "#1e293b", fontSize: "1.5rem", fontWeight: "700" },
  welcome: { color: "#64748b", fontSize: "0.9rem" },
  searchBar: { display: "flex", gap: "1rem", marginBottom: "2rem" },
  input: { flex: 1, padding: "0.75rem 1rem", border: "1.5px solid #e2e8f0", borderRadius: "8px", fontSize: "1rem", background: "white" },
  grid: { display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(220px, 1fr))", gap: "1.5rem" },
  card: { background: "white", borderRadius: "12px", boxShadow: "0 2px 12px rgba(0,0,0,0.08)", overflow: "hidden", transition: "box-shadow 0.2s" },
  coverWrapper: { width: "100%", height: "200px", background: "#f1f5f9", display: "flex", alignItems: "center", justifyContent: "center", overflow: "hidden" },
  coverImg: { width: "100%", height: "100%", objectFit: "cover" },
  coverPlaceholder: { display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", height: "100%" },
  cardBody: { padding: "1rem" },
  bookTitle: { color: "#1e293b", fontWeight: "700", fontSize: "0.95rem", marginBottom: "0.4rem", lineHeight: "1.3" },
  bookAuthor: { color: "#64748b", fontSize: "0.85rem", margin: "0.2rem 0" },
  bookCategory: { color: "#64748b", fontSize: "0.85rem", margin: "0.2rem 0 0.75rem 0" },
  availabilityRow: { display: "flex", alignItems: "center", gap: "0.5rem", marginBottom: "0.75rem" },
  availableBadge: { background: "#d1fae5", color: "#065f46", padding: "0.2rem 0.6rem", borderRadius: "4px", fontSize: "0.8rem", fontWeight: "600" },
  unavailableBadge: { background: "#fee2e2", color: "#b91c1c", padding: "0.2rem 0.6rem", borderRadius: "4px", fontSize: "0.8rem", fontWeight: "600" },
  totalCopies: { color: "#94a3b8", fontSize: "0.8rem" },
  emptyState: { textAlign: "center", padding: "4rem", gridColumn: "1/-1" },
  successMsg: { background: "#f0fdf4", border: "1px solid #bbf7d0", color: "#15803d", padding: "0.75rem 1rem", borderRadius: "8px", marginBottom: "1rem" },
  errorMsg: { background: "#fef2f2", border: "1px solid #fecaca", color: "#dc2626", padding: "0.75rem 1rem", borderRadius: "8px", marginBottom: "1rem" },
  btnPrimary: { padding: "0.75rem 1.5rem", background: "#4f46e5", color: "white", border: "none", borderRadius: "8px", cursor: "pointer", fontWeight: "600" },
  btnBorrow: { width: "100%", padding: "0.6rem", background: "#4f46e5", color: "white", border: "none", borderRadius: "8px", cursor: "pointer", fontWeight: "600", fontSize: "0.9rem" },
  btnViewDetails: { width: "100%", padding: "0.6rem", background: "#f1f5f9", color: "#4f46e5", border: "1.5px solid #4f46e5", borderRadius: "8px", cursor: "pointer", fontWeight: "600", fontSize: "0.9rem" },
  btnDisabled: { width: "100%", padding: "0.6rem", background: "#e2e8f0", color: "#94a3b8", border: "none", borderRadius: "8px", fontSize: "0.9rem" },
  btnSecondary: { padding: "0.5rem 1rem", background: "#6b7280", color: "white", border: "none", borderRadius: "6px", cursor: "pointer", fontWeight: "500" },
  btnAdmin: { padding: "0.5rem 1rem", background: "#7c3aed", color: "white", border: "none", borderRadius: "6px", cursor: "pointer", fontWeight: "500" },
  btnDanger: { padding: "0.5rem 1rem", background: "#ef4444", color: "white", border: "none", borderRadius: "6px", cursor: "pointer", fontWeight: "500" },
  modalOverlay: { position: "fixed", top: 0, left: 0, width: "100vw", height: "100vh", background: "rgba(0,0,0,0.5)", display: "flex", alignItems: "center", justifyContent: "center", zIndex: 1000 },
  modalBox: { background: "white", borderRadius: "12px", width: "90%", maxWidth: "600px", maxHeight: "80vh", overflow: "hidden", display: "flex", flexDirection: "column" },
  modalHeader: { display: "flex", justifyContent: "space-between", alignItems: "center", padding: "1.25rem 1.5rem", borderBottom: "1px solid #e2e8f0", background: "#4f46e5" },
  modalTitle: { color: "white", fontWeight: "700", fontSize: "1.1rem", margin: 0 },
  closeBtn: { background: "rgba(255,255,255,0.2)", border: "none", color: "white", fontSize: "1rem", cursor: "pointer", borderRadius: "4px", padding: "0.25rem 0.5rem" },
  modalBody: { padding: "1.5rem", overflowY: "auto" },
  modalTable: { width: "100%", borderCollapse: "collapse", fontSize: "0.85rem" },
  mth: { padding: "0.6rem 0.75rem", color: "white", textAlign: "left", fontWeight: "600" },
  mtd: { padding: "0.6rem 0.75rem", color: "#444", borderBottom: "1px solid #f0f0f0" },
  badgeBorrowed: { background: "#fef3c7", color: "#d97706", padding: "0.2rem 0.5rem", borderRadius: "4px", fontSize: "0.8rem", fontWeight: "600" },
  badgeReturned: { background: "#d1fae5", color: "#065f46", padding: "0.2rem 0.5rem", borderRadius: "4px", fontSize: "0.8rem", fontWeight: "600" },
};

export default Books;