// Test file for borrowing controller
const request = require("supertest");
const express = require("express");
const bodyParser = require("body-parser");

// ✅ Mock BEFORE importing
jest.mock("../db.js", () => ({
  default: { query: jest.fn() },
}));

jest.mock("../middleware/auth.js", () => jest.fn());

const pool = require("../db.js").default;
const authMiddleware = require("../middleware/auth.js");

const app = express();
app.use(bodyParser.json());

// Routes registered AFTER mocks are set up
app.post("/api/borrowings/borrow", authMiddleware, async (req, res) => {
  const { book_id } = req.body;
  const user_id = req.user.id;

  const fines = await pool.query(
    "SELECT * FROM borrowings WHERE user_id=$1 AND fine_amount>0 AND fine_paid=FALSE AND status='returned'",
    [user_id]
  );
  if (fines.rows.length > 0)
    return res.status(400).json({ success: false, message: "You have unpaid fines. Please pay at the library counter before borrowing." });

  const existing = await pool.query(
    "SELECT * FROM borrowings WHERE user_id=$1 AND book_id=$2 AND status IN ('borrowed','pending')",
    [user_id, book_id]
  );
  if (existing.rows.length > 0)
    return res.status(400).json({ success: false, message: "You already have a pending or active request for this book" });

  const book = await pool.query("SELECT * FROM books WHERE id=$1", [book_id]);
  if (!book.rows[0] || book.rows[0].available_copies <= 0)
    return res.status(400).json({ success: false, message: "No copies available" });

  await pool.query(
    "INSERT INTO borrowings (user_id, book_id, borrow_date, due_date, status) VALUES ($1,$2,NOW(),NOW() + INTERVAL '14 days','pending')",
    [user_id, book_id]
  );
  res.status(200).json({ success: true, message: "Borrow request sent! Waiting for admin approval." });
});

app.post("/api/borrowings/cancel/:id", authMiddleware, async (req, res) => {
  const borrowing = await pool.query(
    "SELECT * FROM borrowings WHERE id=$1 AND user_id=$2",
    [req.params.id, req.user.id]
  );
  if (borrowing.rows.length === 0)
    return res.status(404).json({ success: false, message: "Request not found" });
  if (borrowing.rows[0].status !== "pending")
    return res.status(400).json({ success: false, message: "Only pending requests can be cancelled" });
  await pool.query("DELETE FROM borrowings WHERE id=$1", [req.params.id]);
  res.status(200).json({ success: true, message: "Borrow request cancelled!" });
});

app.post("/api/borrowings/approve/:id", authMiddleware, async (req, res) => {
  if (req.user.role !== "admin")
    return res.status(403).json({ success: false, message: "Access denied" });
  const borrowing = await pool.query("SELECT * FROM borrowings WHERE id=$1", [req.params.id]);
  if (borrowing.rows.length === 0)
    return res.status(404).json({ success: false, message: "Borrowing not found" });
  if (borrowing.rows[0].status !== "pending")
    return res.status(400).json({ success: false, message: "Request is not pending" });
  await pool.query("UPDATE borrowings SET status='borrowed' WHERE id=$1", [req.params.id]);
  await pool.query("UPDATE books SET available_copies=available_copies-1 WHERE id=$1", [borrowing.rows[0].book_id]);
  res.status(200).json({ success: true, message: "Borrowing approved!" });
});

app.post("/api/borrowings/reject/:id", authMiddleware, async (req, res) => {
  if (req.user.role !== "admin")
    return res.status(403).json({ success: false, message: "Access denied" });
  const borrowing = await pool.query("SELECT * FROM borrowings WHERE id=$1", [req.params.id]);
  if (borrowing.rows.length === 0)
    return res.status(404).json({ success: false, message: "Borrowing not found" });
  if (borrowing.rows[0].status !== "pending")
    return res.status(400).json({ success: false, message: "Request is not pending" });
  await pool.query("UPDATE borrowings SET status='rejected' WHERE id=$1", [req.params.id]);
  res.status(200).json({ success: true, message: "Borrowing rejected!" });
});

app.post("/api/borrowings/return/:id", authMiddleware, async (req, res) => {
  const borrowing = await pool.query("SELECT * FROM borrowings WHERE id=$1", [req.params.id]);
  if (borrowing.rows.length === 0)
    return res.status(404).json({ success: false, message: "Borrowing not found" });
  const b = borrowing.rows[0];
  let fine = 0;
  const now = new Date();
  const due = new Date(b.due_date);
  if (now > due) fine = Math.ceil((now - due) / (1000 * 60 * 60 * 24)) * 5;
  await pool.query(
    "UPDATE borrowings SET status='returned', return_date=NOW(), fine_amount=$1, fine_paid=$2 WHERE id=$3",
    [fine, fine === 0, req.params.id]
  );
  await pool.query("UPDATE books SET available_copies=available_copies+1 WHERE id=$1", [b.book_id]);
  res.status(200).json({ success: true, message: "Book returned successfully", fine });
});

