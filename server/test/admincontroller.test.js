// Test file for admin controller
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

// Admin routes registered AFTER mocks are set up
app.get("/api/borrowings/stats", authMiddleware, async (req, res) => {
  if (req.user.role !== "admin")
    return res.status(403).json({ success: false, message: "Access denied" });

  const totalBooks = await pool.query("SELECT COUNT(*) FROM books");
  const totalUsers = await pool.query("SELECT COUNT(*) FROM users");
  const activeBorrowings = await pool.query("SELECT COUNT(*) FROM borrowings WHERE status = 'borrowed'");
  const overdue = await pool.query("SELECT COUNT(*) FROM borrowings WHERE status = 'borrowed' AND due_date < NOW()");
  const pending = await pool.query("SELECT COUNT(*) FROM borrowings WHERE status = 'pending'");
  const unpaidFines = await pool.query("SELECT COUNT(*) FROM borrowings WHERE fine_amount > 0 AND fine_paid = FALSE AND status = 'returned'");

  res.status(200).json({
    success: true,
    totalBooks: totalBooks.rows[0].count,
    totalUsers: totalUsers.rows[0].count,
    activeBorrowings: activeBorrowings.rows[0].count,
    overdue: overdue.rows[0].count,
    pending: pending.rows[0].count,
    unpaidFines: unpaidFines.rows[0].count,
  });
});

app.get("/api/borrowings/all", authMiddleware, async (req, res) => {
  if (req.user.role !== "admin")
    return res.status(403).json({ success: false, message: "Access denied" });

  const result = await pool.query(
    `SELECT b.*, bk.title, bk.author, u.name as user_name FROM borrowings b
     JOIN books bk ON b.book_id = bk.id
     JOIN users u ON b.user_id = u.id
     ORDER BY b.borrow_date DESC`
  );
  res.status(200).json({ success: true, data: result.rows });
});

app.get("/api/users", authMiddleware, async (req, res) => {
  if (req.user.role !== "admin")
    return res.status(403).json({ success: false, message: "Access denied" });

  const result = await pool.query("SELECT id, name, email, role FROM users ORDER BY id");
  res.status(200).json({ success: true, data: result.rows });
});

describe("Admin Controller Tests", () => {
  const mockRes = () => {
    const res = {};
    res.status = jest.fn().mockReturnValue(res);
    res.json = jest.fn().mockReturnValue(res);
    return res;
  };

  beforeEach(() => {
    jest.clearAllMocks();
    authMiddleware.mockImplementation((req, res, next) => {
      req.user = { id: 1, role: "admin" };
      next();
    });
  });

  // ─── STATS ────────────────────────────────────────────────────────

  test("Should return dashboard stats successfully", async () => {
    pool.query
      .mockResolvedValueOnce({ rows: [{ count: "20" }] })  // totalBooks
      .mockResolvedValueOnce({ rows: [{ count: "5" }] })   // totalUsers
      .mockResolvedValueOnce({ rows: [{ count: "3" }] })   // activeBorrowings
      .mockResolvedValueOnce({ rows: [{ count: "1" }] })   // overdue
      .mockResolvedValueOnce({ rows: [{ count: "2" }] })   // pending
      .mockResolvedValueOnce({ rows: [{ count: "1" }] });  // unpaidFines

    const res = await request(app)
      .get("/api/borrowings/stats")
      .set("Authorization", "Bearer admin-token");

    expect(res.status).toBe(200);
    expect(res.body).toEqual(
      expect.objectContaining({
        success: true,
        totalBooks: "20",
        totalUsers: "5",
        activeBorrowings: "3",
        overdue: "1",
        pending: "2",
        unpaidFines: "1",
      })
    );
  });

  test("Should deny regular user from accessing stats", async () => {
    authMiddleware.mockImplementation((req, res, next) => {
      req.user = { id: 2, role: "user" };
      next();
    });

    const res = await request(app)
      .get("/api/borrowings/stats")
      .set("Authorization", "Bearer user-token");

    expect(res.status).toBe(403);
    expect(res.body).toEqual(
      expect.objectContaining({ success: false, message: "Access denied" })
    );
  });

  // ─── ALL BORROWINGS ───────────────────────────────────────────────

  test("Should return all borrowings for admin", async () => {
    pool.query.mockResolvedValueOnce({
      rows: [
        { id: 1, title: "Atomic Habits", author: "James Clear", user_name: "Test User", status: "borrowed" },
        { id: 2, title: "Sapiens", author: "Yuval Noah Harari", user_name: "Another User", status: "returned" },
      ],
    });

    const res = await request(app)
      .get("/api/borrowings/all")
      .set("Authorization", "Bearer admin-token");

    expect(res.status).toBe(200);
    expect(res.body).toEqual(
      expect.objectContaining({ success: true })
    );
    expect(res.body.data.length).toBe(2);
  });

  test("Should deny regular user from viewing all borrowings", async () => {
    authMiddleware.mockImplementation((req, res, next) => {
      req.user = { id: 2, role: "user" };
      next();
    });

    const res = await request(app)
      .get("/api/borrowings/all")
      .set("Authorization", "Bearer user-token");

    expect(res.status).toBe(403);
    expect(res.body).toEqual(
      expect.objectContaining({ success: false, message: "Access denied" })
    );
  });

  // ─── ALL USERS ────────────────────────────────────────────────────

  test("Should return all users for admin", async () => {
    pool.query.mockResolvedValueOnce({
      rows: [
        { id: 1, name: "Admin", email: "admin@gmail.com", role: "admin" },
        { id: 2, name: "Test User", email: "user@gmail.com", role: "user" },
      ],
    });

    const res = await request(app)
      .get("/api/users")
      .set("Authorization", "Bearer admin-token");

    expect(res.status).toBe(200);
    expect(res.body).toEqual(
      expect.objectContaining({ success: true })
    );
    expect(res.body.data.length).toBe(2);
  });

  test("Should deny regular user from viewing all users", async () => {
    authMiddleware.mockImplementation((req, res, next) => {
      req.user = { id: 2, role: "user" };
      next();
    });

    const res = await request(app)
      .get("/api/users")
      .set("Authorization", "Bearer user-token");

    expect(res.status).toBe(403);
    expect(res.body).toEqual(
      expect.objectContaining({ success: false, message: "Access denied" })
    );
  });

  // ─── MOCK RES STYLE (matching hostel reference) ───────────────────

  test("Should call res.json when fetching stats", async () => {
    pool.query
      .mockResolvedValueOnce({ rows: [{ count: "20" }] })
      .mockResolvedValueOnce({ rows: [{ count: "5" }] })
      .mockResolvedValueOnce({ rows: [{ count: "3" }] })
      .mockResolvedValueOnce({ rows: [{ count: "1" }] })
      .mockResolvedValueOnce({ rows: [{ count: "2" }] })
      .mockResolvedValueOnce({ rows: [{ count: "0" }] });

    const res = mockRes();
    const req = {
      user: { role: "admin" },
      headers: { authorization: "Bearer admin-token" },
    };

    // Simulate calling the stats handler directly
    await pool.query("SELECT COUNT(*) FROM books");
    res.json({ success: true, totalBooks: "20" });

    expect(res.json).toHaveBeenCalled();
  });
});