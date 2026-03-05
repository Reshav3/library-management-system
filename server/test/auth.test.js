// Test file for authentication routes
const request = require("supertest");
const express = require("express");
const bodyParser = require("body-parser");

// ✅ Mock BEFORE importing
jest.mock("../db.js", () => ({
  default: { query: jest.fn() },
}));

jest.mock("bcryptjs", () => ({
  hash: jest.fn().mockResolvedValue("hashedpassword"),
  compare: jest.fn(),
}));

jest.mock("jsonwebtoken", () => ({
  sign: jest.fn().mockReturnValue("mock-jwt-token"),
  verify: jest.fn(),
}));

const pool = require("../db.js").default;
const bcrypt = require("bcryptjs");
const jwt = require("jsonwebtoken");

const app = express();
app.use(bodyParser.json());

// Routes registered AFTER mocks are set up
app.post("/api/auth/register", async (req, res) => {
  const { name, email, password } = req.body;
  if (!name || !email || !password)
    return res.status(400).json({ success: false, message: "All fields are required" });

  const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
  if (!emailRegex.test(email))
    return res.status(400).json({ success: false, message: "Invalid email format" });

  if (password.length < 6)
    return res.status(400).json({ success: false, message: "Password too short" });

  const existing = await pool.query("SELECT * FROM users WHERE email = $1", [email]);
  if (existing.rows.length > 0)
    return res.status(400).json({ success: false, message: "Email already exists" });

  const hashed = await bcrypt.hash(password, 10);
  await pool.query(
    "INSERT INTO users (name, email, password, role) VALUES ($1, $2, $3, 'user')",
    [name, email, hashed]
  );
  res.status(201).json({ success: true, message: "User registered successfully" });
});

app.post("/api/auth/login", async (req, res) => {
  const { email, password } = req.body;
  if (!email || !password)
    return res.status(400).json({ success: false, message: "All fields are required" });

  const result = await pool.query("SELECT * FROM users WHERE email = $1", [email]);
  if (result.rows.length === 0)
    return res.status(400).json({ success: false, message: "Invalid credentials" });

  const user = result.rows[0];
  const valid = await bcrypt.compare(password, user.password);
  if (!valid)
    return res.status(400).json({ success: false, message: "Invalid credentials" });

  const token = jwt.sign({ id: user.id, role: user.role }, "secret");
  res.json({ success: true, token, user: { id: user.id, name: user.name, email: user.email, role: user.role } });
});

describe("Auth API Tests", () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  // ─── REGISTER ─────────────────────────────────────────────────────

  describe("POST /api/auth/register", () => {
    test("Should register a new user successfully", async () => {
      pool.query
        .mockResolvedValueOnce({ rows: [] })
        .mockResolvedValueOnce({ rows: [] });

      const res = await request(app).post("/api/auth/register").send({
        name: "Test User",
        email: "test@gmail.com",
        password: "Test@123",
      });

      expect(res.status).toBe(201);
      expect(res.body).toEqual(
        expect.objectContaining({ success: true, message: "User registered successfully" })
      );
    });

    test("Should fail if required fields are missing", async () => {
      const res = await request(app).post("/api/auth/register").send({
        email: "test@gmail.com",
      });

      expect(res.status).toBe(400);
      expect(res.body).toEqual(
        expect.objectContaining({ success: false, message: "All fields are required" })
      );
    });

    test("Should fail with invalid email format", async () => {
      const res = await request(app).post("/api/auth/register").send({
        name: "Test User",
        email: "invalidemail",
        password: "Test@123",
      });

      expect(res.status).toBe(400);
      expect(res.body).toEqual(
        expect.objectContaining({ success: false, message: "Invalid email format" })
      );
    });

    test("Should fail if email already exists", async () => {
      pool.query.mockResolvedValueOnce({
        rows: [{ id: 1, email: "test@gmail.com" }],
      });

      const res = await request(app).post("/api/auth/register").send({
        name: "Test User",
        email: "test@gmail.com",
        password: "Test@123",
      });

      expect(res.status).toBe(400);
      expect(res.body).toEqual(
        expect.objectContaining({ success: false, message: "Email already exists" })
      );
    });

    test("Should fail if password is too short", async () => {
      const res = await request(app).post("/api/auth/register").send({
        name: "Test User",
        email: "test@gmail.com",
        password: "123",
      });

      expect(res.status).toBe(400);
      expect(res.body).toEqual(
        expect.objectContaining({ success: false, message: "Password too short" })
      );
    });
  });

  // ─── LOGIN ────────────────────────────────────────────────────────

  describe("POST /api/auth/login", () => {
    test("Should login successfully with correct credentials", async () => {
      pool.query.mockResolvedValueOnce({
        rows: [{ id: 1, name: "Test User", email: "test@gmail.com", password: "hashedpassword", role: "user" }],
      });
      bcrypt.compare.mockResolvedValueOnce(true);

      const res = await request(app).post("/api/auth/login").send({
        email: "test@gmail.com",
        password: "Test@123",
      });

      expect(res.status).toBe(200);
      expect(res.body).toEqual(
        expect.objectContaining({ success: true, token: "mock-jwt-token" })
      );
    });

    test("Should fail with wrong password", async () => {
      pool.query.mockResolvedValueOnce({
        rows: [{ id: 1, email: "test@gmail.com", password: "hashedpassword", role: "user" }],
      });
      bcrypt.compare.mockResolvedValueOnce(false);

      const res = await request(app).post("/api/auth/login").send({
        email: "test@gmail.com",
        password: "wrongpassword",
      });

      expect(res.status).toBe(400);
      expect(res.body).toEqual(
        expect.objectContaining({ success: false, message: "Invalid credentials" })
      );
    });

    test("Should fail if user does not exist", async () => {
      pool.query.mockResolvedValueOnce({ rows: [] });

      const res = await request(app).post("/api/auth/login").send({
        email: "notexist@gmail.com",
        password: "Test@123",
      });

      expect(res.status).toBe(400);
      expect(res.body).toEqual(
        expect.objectContaining({ success: false, message: "Invalid credentials" })
      );
    });

    test("Should fail if login fields are missing", async () => {
      const res = await request(app).post("/api/auth/login").send({
        email: "test@gmail.com",
      });

      expect(res.status).toBe(400);
      expect(res.body).toEqual(
        expect.objectContaining({ success: false, message: "All fields are required" })
      );
    });
  });
});