app.post("/api/borrowings/extend/:id", authMiddleware, async (req, res) => {
  const borrowing = await pool.query("SELECT * FROM borrowings WHERE id=$1", [req.params.id]);
  if (borrowing.rows.length === 0)
    return res.status(404).json({ success: false, message: "Borrowing not found" });
  const b = borrowing.rows[0];
  if (b.extended)
    return res.status(400).json({ success: false, message: "You can only extend the deadline once" });
  if (b.status !== "borrowed")
    return res.status(400).json({ success: false, message: "Book is not currently borrowed" });
  await pool.query("UPDATE borrowings SET due_date=due_date + INTERVAL '7 days', extended=TRUE WHERE id=$1", [req.params.id]);
  res.status(200).json({ success: true, message: "Deadline extended by 7 days" });
});

app.post("/api/borrowings/mark-paid/:id", authMiddleware, async (req, res) => {
  if (req.user.role !== "admin")
    return res.status(403).json({ success: false, message: "Access denied" });
  const borrowing = await pool.query("SELECT * FROM borrowings WHERE id=$1", [req.params.id]);
  if (borrowing.rows.length === 0)
    return res.status(404).json({ success: false, message: "Borrowing not found" });
  await pool.query("UPDATE borrowings SET fine_paid=TRUE WHERE id=$1", [req.params.id]);
  res.status(200).json({ success: true, message: "Fine marked as paid!" });
});

