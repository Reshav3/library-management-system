import express from "express";
import pool from "../db.js";
import auth from "../middleware/auth.js";

const router = express.Router();

// Borrow a book (creates pending request)
router.post("/borrow", auth, async (req, res) => {
  const { book_id } = req.body;
  const user_id = req.user.id;
  try {
    // Check if user has any unpaid fines
    const unpaidFines = await pool.query(
      "SELECT * FROM borrowings WHERE user_id = $1 AND fine_amount > 0 AND fine_paid = FALSE AND status = 'returned'",
      [user_id]
    );
    if (unpaidFines.rows.length > 0) {
      return res.status(400).json({ error: "You have unpaid fines. Please pay at the library counter before borrowing." });
    }

    const existing = await pool.query(
      "SELECT * FROM borrowings WHERE user_id = $1 AND book_id = $2 AND status IN ('borrowed', 'pending')",
      [user_id, book_id]
    );
    if (existing.rows.length > 0) {
      return res.status(400).json({ error: "You already have a pending or active request for this book" });
    }
    const book = await pool.query("SELECT * FROM books WHERE id = $1", [book_id]);
    if (book.rows[0].available_copies <= 0) {
      return res.status(400).json({ error: "No copies available" });
    }
    const due_date = new Date();
    due_date.setDate(due_date.getDate() + 14);
    await pool.query(
      "INSERT INTO borrowings (user_id, book_id, borrow_date, due_date, status) VALUES ($1, $2, NOW(), $3, 'pending')",
      [user_id, book_id, due_date]
    );
    res.json({ message: "Borrow request sent! Waiting for admin approval." });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// Cancel a pending request (user only)
router.post("/cancel/:id", auth, async (req, res) => {
  const borrowing_id = req.params.id;
  const user_id = req.user.id;
  try {
    const borrowing = await pool.query("SELECT * FROM borrowings WHERE id = $1 AND user_id = $2", [borrowing_id, user_id]);
    if (borrowing.rows.length === 0) return res.status(404).json({ error: "Request not found" });
    if (borrowing.rows[0].status !== "pending") return res.status(400).json({ error: "Only pending requests can be cancelled" });
    await pool.query("DELETE FROM borrowings WHERE id = $1", [borrowing_id]);
    res.json({ message: "Borrow request cancelled!" });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// Approve borrowing (admin only)
router.post("/approve/:id", auth, async (req, res) => {
  if (req.user.role !== "admin") return res.status(403).json({ error: "Access denied" });
  try {
    const borrowing = await pool.query("SELECT * FROM borrowings WHERE id = $1", [req.params.id]);
    if (borrowing.rows.length === 0) return res.status(404).json({ error: "Borrowing not found" });
    const b = borrowing.rows[0];
    if (b.status !== "pending") return res.status(400).json({ error: "Request is not pending" });
    await pool.query("UPDATE borrowings SET status = 'borrowed' WHERE id = $1", [req.params.id]);
    await pool.query("UPDATE books SET available_copies = available_copies - 1 WHERE id = $1", [b.book_id]);
    res.json({ message: "Borrowing approved!" });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// Reject borrowing (admin only)
router.post("/reject/:id", auth, async (req, res) => {
  if (req.user.role !== "admin") return res.status(403).json({ error: "Access denied" });
  try {
    const borrowing = await pool.query("SELECT * FROM borrowings WHERE id = $1", [req.params.id]);
    if (borrowing.rows.length === 0) return res.status(404).json({ error: "Borrowing not found" });
    if (borrowing.rows[0].status !== "pending") return res.status(400).json({ error: "Request is not pending" });
    await pool.query("UPDATE borrowings SET status = 'rejected' WHERE id = $1", [req.params.id]);
    res.json({ message: "Borrowing rejected!" });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// Mark fine as paid (admin only)
router.post("/mark-paid/:id", auth, async (req, res) => {
  if (req.user.role !== "admin") return res.status(403).json({ error: "Access denied" });
  try {
    const borrowing = await pool.query("SELECT * FROM borrowings WHERE id = $1", [req.params.id]);
    if (borrowing.rows.length === 0) return res.status(404).json({ error: "Borrowing not found" });
    await pool.query("UPDATE borrowings SET fine_paid = TRUE WHERE id = $1", [req.params.id]);
    res.json({ message: "Fine marked as paid!" });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// Return a book
router.post("/return/:id", auth, async (req, res) => {
  const borrowing_id = req.params.id;
  try {
    const borrowing = await pool.query("SELECT * FROM borrowings WHERE id = $1", [borrowing_id]);
    if (borrowing.rows.length === 0) return res.status(404).json({ error: "Borrowing not found" });
    const b = borrowing.rows[0];
    let fine = 0;
    const now = new Date();
    const due = new Date(b.due_date);
    if (now > due) {
      const daysOverdue = Math.ceil((now - due) / (1000 * 60 * 60 * 24));
      fine = daysOverdue * 5;
    }
    await pool.query(
      "UPDATE borrowings SET status = 'returned', return_date = NOW(), fine_amount = $1, fine_paid = $2 WHERE id = $3",
      [fine, fine === 0, borrowing_id]
    );
    await pool.query("UPDATE books SET available_copies = available_copies + 1 WHERE id = $1", [b.book_id]);
    res.json({ message: "Book returned successfully", fine });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// Extend deadline (7 more days, once only)
router.post("/extend/:id", auth, async (req, res) => {
  const borrowing_id = req.params.id;
  try {
    const borrowing = await pool.query("SELECT * FROM borrowings WHERE id = $1", [borrowing_id]);
    if (borrowing.rows.length === 0) return res.status(404).json({ error: "Borrowing not found" });
    const b = borrowing.rows[0];
    if (b.extended) return res.status(400).json({ error: "You can only extend the deadline once" });
    if (b.status !== "borrowed") return res.status(400).json({ error: "Book is not currently borrowed" });
    const newDueDate = new Date(b.due_date);
    newDueDate.setDate(newDueDate.getDate() + 7);
    await pool.query(
      "UPDATE borrowings SET due_date = $1, extended = TRUE WHERE id = $2",
      [newDueDate, borrowing_id]
    );
    res.json({ message: "Deadline extended by 7 days" });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// Get user's borrowings
router.get("/my", auth, async (req, res) => {
  try {
    const result = await pool.query(
      `SELECT b.*, bk.title, bk.author FROM borrowings b
       JOIN books bk ON b.book_id = bk.id
       WHERE b.user_id = $1 ORDER BY b.borrow_date DESC`,
      [req.user.id]
    );
    res.json(result.rows);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// Get all borrowings (admin only)
router.get("/all", auth, async (req, res) => {
  if (req.user.role !== "admin") return res.status(403).json({ error: "Access denied" });
  try {
    const result = await pool.query(
      `SELECT b.*, bk.title, bk.author, u.name as user_name FROM borrowings b
       JOIN books bk ON b.book_id = bk.id
       JOIN users u ON b.user_id = u.id
       ORDER BY b.borrow_date DESC`
    );
    res.json(result.rows);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// Stats (admin only)
router.get("/stats", auth, async (req, res) => {
  if (req.user.role !== "admin") return res.status(403).json({ error: "Access denied" });
  try {
    const totalBooks = await pool.query("SELECT COUNT(*) FROM books");
    const totalUsers = await pool.query("SELECT COUNT(*) FROM users");
    const activeBorrowings = await pool.query("SELECT COUNT(*) FROM borrowings WHERE status = 'borrowed'");
    const overdue = await pool.query("SELECT COUNT(*) FROM borrowings WHERE status = 'borrowed' AND due_date < NOW()");
    const pending = await pool.query("SELECT COUNT(*) FROM borrowings WHERE status = 'pending'");
    const unpaidFines = await pool.query("SELECT COUNT(*) FROM borrowings WHERE fine_amount > 0 AND fine_paid = FALSE AND status = 'returned'");
    res.json({
      totalBooks: totalBooks.rows[0].count,
      totalUsers: totalUsers.rows[0].count,
      activeBorrowings: activeBorrowings.rows[0].count,
      overdue: overdue.rows[0].count,
      pending: pending.rows[0].count,
      unpaidFines: unpaidFines.rows[0].count,
    });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

export default router;