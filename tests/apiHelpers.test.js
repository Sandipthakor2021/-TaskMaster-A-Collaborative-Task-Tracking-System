const ApiError = require('../src/utils/ApiError');
const ApiResponse = require('../src/utils/ApiResponse');

describe('ApiError', () => {
  test('badRequest creates a 400 error', () => {
    const err = ApiError.badRequest('bad input', ['detail1']);
    expect(err.statusCode).toBe(400);
    expect(err.message).toBe('bad input');
    expect(err.details).toEqual(['detail1']);
    expect(err.isOperational).toBe(true);
  });

  test('unauthorized defaults to a sensible message', () => {
    const err = ApiError.unauthorized();
    expect(err.statusCode).toBe(401);
    expect(err.message).toBe('Not authorized');
  });

  test('notFound creates a 404 error', () => {
    const err = ApiError.notFound('Task not found');
    expect(err.statusCode).toBe(404);
  });

  test('is an instance of Error', () => {
    const err = ApiError.internal();
    expect(err).toBeInstanceOf(Error);
  });
});

describe('ApiResponse', () => {
  function mockRes() {
    return {
      statusCode: null,
      body: null,
      status(code) {
        this.statusCode = code;
        return this;
      },
      json(payload) {
        this.body = payload;
        return this;
      },
    };
  }

  test('marks success true for status codes under 400', () => {
    const response = new ApiResponse(200, { id: 1 }, 'OK');
    expect(response.success).toBe(true);
  });

  test('marks success false for status codes 400+', () => {
    const response = new ApiResponse(404, null, 'Not found');
    expect(response.success).toBe(false);
  });

  test('send() writes the expected status and body', () => {
    const res = mockRes();
    new ApiResponse(201, { id: 'abc' }, 'Created').send(res);
    expect(res.statusCode).toBe(201);
    expect(res.body).toEqual({
      success: true,
      message: 'Created',
      data: { id: 'abc' },
    });
  });

  test('includes meta when provided (used for pagination)', () => {
    const res = mockRes();
    new ApiResponse(200, [], 'Success', { total: 0, page: 1 }).send(res);
    expect(res.body.meta).toEqual({ total: 0, page: 1 });
  });
});
