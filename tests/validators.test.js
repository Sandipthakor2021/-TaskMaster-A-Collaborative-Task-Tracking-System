const { registerSchema, loginSchema } = require('../src/validators/authValidator');
const { createTaskSchema, listTasksQuerySchema } = require('../src/validators/taskValidator');
const { createTeamSchema } = require('../src/validators/teamValidator');

describe('authValidator', () => {
  test('registerSchema accepts valid registration input', () => {
    const result = registerSchema.safeParse({
      body: { name: 'Ada Lovelace', email: 'ada@example.com', password: 'supersecret123' },
      query: {},
      params: {},
    });
    expect(result.success).toBe(true);
  });

  test('registerSchema rejects short passwords', () => {
    const result = registerSchema.safeParse({
      body: { name: 'Ada', email: 'ada@example.com', password: 'short' },
      query: {},
      params: {},
    });
    expect(result.success).toBe(false);
  });

  test('registerSchema rejects invalid email', () => {
    const result = registerSchema.safeParse({
      body: { name: 'Ada', email: 'not-an-email', password: 'supersecret123' },
      query: {},
      params: {},
    });
    expect(result.success).toBe(false);
  });

  test('loginSchema requires both email and password', () => {
    const result = loginSchema.safeParse({ body: { email: 'a@b.com' }, query: {}, params: {} });
    expect(result.success).toBe(false);
  });
});

describe('taskValidator', () => {
  test('createTaskSchema accepts a minimal valid task', () => {
    const result = createTaskSchema.safeParse({
      body: { title: 'Write README' },
      query: {},
      params: {},
    });
    expect(result.success).toBe(true);
  });

  test('createTaskSchema rejects an empty title', () => {
    const result = createTaskSchema.safeParse({
      body: { title: '' },
      query: {},
      params: {},
    });
    expect(result.success).toBe(false);
  });

  test('createTaskSchema rejects invalid status enum values', () => {
    const result = createTaskSchema.safeParse({
      body: { title: 'Task', status: 'not-a-real-status' },
      query: {},
      params: {},
    });
    expect(result.success).toBe(false);
  });

  test('listTasksQuerySchema coerces page/limit to numbers', () => {
    const result = listTasksQuerySchema.safeParse({
      body: {},
      params: {},
      query: { page: '2', limit: '10', status: 'open' },
    });
    expect(result.success).toBe(true);
    expect(result.data.query.page).toBe(2);
    expect(result.data.query.limit).toBe(10);
  });
});

describe('teamValidator', () => {
  test('createTeamSchema requires a name of at least 2 characters', () => {
    const result = createTeamSchema.safeParse({ body: { name: 'A' }, query: {}, params: {} });
    expect(result.success).toBe(false);
  });

  test('createTeamSchema accepts a valid team', () => {
    const result = createTeamSchema.safeParse({
      body: { name: 'Engineering', description: 'Core eng team' },
      query: {},
      params: {},
    });
    expect(result.success).toBe(true);
  });
});