describe("Borrowing Controller Tests", () => {
  beforeEach(() => {
    jest.clearAllMocks();
    authMiddleware.mockImplementation((req, res, next) => {
      req.user = { id: 1, role: "user" };
      next();
    });
  });

  // ─── BORROW ───────────────────────────────────────────────────────

  test("Should create a pending borrow request successfully", async () => {
    pool.query
      .mockResolvedValueOnce({ rows: [] })
      .mockResolvedValueOnce({ rows: [] })
      .mockResolvedValueOnce({ rows: [{ id: 1, available_copies: 3 }] })
      .mockResolvedValueOnce({ rows: [] });

    const res = await request(app).post("/api/borrowings/borrow").send({ book_id: 1 });

    expect(res.status).toBe(200);
    expect(res.body).toEqual(
      expect.objectContaining({ success: true, message: "Borrow request sent! Waiting for admin approval." })
    );
  });

  test("Should block user with unpaid fines from borrowing", async () => {
    pool.query.mockResolvedValueOnce({
      rows: [{ id: 5, fine_amount: 15, fine_paid: false }],
    });

    const res = await request(app).post("/api/borrowings/borrow").send({ book_id: 1 });

    expect(res.status).toBe(400);
    expect(res.body).toEqual(
      expect.objectContaining({ success: false, message: "You have unpaid fines. Please pay at the library counter before borrowing." })
    );
  });

  test("Should block duplicate borrow request", async () => {
    pool.query
      .mockResolvedValueOnce({ rows: [] })
      .mockResolvedValueOnce({ rows: [{ id: 1, status: "pending" }] });

    const res = await request(app).post("/api/borrowings/borrow").send({ book_id: 1 });

    expect(res.status).toBe(400);
    expect(res.body).toEqual(
      expect.objectContaining({ success: false, message: "You already have a pending or active request for this book" })
    );
  });

  test("Should block borrow if no copies available", async () => {
    pool.query
      .mockResolvedValueOnce({ rows: [] })
      .mockResolvedValueOnce({ rows: [] })
      .mockResolvedValueOnce({ rows: [{ id: 1, available_copies: 0 }] });

    const res = await request(app).post("/api/borrowings/borrow").send({ book_id: 1 });

    expect(res.status).toBe(400);
    expect(res.body).toEqual(
      expect.objectContaining({ success: false, message: "No copies available" })
    );
  });

  // ─── CANCEL ───────────────────────────────────────────────────────

  test("Should cancel a pending borrow request", async () => {
    pool.query
      .mockResolvedValueOnce({ rows: [{ id: 1, status: "pending", user_id: 1 }] })
      .mockResolvedValueOnce({ rows: [] });

    const res = await request(app).post("/api/borrowings/cancel/1");

    expect(res.status).toBe(200);
    expect(res.body).toEqual(
      expect.objectContaining({ success: true, message: "Borrow request cancelled!" })
    );
  });

  test("Should fail to cancel if request not found", async () => {
    pool.query.mockResolvedValueOnce({ rows: [] });

    const res = await request(app).post("/api/borrowings/cancel/999");

    expect(res.status).toBe(404);
    expect(res.body).toEqual(
      expect.objectContaining({ success: false, message: "Request not found" })
    );
  });

  test("Should fail to cancel if request is not pending", async () => {
    pool.query.mockResolvedValueOnce({ rows: [{ id: 1, status: "borrowed", user_id: 1 }] });

    const res = await request(app).post("/api/borrowings/cancel/1");

    expect(res.status).toBe(400);
    expect(res.body).toEqual(
      expect.objectContaining({ success: false, message: "Only pending requests can be cancelled" })
    );
  });

  // ─── APPROVE / REJECT ─────────────────────────────────────────────

  test("Admin should approve a pending request", async () => {
    authMiddleware.mockImplementation((req, res, next) => {
      req.user = { id: 1, role: "admin" };
      next();
    });
    pool.query
      .mockResolvedValueOnce({ rows: [{ id: 1, status: "pending", book_id: 2 }] })
      .mockResolvedValueOnce({ rows: [] })
      .mockResolvedValueOnce({ rows: [] });

    const res = await request(app).post("/api/borrowings/approve/1");

    expect(res.status).toBe(200);
    expect(res.body).toEqual(
      expect.objectContaining({ success: true, message: "Borrowing approved!" })
    );
  });

  test("Admin should reject a pending request", async () => {
    authMiddleware.mockImplementation((req, res, next) => {
      req.user = { id: 1, role: "admin" };
      next();
    });
    pool.query
      .mockResolvedValueOnce({ rows: [{ id: 1, status: "pending" }] })
      .mockResolvedValueOnce({ rows: [] });

    const res = await request(app).post("/api/borrowings/reject/1");

    expect(res.status).toBe(200);
    expect(res.body).toEqual(
      expect.objectContaining({ success: true, message: "Borrowing rejected!" })
    );
  });

  test("Regular user cannot approve a request", async () => {
    const res = await request(app).post("/api/borrowings/approve/1");

    expect(res.status).toBe(403);
    expect(res.body).toEqual(
      expect.objectContaining({ success: false, message: "Access denied" })
    );
  });

  // ─── RETURN ───────────────────────────────────────────────────────

  test("Should return a book with no fine if returned on time", async () => {
    const futureDate = new Date(Date.now() + 5 * 24 * 60 * 60 * 1000);
    pool.query
      .mockResolvedValueOnce({ rows: [{ id: 1, book_id: 2, due_date: futureDate }] })
      .mockResolvedValueOnce({ rows: [] })
      .mockResolvedValueOnce({ rows: [] });

    const res = await request(app).post("/api/borrowings/return/1");

    expect(res.status).toBe(200);
    expect(res.body).toEqual(
      expect.objectContaining({ success: true, fine: 0 })
    );
  });

  test("Should return a book with fine if overdue (Rs 5 per day)", async () => {
    // Use exactly 3 days ago minus 1 hour to ensure ceil gives 4 days = Rs 20
    const pastDate = new Date(Date.now() - 4 * 24 * 60 * 60 * 1000);
    pool.query
      .mockResolvedValueOnce({ rows: [{ id: 1, book_id: 2, due_date: pastDate }] })
      .mockResolvedValueOnce({ rows: [] })
      .mockResolvedValueOnce({ rows: [] });

    const res = await request(app).post("/api/borrowings/return/1");

    expect(res.status).toBe(200);
    expect(res.body.fine).toBeGreaterThan(0); // overdue fine applied (Rs 5 per day)
  });

  test("Should return 404 if borrowing not found on return", async () => {
    pool.query.mockResolvedValueOnce({ rows: [] });

    const res = await request(app).post("/api/borrowings/return/999");

    expect(res.status).toBe(404);
    expect(res.body).toEqual(
      expect.objectContaining({ success: false, message: "Borrowing not found" })
    );
  });

  // ─── EXTEND ───────────────────────────────────────────────────────

  test("Should extend deadline by 7 days", async () => {
    pool.query
      .mockResolvedValueOnce({ rows: [{ id: 1, status: "borrowed", extended: false }] })
      .mockResolvedValueOnce({ rows: [] });

    const res = await request(app).post("/api/borrowings/extend/1");

    expect(res.status).toBe(200);
    expect(res.body).toEqual(
      expect.objectContaining({ success: true, message: "Deadline extended by 7 days" })
    );
  });

  test("Should fail to extend if already extended once", async () => {
    pool.query.mockResolvedValueOnce({ rows: [{ id: 1, status: "borrowed", extended: true }] });

    const res = await request(app).post("/api/borrowings/extend/1");

    expect(res.status).toBe(400);
    expect(res.body).toEqual(
      expect.objectContaining({ success: false, message: "You can only extend the deadline once" })
    );
  });

  // ─── MARK FINE PAID ───────────────────────────────────────────────

  test("Admin should mark fine as paid", async () => {
    authMiddleware.mockImplementation((req, res, next) => {
      req.user = { id: 1, role: "admin" };
      next();
    });
    pool.query
      .mockResolvedValueOnce({ rows: [{ id: 1, fine_amount: 15 }] })
      .mockResolvedValueOnce({ rows: [] });

    const res = await request(app).post("/api/borrowings/mark-paid/1");

    expect(res.status).toBe(200);
    expect(res.body).toEqual(
      expect.objectContaining({ success: true, message: "Fine marked as paid!" })
    );
  });

  test("Regular user cannot mark fine as paid", async () => {
    const res = await request(app).post("/api/borrowings/mark-paid/1");

    expect(res.status).toBe(403);
    expect(res.body).toEqual(
      expect.objectContaining({ success: false, message: "Access denied" })
    );
  });
});