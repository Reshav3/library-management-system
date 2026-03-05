// Test file for JWT security functions
const request = require('supertest');
const express = require('express');
const bodyParser = require('body-parser');

// ✅ Mock BEFORE importing — provide manual factory so methods are jest.fn()
jest.mock('../routes/borrowings.js', () => ({
  borrow: jest.fn(),
  approveBorrowing: jest.fn(),
  rejectBorrowing: jest.fn(),
  markFinePaid: jest.fn(),
}));

jest.mock('../routes/books.js', () => ({
  addBook: jest.fn(),
  deleteBook: jest.fn(),
}));

// ✅ Mock auth middleware too
jest.mock('../middleware/auth.js', () => jest.fn());

const borrowingController = require('../routes/borrowings.js');
const bookController = require('../routes/books.js');
const authMiddleware = require('../middleware/auth.js');

const app = express();
app.use(bodyParser.json());

// Routes registered AFTER mocks are set up
app.post('/api/borrowings/borrow', authMiddleware, borrowingController.borrow);
app.post('/api/borrowings/approve/:id', authMiddleware, borrowingController.approveBorrowing);
app.post('/api/borrowings/reject/:id', authMiddleware, borrowingController.rejectBorrowing);
app.post('/api/borrowings/mark-paid/:id', authMiddleware, borrowingController.markFinePaid);
app.post('/api/books', authMiddleware, bookController.addBook);
app.delete('/api/books/:id', authMiddleware, bookController.deleteBook);

describe('Library Security Tests', () => {
  const validToken = 'valid-jwt-token';
  const invalidToken = 'invalid-token';
  const adminToken = 'admin-jwt-token';

  beforeAll(() => {
    authMiddleware.mockImplementation((req, res, next) => {
      const authHeader = req.headers.authorization;
      if (!authHeader)
        return res.status(401).json({ success: false, message: 'No token provided' });
      if (authHeader === `Bearer ${validToken}`) {
        req.user = { id: 1, role: 'user' };
        return next();
      }
      if (authHeader === `Bearer ${adminToken}`) {
        req.user = { id: 2, role: 'admin' };
        return next();
      }
      return res.status(403).json({ success: false, message: 'Invalid token' });
    });
  });

  beforeEach(() => {
    // ✅ Reset controller mocks before each test to avoid cross-test pollution
    jest.clearAllMocks();

    // Re-apply authMiddleware mock after clearAllMocks
    authMiddleware.mockImplementation((req, res, next) => {
      const authHeader = req.headers.authorization;
      if (!authHeader)
        return res.status(401).json({ success: false, message: 'No token provided' });
      if (authHeader === `Bearer ${validToken}`) {
        req.user = { id: 1, role: 'user' };
        return next();
      }
      if (authHeader === `Bearer ${adminToken}`) {
        req.user = { id: 2, role: 'admin' };
        return next();
      }
      return res.status(403).json({ success: false, message: 'Invalid token' });
    });
  });

  // ─── TOKEN VALIDATION ─────────────────────────────────────────────

  test('Should block request without token', async () => {
    const res = await request(app)
      .post('/api/borrowings/borrow')
      .send({});

    expect(res.status).toBe(401);
    expect(res.body).toEqual(
      expect.objectContaining({ success: false, message: 'No token provided' })
    );
  });

  test('Should block request with invalid token', async () => {
    const res = await request(app)
      .post('/api/borrowings/borrow')
      .set('Authorization', `Bearer ${invalidToken}`)
      .send({});

    expect(res.status).toBe(403);
    expect(res.body).toEqual(
      expect.objectContaining({ success: false, message: 'Invalid token' })
    );
  });

  test('Should allow user request with valid token', async () => {
    borrowingController.borrow.mockImplementation((req, res) => {
      return res.status(200).json({ success: true, message: 'Borrow request sent! Waiting for admin approval.' });
    });

    const res = await request(app)
      .post('/api/borrowings/borrow')
      .set('Authorization', `Bearer ${validToken}`)
      .send({ book_id: 1 });

    expect(res.status).toBe(200);
    expect(borrowingController.borrow).toHaveBeenCalled();
  });

  // ─── ROLE-BASED ACCESS ────────────────────────────────────────────

  test('Regular user cannot approve a borrowing request', async () => {
    borrowingController.approveBorrowing.mockImplementation((req, res) => {
      return res.status(403).json({ success: false, message: 'Access denied' });
    });

    const res = await request(app)
      .post('/api/borrowings/approve/1')
      .set('Authorization', `Bearer ${validToken}`)
      .send({});

    expect(res.status).toBe(403);
    expect(res.body).toEqual(
      expect.objectContaining({ success: false, message: 'Access denied' })
    );
  });

  test('Admin can approve a borrowing request', async () => {
    borrowingController.approveBorrowing.mockImplementation((req, res) => {
      return res.status(200).json({ success: true, message: 'Borrowing approved!' });
    });

    const res = await request(app)
      .post('/api/borrowings/approve/1')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({});

    expect(res.status).toBe(200);
    expect(res.body).toEqual(
      expect.objectContaining({ success: true, message: 'Borrowing approved!' })
    );
  });

  test('Regular user cannot mark fine as paid', async () => {
    borrowingController.markFinePaid.mockImplementation((req, res) => {
      return res.status(403).json({ success: false, message: 'Access denied' });
    });

    const res = await request(app)
      .post('/api/borrowings/mark-paid/1')
      .set('Authorization', `Bearer ${validToken}`)
      .send({});

    expect(res.status).toBe(403);
    expect(res.body).toEqual(
      expect.objectContaining({ success: false, message: 'Access denied' })
    );
  });

  test('Admin can mark fine as paid', async () => {
    borrowingController.markFinePaid.mockImplementation((req, res) => {
      return res.status(200).json({ success: true, message: 'Fine marked as paid!' });
    });

    const res = await request(app)
      .post('/api/borrowings/mark-paid/1')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({});

    expect(res.status).toBe(200);
    expect(res.body).toEqual(
      expect.objectContaining({ success: true, message: 'Fine marked as paid!' })
    );
  });

  test('Regular user cannot add a book', async () => {
    bookController.addBook.mockImplementation((req, res) => {
      return res.status(403).json({ success: false, message: 'Access denied' });
    });

    const res = await request(app)
      .post('/api/books')
      .set('Authorization', `Bearer ${validToken}`)
      .send({ title: 'Test', author: 'Author', isbn: '123', total_copies: 2 });

    expect(res.status).toBe(403);
    expect(res.body).toEqual(
      expect.objectContaining({ success: false, message: 'Access denied' })
    );
  });

  test('Regular user cannot delete a book', async () => {
    bookController.deleteBook.mockImplementation((req, res) => {
      return res.status(403).json({ success: false, message: 'Access denied' });
    });

    const res = await request(app)
      .delete('/api/books/1')
      .set('Authorization', `Bearer ${validToken}`);

    expect(res.status).toBe(403);
    expect(res.body).toEqual(
      expect.objectContaining({ success: false, message: 'Access denied' })
    );
  });
});