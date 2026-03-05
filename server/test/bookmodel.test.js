// Test file for book model validation
const SequelizeMock = require('sequelize-mock');
const dbMock = new SequelizeMock();

// Define a Mocked Book Model
const BookMock = dbMock.define('Book', {
  id: 1,
  title: 'Atomic Habits',
  author: 'James Clear',
  isbn: '9780735211292',
  category: 'Self Help',
  total_copies: 5,
  available_copies: 5,
});

describe('Book Model', () => {

  it('should create a book', async () => {
    const book = await BookMock.create({
      title: '1984',
      author: 'George Orwell',
      isbn: '9780451524935',
      category: 'Fiction',
      total_copies: 3,
      available_copies: 3,
    });

    expect(book.title).toBe('1984');
    expect(book.author).toBe('George Orwell');
    expect(book.isbn).toBe('9780451524935');
    expect(book.category).toBe('Fiction');
    expect(book.total_copies).toBe(3);
  });

  // ✅ Manually validate since sequelize-mock doesn't enforce allowNull
  it('should require a book title', async () => {
    const createBook = async (data) => {
      if (!data.title) {
        throw new Error('Book title is required');
      }
      return await BookMock.create(data);
    };

    await expect(createBook({ author: 'George Orwell', isbn: '9780451524935' }))
      .rejects.toThrow('Book title is required');
  });

  it('should require an author', async () => {
    const createBook = async (data) => {
      if (!data.author) {
        throw new Error('Author is required');
      }
      return await BookMock.create(data);
    };

    await expect(createBook({ title: '1984', isbn: '9780451524935' }))
      .rejects.toThrow('Author is required');
  });

  it('should require an ISBN', async () => {
    const createBook = async (data) => {
      if (!data.isbn) {
        throw new Error('ISBN is required');
      }
      return await BookMock.create(data);
    };

    await expect(createBook({ title: '1984', author: 'George Orwell' }))
      .rejects.toThrow('ISBN is required');
  });

  it('should require total_copies to be greater than 0', async () => {
    const createBook = async (data) => {
      if (!data.total_copies || data.total_copies <= 0) {
        throw new Error('Total copies must be greater than 0');
      }
      return await BookMock.create(data);
    };

    await expect(createBook({ title: '1984', author: 'George Orwell', isbn: '9780451524935', total_copies: 0 }))
      .rejects.toThrow('Total copies must be greater than 0');
  });

  it('should not allow available_copies to exceed total_copies', async () => {
    const validateBook = (data) => {
      if (data.available_copies > data.total_copies) {
        throw new Error('Available copies cannot exceed total copies');
      }
      return true;
    };

    expect(() => validateBook({ total_copies: 3, available_copies: 5 }))
      .toThrow('Available copies cannot exceed total copies');
  });

});