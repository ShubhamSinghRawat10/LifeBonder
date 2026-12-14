import test from "node:test";
import assert from "node:assert/strict";
import jwt from "jsonwebtoken";
import { requireAuth } from "./requireAuth.js";

function createResponse() {
  return {
    statusCode: 200,
    status(code) { this.statusCode = code; return this; },
    json(body) { this.body = body; return this; },
  };
}

test("private routes reject missing bearer tokens", () => {
  const response = createResponse();
  requireAuth({ headers: {} }, response, () => assert.fail("must not continue"));
  assert.equal(response.statusCode, 401);
});

test("private routes reject invalid tokens", () => {
  const previous = process.env.JWT_SECRET;
  process.env.JWT_SECRET = "auth-test-secret";
  try {
    const response = createResponse();
    requireAuth({ headers: { authorization: "Bearer invalid" } }, response, () => assert.fail("must not continue"));
    assert.equal(response.statusCode, 401);
  } finally {
    if (previous === undefined) delete process.env.JWT_SECRET;
    else process.env.JWT_SECRET = previous;
  }
});

test("private routes attach verified account identity", () => {
  const previous = process.env.JWT_SECRET;
  process.env.JWT_SECRET = "auth-test-secret";
  try {
    const token = jwt.sign({ userId: "user-123", email: "person@example.test" }, process.env.JWT_SECRET);
    const request = { headers: { authorization: `Bearer ${token}` } };
    const response = createResponse();
    let continued = false;
    requireAuth(request, response, () => { continued = true; });
    assert.equal(continued, true);
    assert.deepEqual(request.user, { id: "user-123", email: "person@example.test" });
  } finally {
    if (previous === undefined) delete process.env.JWT_SECRET;
    else process.env.JWT_SECRET = previous;
  }
});
