import { useState, useEffect } from "react";
import axios from "axios";
import { useAuth } from "../context/AuthContext";
import { useNavigate } from "react-router-dom";

const MyBorrowings = () => {
  const [borrowings, setBorrowings] = useState([]);
  const [message, setMessage] = useState("");
  const [messageType, setMessageType] = useState("success");
  const { token } = useAuth();
  const navigate = useNavigate();

  const fetchBorrowings = async () => {
    try {
      const res = await axios.get("http://localhost:5000/api/borrowings/my", {
        headers: { Authorization: `Bearer ${token}` },
      });
      setBorrowings(res.data);
    } catch (err) { console.error(err); }
  };

  useEffect(() => { fetchBorrowings(); }, []);

  const showMessage = (msg, type = "success") => {
    setMessage(msg); setMessageType(type);
    setTimeout(() => setMessage(""), 5000);
  };

  const handleReturn = async (id) => {
    try {
      const res = await axios.post(`http://localhost:5000/api/borrowings/return/${id}`, {}, {
        headers: { Authorization: `Bearer ${token}` },
      });
      const fine = res.data.fine;
      if (fine > 0) {
        showMessage(`Book returned! Fine: Rs ${fine} (${Math.ceil(fine / 5)} days overdue) — Please pay at the library counter.`, "warning");
      } else {
        showMessage("Book returned successfully! No fine.");
      }
      fetchBorrowings();
    } catch (err) { showMessage(err.response?.data?.error || "Failed to return", "error"); }
  };

  const handleExtend = async (id) => {
    try {
      await axios.post(`http://localhost:5000/api/borrowings/extend/${id}`, {}, {
        headers: { Authorization: `Bearer ${token}` },
      });
      showMessage("Deadline extended by 7 days!");
      fetchBorrowings();
    } catch (err) { showMessage(err.response?.data?.error || "Failed to extend", "error"); }
  };

  const handleCancel = async (id) => {
    try {
      await axios.post(`http://localhost:5000/api/borrowings/cancel/${id}`, {}, {
        headers: { Authorization: `Bearer ${token}` },
      });
      showMessage("Borrow request cancelled!");
      fetchBorrowings();
    } catch (err) { showMessage(err.response?.data?.error || "Failed to cancel", "error"); }
  };

  const isOverdue = (due_date, status) => status === "borrowed" && new Date(due_date) < new Date();

  const pending = borrowings.filter(b => b.status === "pending");
  const current = borrowings.filter(b => b.status === "borrowed");
  const returned = borrowings.filter(b => b.status === "returned");
  const rejected = borrowings.filter(b => b.status === "rejected");
  const unpaidFines = returned.filter(b => b.fine_amount > 0 && !b.fine_paid);

  return (
    <div style={styles.container}>
      <div style={styles.header}>
        <h2 style={styles.title}>My Borrowings</h2>
        <button onClick={() => navigate("/books")} style={styles.btnBack}>Back to Books</button>
      </div>

      {/* Unpaid Fine Warning */}
      {unpaidFines.length > 0 && (
        <div style={styles.fineWarning}>
          <strong>⚠️ You have unpaid fines!</strong> You cannot borrow new books until all fines are paid at the library counter.
          <ul style={{ margin: "0.5rem 0 0 1rem", padding: 0 }}>
            {unpaidFines.map(b => (
              <li key={b.id}>{b.title} — <strong>Rs {b.fine_amount}</strong></li>
            ))}
          </ul>
        </div>
      )}

      {message && (
        <div style={messageType === "success" ? styles.successMsg : messageType === "warning" ? styles.warningMsg : styles.errorMsg}>
          {message}
        </div>
      )}

      {/* Summary Cards */}
      <div style={styles.cardGrid}>
        <div style={styles.statCard}>
          <div style={styles.statNumber}>{borrowings.length}</div>
          <div style={styles.statLabel}>Total</div>
        </div>
        <div style={{ ...styles.statCard, borderTop: "4px solid #f59e0b" }}>
          <div style={styles.statNumber}>{pending.length}</div>
          <div style={styles.statLabel}>Pending</div>
        </div>
        <div style={{ ...styles.statCard, borderTop: "4px solid #4f46e5" }}>
          <div style={styles.statNumber}>{current.length}</div>
          <div style={styles.statLabel}>Borrowed</div>
        </div>
        <div style={{ ...styles.statCard, borderTop: "4px solid #10b981" }}>
          <div style={styles.statNumber}>{returned.length}</div>
          <div style={styles.statLabel}>Returned</div>
        </div>
        <div style={{ ...styles.statCard, borderTop: "4px solid #ef4444" }}>
          <div style={styles.statNumber}>{borrowings.filter(b => isOverdue(b.due_date, b.status)).length}</div>
          <div style={styles.statLabel}>Overdue</div>
        </div>
      </div>

      <div style={styles.infoBox}>
        <strong>Fine Policy:</strong> Rs 5 per day after due date. Pay fines at the library counter. Deadline can be extended by 7 days (once only).
      </div>

      {/* Pending Requests */}
      {pending.length > 0 && (
        <>
          <h3 style={styles.sectionTitle}>Pending Approval</h3>
          <div style={styles.tableWrapper}>
            <table style={styles.table}>
              <thead>
                <tr style={{ background: "#f59e0b" }}>
                  <th style={styles.th}>Title</th>
                  <th style={styles.th}>Author</th>
                  <th style={styles.th}>Requested On</th>
                  <th style={styles.th}>Status</th>
                  <th style={styles.th}>Action</th>
                </tr>
              </thead>
              <tbody>
                {pending.map((b) => (
                  <tr key={b.id} style={{ background: "#fffbeb" }}>
                    <td style={styles.td}>{b.title}</td>
                    <td style={styles.td}>{b.author}</td>
                    <td style={styles.td}>{new Date(b.borrow_date).toLocaleDateString()}</td>
                    <td style={styles.td}><span style={styles.badgePending}>Pending Approval</span></td>
                    <td style={styles.td}>
                      <button style={styles.btnCancel} onClick={() => handleCancel(b.id)}>Cancel Request</button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </>
      )}

      {/* Currently Borrowed */}
      <h3 style={{ ...styles.sectionTitle, marginTop: "1.5rem" }}>Currently Borrowed</h3>
      {current.length === 0 ? (
        <div style={styles.emptyState}>
          No books currently borrowed. <span style={{ cursor: "pointer", color: "#4f46e5" }} onClick={() => navigate("/books")}>Browse Books</span>
        </div>
      ) : (
        <div style={styles.tableWrapper}>
          <table style={styles.table}>
            <thead>
              <tr style={styles.tableHead}>
                <th style={styles.th}>Title</th>
                <th style={styles.th}>Author</th>
                <th style={styles.th}>Borrow Date</th>
                <th style={styles.th}>Due Date</th>
                <th style={styles.th}>Status</th>
                <th style={styles.th}>Actions</th>
              </tr>
            </thead>
            <tbody>
              {current.map((b) => (
                <tr key={b.id} style={{ background: isOverdue(b.due_date, b.status) ? "#fff5f5" : "white" }}>
                  <td style={styles.td}>{b.title}</td>
                  <td style={styles.td}>{b.author}</td>
                  <td style={styles.td}>{new Date(b.borrow_date).toLocaleDateString()}</td>
                  <td style={{ ...styles.td, color: isOverdue(b.due_date, b.status) ? "#ef4444" : "#444", fontWeight: isOverdue(b.due_date, b.status) ? "700" : "400" }}>
                    {new Date(b.due_date).toLocaleDateString()}
                    {isOverdue(b.due_date, b.status) && <span style={styles.overdueBadge}>OVERDUE</span>}
                    {b.extended && <span style={styles.extendedBadge}>Extended</span>}
                  </td>
                  <td style={styles.td}><span style={styles.badgeBorrowed}>Borrowed</span></td>
                  <td style={styles.td}>
                    <div style={{ display: "flex", gap: "0.5rem", flexWrap: "wrap" }}>
                      <button style={styles.btnReturn} onClick={() => handleReturn(b.id)}>Return</button>
                      {!b.extended && (
                        <button style={styles.btnExtend} onClick={() => handleExtend(b.id)}>+7 Days</button>
                      )}
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {/* Returned Books */}
      {returned.length > 0 && (
        <>
          <h3 style={{ ...styles.sectionTitle, marginTop: "2rem" }}>Returned Books</h3>
          <div style={styles.tableWrapper}>
            <table style={styles.table}>
              <thead>
                <tr style={styles.tableHead}>
                  <th style={styles.th}>Title</th>
                  <th style={styles.th}>Author</th>
                  <th style={styles.th}>Borrow Date</th>
                  <th style={styles.th}>Return Date</th>
                  <th style={styles.th}>Fine</th>
                  <th style={styles.th}>Status</th>
                </tr>
              </thead>
              <tbody>
                {returned.map((b) => (
                  <tr key={b.id} style={{ background: b.fine_amount > 0 && !b.fine_paid ? "#fff5f5" : "white" }}>
                    <td style={styles.td}>{b.title}</td>
                    <td style={styles.td}>{b.author}</td>
                    <td style={styles.td}>{new Date(b.borrow_date).toLocaleDateString()}</td>
                    <td style={styles.td}>{b.return_date ? new Date(b.return_date).toLocaleDateString() : "—"}</td>
                    <td style={{ ...styles.td, fontWeight: "600" }}>
                      {b.fine_amount > 0 ? (
                        b.fine_paid
                          ? <span style={{ color: "#10b981" }}>Rs {b.fine_amount} (Paid)</span>
                          : <span style={{ color: "#dc2626" }}>Rs {b.fine_amount} — Pay at counter</span>
                      ) : (
                        <span style={{ color: "#10b981" }}>No Fine</span>
                      )}
                    </td>
                    <td style={styles.td}><span style={styles.badgeReturned}>Returned</span></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </>
      )}

      {/* Rejected */}
      {rejected.length > 0 && (
        <>
          <h3 style={{ ...styles.sectionTitle, marginTop: "2rem" }}>Rejected Requests</h3>
          <div style={styles.tableWrapper}>
            <table style={styles.table}>
              <thead>
                <tr style={{ background: "#ef4444" }}>
                  <th style={styles.th}>Title</th>
                  <th style={styles.th}>Author</th>
                  <th style={styles.th}>Requested On</th>
                  <th style={styles.th}>Status</th>
                </tr>
              </thead>
              <tbody>
                {rejected.map((b) => (
                  <tr key={b.id} style={{ background: "#fff5f5" }}>
                    <td style={styles.td}>{b.title}</td>
                    <td style={styles.td}>{b.author}</td>
                    <td style={styles.td}>{new Date(b.borrow_date).toLocaleDateString()}</td>
                    <td style={styles.td}><span style={styles.badgeRejected}>Rejected</span></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </>
      )}
    </div>
  );
};

const styles = {
  container: { padding: "2rem", maxWidth: "1100px", margin: "0 auto", background: "#f8fafc", minHeight: "100vh" },
  header: { display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: "1.5rem" },
  title: { color: "#1e293b", fontSize: "1.5rem", fontWeight: "700" },
  fineWarning: { background: "#fef2f2", border: "2px solid #fca5a5", color: "#dc2626", padding: "1rem 1.25rem", borderRadius: "10px", marginBottom: "1.25rem", fontSize: "0.95rem" },
  cardGrid: { display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(140px, 1fr))", gap: "1rem", marginBottom: "1.5rem" },
  statCard: { background: "white", borderRadius: "10px", padding: "1.25rem", textAlign: "center", boxShadow: "0 2px 8px rgba(0,0,0,0.07)", borderTop: "4px solid #4f46e5" },
  statNumber: { fontSize: "2rem", fontWeight: "800", color: "#1e293b" },
  statLabel: { color: "#64748b", fontSize: "0.85rem", marginTop: "0.25rem" },
  infoBox: { background: "#eff6ff", border: "1px solid #bfdbfe", color: "#1e40af", padding: "0.75rem 1rem", borderRadius: "8px", marginBottom: "1.5rem", fontSize: "0.9rem" },
  sectionTitle: { color: "#1e293b", fontSize: "1.1rem", fontWeight: "700", marginBottom: "0.75rem" },
  tableWrapper: { background: "white", borderRadius: "10px", boxShadow: "0 2px 8px rgba(0,0,0,0.07)", overflow: "hidden" },
  table: { width: "100%", borderCollapse: "collapse" },
  tableHead: { background: "#4f46e5" },
  th: { padding: "0.75rem 1rem", color: "white", textAlign: "left", fontWeight: "600", fontSize: "0.9rem" },
  td: { padding: "0.75rem 1rem", borderBottom: "1px solid #f0f0f0", fontSize: "0.9rem", color: "#374151" },
  emptyState: { background: "white", padding: "2rem", borderRadius: "10px", textAlign: "center", color: "#64748b" },
  successMsg: { background: "#f0fdf4", border: "1px solid #bbf7d0", color: "#15803d", padding: "0.75rem 1rem", borderRadius: "8px", marginBottom: "1rem" },
  warningMsg: { background: "#fffbeb", border: "1px solid #fde68a", color: "#d97706", padding: "0.75rem 1rem", borderRadius: "8px", marginBottom: "1rem" },
  errorMsg: { background: "#fef2f2", border: "1px solid #fecaca", color: "#dc2626", padding: "0.75rem 1rem", borderRadius: "8px", marginBottom: "1rem" },
  btnBack: { padding: "0.5rem 1rem", background: "#6b7280", color: "white", border: "none", borderRadius: "6px", cursor: "pointer", fontWeight: "500" },
  btnReturn: { padding: "0.4rem 0.9rem", background: "#10b981", color: "white", border: "none", borderRadius: "6px", cursor: "pointer", fontWeight: "600", fontSize: "0.85rem" },
  btnExtend: { padding: "0.4rem 0.9rem", background: "#f59e0b", color: "white", border: "none", borderRadius: "6px", cursor: "pointer", fontWeight: "600", fontSize: "0.85rem" },
  btnCancel: { padding: "0.4rem 0.9rem", background: "#ef4444", color: "white", border: "none", borderRadius: "6px", cursor: "pointer", fontWeight: "600", fontSize: "0.85rem" },
  badgePending: { background: "#fef3c7", color: "#d97706", padding: "0.2rem 0.6rem", borderRadius: "4px", fontSize: "0.8rem", fontWeight: "600" },
  badgeBorrowed: { background: "#e0e7ff", color: "#4f46e5", padding: "0.2rem 0.6rem", borderRadius: "4px", fontSize: "0.8rem", fontWeight: "600" },
  badgeReturned: { background: "#d1fae5", color: "#065f46", padding: "0.2rem 0.6rem", borderRadius: "4px", fontSize: "0.8rem", fontWeight: "600" },
  badgeRejected: { background: "#fee2e2", color: "#dc2626", padding: "0.2rem 0.6rem", borderRadius: "4px", fontSize: "0.8rem", fontWeight: "600" },
  overdueBadge: { background: "#fee2e2", color: "#dc2626", padding: "0.1rem 0.4rem", borderRadius: "4px", fontSize: "0.75rem", fontWeight: "700", marginLeft: "0.4rem" },
  extendedBadge: { background: "#e0e7ff", color: "#4f46e5", padding: "0.1rem 0.4rem", borderRadius: "4px", fontSize: "0.75rem", fontWeight: "700", marginLeft: "0.4rem" },
};

export default MyBorrowings;