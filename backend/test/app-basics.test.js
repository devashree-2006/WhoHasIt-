const { describe, before, after, test } = require("node:test");
const assert = require("node:assert/strict");
const app = require("../app");

describe("database-free API checks", () => {
  let server;
  let baseUrl;

  before(async () => {
    server = app.listen(0);
    await new Promise((resolve, reject) => {
      server.once("listening", resolve);
      server.once("error", reject);
    });
    baseUrl = `http://127.0.0.1:${server.address().port}`;
  });

  after(async () => {
    if (server) await new Promise((resolve) => server.close(resolve));
  });

  test("health route responds", async () => {
    const response = await fetch(baseUrl);
    assert.equal(response.status, 200);
    assert.equal(await response.text(), "WhoHasIt Backend is Running!");
  });

  test("protected item, lending, and notification routes reject missing tokens", async () => {
    for (const route of ["/api/items", "/api/lendings", "/api/notifications"]) {
      const response = await fetch(`${baseUrl}${route}`);
      assert.equal(response.status, 401, `${route} should require a token`);
      assert.equal((await response.json()).message, "Not authorized. Please login.");
    }
  });

  test("CORS permits the configured frontend origin", async () => {
    const response = await fetch(baseUrl, { headers: { Origin: "http://localhost:5173" } });
    assert.equal(response.status, 200);
    assert.equal(response.headers.get("access-control-allow-origin"), "http://localhost:5173");
  });

  test("CORS rejects an unconfigured browser origin without exposing details", async () => {
    const response = await fetch(baseUrl, { headers: { Origin: "https://untrusted.invalid" } });
    assert.equal(response.status, 400);
    assert.deepEqual(await response.json(), { message: "This request could not be processed." });
  });

  test("malformed JSON receives a clear 400 response", async () => {
    const response = await fetch(`${baseUrl}/api/auth/register`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: "{invalid"
    });
    assert.equal(response.status, 400);
    assert.deepEqual(await response.json(), { message: "This request could not be processed." });
  });

  test("oversized JSON receives a clear 413 response", async () => {
    const response = await fetch(`${baseUrl}/api/auth/register`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ name: "x".repeat(40_000) })
    });
    assert.equal(response.status, 413);
    assert.deepEqual(await response.json(), { message: "This request is too large." });
  });
});
