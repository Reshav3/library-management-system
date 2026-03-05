import express from "express";
import pool from "../db.js";
import auth from "../middleware/auth.js";

const router = express.Router();

// Get all books / search
router.get("/", async (req, res) => {
  const { search } = req.query;
  try {
    let result;
    if (search) {
      result = await pool.query(
        "SELECT * FROM books WHERE title ILIKE $1 OR author ILIKE $1",
        [`%${search}%`]
      );
    } else {
      result = await pool.query("SELECT * FROM books ORDER BY created_at DESC");
    }
    res.json(result.rows);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// Add a book
router.post("/", auth, async (req, res) => {
  const { title, author, isbn, category, total_copies } = req.body;
  try {
    const result = await pool.query(
      "INSERT INTO books (title, author, isbn, category, total_copies, available_copies) VALUES ($1,$2,$3,$4,$5,$5) RETURNING *",
      [title, author, isbn, category, total_copies]
    );
    res.status(201).json(result.rows[0]);
  } catch (err) {
    res.status(400).json({ error: err.message });
  }
});

// Update a book
router.put("/:id", auth, async (req, res) => {
  const { title, author, isbn, category, total_copies } = req.body;
  try {
    const result = await pool.query(
      "UPDATE books SET title=$1, author=$2, isbn=$3, category=$4, total_copies=$5 WHERE id=$6 RETURNING *",
      [title, author, isbn, category, total_copies, req.params.id]
    );
    res.json(result.rows[0]);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// Delete a book
router.delete("/:id", auth, async (req, res) => {
  try {
    await pool.query("DELETE FROM books WHERE id = $1", [req.params.id]);
    res.json({ message: "Book deleted" });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

export default router;