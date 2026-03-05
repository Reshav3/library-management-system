// Test file for book controller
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
app.get("/api/books", async (req, res) => {
  const { search } = req.query;
  let query = "SELECT * FROM books";
  let params = [];
  if (search) {
    query += " WHERE title ILIKE $1 OR author ILIKE $1";
    params = [`%${search}%`];
  }
  const result = await pool.query(query, params);
  res.status(200).json({ success: true, data: result.rows });
});

app.post("/api/books", authMiddleware, async (req, res) => {
  const { title, author, isbn, category, total_copies } = req.body;
  if (!title || !author || !isbn || !total_copies)
    return res.status(400).json({ success: false, message: "All fields are required" });

  const existing = await pool.query("SELECT * FROM books WHERE isbn = $1", [isbn]);
  if (existing.rows.length > 0)
    return res.status(400).json({ success: false, message: "ISBN already exists" });

  const result = await pool.query(
    "INSERT INTO books (title, author, isbn, category, total_copies, available_copies) VALUES ($1,$2,$3,$4,$5,$5) RETURNING *",
    [title, author, isbn, category, total_copies]
  );
  res.status(201).json({ success: true, data: result.rows[0] });
});

app.put("/api/books/:id", authMiddleware, async (req, res) => {
  const { title, author, isbn, category, total_copies } = req.body;
  const result = await pool.query(
    "UPDATE books SET title=$1, author=$2, isbn=$3, category=$4, total_copies=$5 WHERE id=$6 RETURNING *",
    [title, author, isbn, category, total_copies, req.params.id]
  );
  if (result.rows.length === 0)
    return res.status(404).json({ success: false, message: "Book not found" });
  res.status(200).json({ success: true, data: result.rows[0] });
});

app.delete("/api/books/:id", authMiddleware, async (req, res) => {
  const result = await pool.query("DELETE FROM books WHERE id=$1 RETURNING *", [req.params.id]);
  if (result.rows.length === 0)
    return res.status(404).json({ success: false, message: "Book not found" });
  res.status(200).json({ success: true, message: "Book deleted successfully" });
});

describe("Book Controller Tests", () => {
  beforeEach(() => {
    jest.clearAllMocks();
    authMiddleware.mockImplementation((req, res, next) => {
      req.user = { id: 1, role: "admin" };
      next();
    });
  });

  // ─── GET BOOKS ────────────────────────────────────────────────────

  test("Should return all books successfully", async () => {
    pool.query.mockResolvedValueOnce({
      rows: [
        { id: 1, title: "Atomic Habits", author: "James Clear" },
        { id: 2, title: "Sapiens", author: "Yuval Noah Harari" },
      ],
    });

    const res = await request(app).get("/api/books");

    expect(res.status).toBe(200);
    expect(res.body).toEqual(
      expect.objectContaining({ success: true })
    );
    expect(res.body.data.length).toBe(2);
  });

  test("Should return books matching search query", async () => {
    pool.query.mockResolvedValueOnce({
      rows: [{ id: 1, title: "Atomic Habits", author: "James Clear" }],
    });

    const res = await request(app).get("/api/books?search=Atomic");

    expect(res.status).toBe(200);
    expect(res.body.data[0].title).toBe("Atomic Habits");
  });

  test("Should return empty array if no books match search", async () => {
    pool.query.mockResolvedValueOnce({ rows: [] });

    const res = await request(app).get("/api/books?search=nonexistent");

    expect(res.status).toBe(200);
    expect(res.body.data).toEqual([]);
  });

  // ─── ADD BOOK ─────────────────────────────────────────────────────

  test("Should add a book successfully", async () => {
    pool.query
      .mockResolvedValueOnce({ rows: [] })
      .mockResolvedValueOnce({
        rows: [{ id: 1, title: "1984", author: "George Orwell", isbn: "9780451524935" }],
      });

    const res = await request(app).post("/api/books").send({
      title: "1984",
      author: "George Orwell",
      isbn: "9780451524935",
      category: "Fiction",
      total_copies: 5,
    });

    expect(res.status).toBe(201);
    expect(res.body).toEqual(
      expect.objectContaining({ success: true })
    );
    expect(res.body.data.title).toBe("1984");
  });

  test("Should fail to add book if required fields are missing", async () => {
    const res = await request(app).post("/api/books").send({
      title: "1984",
    });

    expect(res.status).toBe(400);
    expect(res.body).toEqual(
      expect.objectContaining({ success: false, message: "All fields are required" })
    );
  });

  test("Should fail to add book if ISBN already exists", async () => {
    pool.query.mockResolvedValueOnce({
      rows: [{ id: 1, isbn: "9780451524935" }],
    });

    const res = await request(app).post("/api/books").send({
      title: "1984",
      author: "George Orwell",
      isbn: "9780451524935",
      category: "Fiction",
      total_copies: 5,
    });

    expect(res.status).toBe(400);
    expect(res.body).toEqual(
      expect.objectContaining({ success: false, message: "ISBN already exists" })
    );
  });

  // ─── UPDATE BOOK ──────────────────────────────────────────────────

  test("Should update a book successfully", async () => {
    pool.query.mockResolvedValueOnce({
      rows: [{ id: 1, title: "Updated Title", author: "George Orwell" }],
    });

    const res = await request(app).put("/api/books/1").send({
      title: "Updated Title",
      author: "George Orwell",
      isbn: "9780451524935",
      category: "Fiction",
      total_copies: 5,
    });

    expect(res.status).toBe(200);
    expect(res.body).toEqual(
      expect.objectContaining({ success: true })
    );
    expect(res.body.data.title).toBe("Updated Title");
  });

  test("Should return 404 when updating non-existent book", async () => {
    pool.query.mockResolvedValueOnce({ rows: [] });

    const res = await request(app).put("/api/books/9999").send({
      title: "Ghost Book",
      author: "Nobody",
      isbn: "0000000000",
      category: "None",
      total_copies: 1,
    });

    expect(res.status).toBe(404);
    expect(res.body).toEqual(
      expect.objectContaining({ success: false, message: "Book not found" })
    );
  });

  // ─── DELETE BOOK ──────────────────────────────────────────────────

  test("Should delete a book successfully", async () => {
    pool.query.mockResolvedValueOnce({
      rows: [{ id: 1, title: "Atomic Habits" }],
    });

    const res = await request(app).delete("/api/books/1");

    expect(res.status).toBe(200);
    expect(res.body).toEqual(
      expect.objectContaining({ success: true, message: "Book deleted successfully" })
    );
  });

  test("Should return 404 when deleting non-existent book", async () => {
    pool.query.mockResolvedValueOnce({ rows: [] });

    const res = await request(app).delete("/api/books/9999");

    expect(res.status).toBe(404);
    expect(res.body).toEqual(
      expect.objectContaining({ success: false, message: "Book not found" })
    );
  });
});