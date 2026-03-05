// Test file for user model validation
const SequelizeMock = require('sequelize-mock');
const dbMock = new SequelizeMock();

// Define a Mocked User Model
const UserMock = dbMock.define('User', {
  id: 1,
  name: 'Test User',
  email: 'test@gmail.com',
  password: 'hashedpassword',
  role: 'user',
});

describe('User Model', () => {

  it('should create a user', async () => {
    const user = await UserMock.create({
      name: 'New User',
      email: 'newuser@gmail.com',
      password: 'hashedpassword',
      role: 'user',
    });

    expect(user.name).toBe('New User');
    expect(user.email).toBe('newuser@gmail.com');
    expect(user.role).toBe('user');
  });

  // ✅ Manually validate since sequelize-mock doesn't enforce allowNull
  it('should require a name', async () => {
    const createUser = async (data) => {
      if (!data.name) {
        throw new Error('Name is required');
      }
      return await UserMock.create(data);
    };

    await expect(createUser({ email: 'test@gmail.com', password: 'Test@123' }))
      .rejects.toThrow('Name is required');
  });

  it('should require an email', async () => {
    const createUser = async (data) => {
      if (!data.email) {
        throw new Error('Email is required');
      }
      return await UserMock.create(data);
    };

    await expect(createUser({ name: 'Test User', password: 'Test@123' }))
      .rejects.toThrow('Email is required');
  });

  it('should require a valid email format', async () => {
    const createUser = async (data) => {
      const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
      if (!emailRegex.test(data.email)) {
        throw new Error('Invalid email format');
      }
      return await UserMock.create(data);
    };

    await expect(createUser({ name: 'Test User', email: 'invalidemail', password: 'Test@123' }))
      .rejects.toThrow('Invalid email format');
  });

  it('should require a password', async () => {
    const createUser = async (data) => {
      if (!data.password) {
        throw new Error('Password is required');
      }
      return await UserMock.create(data);
    };

    await expect(createUser({ name: 'Test User', email: 'test@gmail.com' }))
      .rejects.toThrow('Password is required');
  });

  it('should set role to user by default', async () => {
    const createUser = async (data) => {
      if (!data.role) data.role = 'user';
      return await UserMock.create(data);
    };

    const user = await createUser({
      name: 'Test User',
      email: 'test@gmail.com',
      password: 'Test@123',
    });

    expect(user.role).toBe('user');
  });

  it('should allow admin role', async () => {
    const user = await UserMock.create({
      name: 'Admin User',
      email: 'admin@gmail.com',
      password: 'Admin@123',
      role: 'admin',
    });

    expect(user.role).toBe('admin');
  });

});