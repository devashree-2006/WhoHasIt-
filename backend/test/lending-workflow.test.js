const { test } = require("node:test");
const assert = require("node:assert/strict");
const mongoose = require("mongoose");
const crypto = require("crypto");
require("dotenv").config({ path: ".env.test", override: false, quiet: true });
process.env.JWT_SECRET ||= crypto.randomBytes(48).toString("base64url");
const app = require("../app");
const Item = require("../models/Item");
const Lending = require("../models/Lending");
const Notification = require("../models/Notification");
const User = require("../models/User");

const testMongoUri = process.env.WHO_HAS_IT_TEST_MONGO_URI;
const requestedTestDatabase = process.env.WHO_HAS_IT_TEST_DB_NAME;

test("two users can complete the lending, extension, return, notification, and logout workflow", {
  skip: process.env.WHO_HAS_IT_RUN_DB_TESTS === "1" && testMongoUri
    ? false
    : "Database workflow is opt-in; set WHO_HAS_IT_RUN_DB_TESTS=1 with a dedicated *_test URI to run it."
}, async () => {
  const parsedUri = new URL(testMongoUri);
  const uriDatabase = decodeURIComponent(parsedUri.pathname.replace(/^\//, ""));
  const databaseName = requestedTestDatabase || uriDatabase;
  assert.equal(databaseName.toLowerCase(), "whohasit_test", "Refusing to run against any database other than whohasit_test");
  assert.ok(!uriDatabase || uriDatabase.toLowerCase().endsWith("_test"), "Refusing to use a URI path that is not a test database");

  parsedUri.pathname = `/${databaseName}`;
  if (!parsedUri.searchParams.has("authSource")) parsedUri.searchParams.set("authSource", "admin");
  await mongoose.connect(parsedUri.toString(), { dbName: databaseName, serverSelectionTimeoutMS: 5000 });
  const server = app.listen(0);
  await new Promise((resolve, reject) => {
    server.once("listening", resolve);
    server.once("error", reject);
  });

  const baseUrl = `http://127.0.0.1:${server.address().port}/api`;
  const unique = `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
  const ownerEmail = `owner-${unique}@example.test`;
  const borrowerEmail = `borrower-${unique}@example.test`;
  const ownerPassword = crypto.randomBytes(32).toString("base64url");
  const borrowerPassword = crypto.randomBytes(32).toString("base64url");
  const userIds = [];
  const lendingIds = [];
  let itemId;

  const call = async (path, { method = "GET", token, body } = {}) => {
    const response = await fetch(`${baseUrl}${path}`, {
      method,
      headers: {
        ...(body ? { "Content-Type": "application/json" } : {}),
        ...(token ? { Authorization: `Bearer ${token}` } : {})
      },
      ...(body ? { body: JSON.stringify(body) } : {})
    });
    const data = await response.json();
    return { status: response.status, data };
  };

  try {
    const ownerRegistration = await call("/auth/register", { method: "POST", body: { name: "Owner", email: ownerEmail.toUpperCase(), password: ownerPassword } });
    const borrowerRegistration = await call("/auth/register", { method: "POST", body: { name: "Borrower", email: borrowerEmail, password: borrowerPassword } });
    assert.equal(ownerRegistration.status, 201);
    assert.equal(borrowerRegistration.status, 201);
    userIds.push(ownerRegistration.data.user.id, borrowerRegistration.data.user.id);

    const ownerLogin = await call("/auth/login", { method: "POST", body: { email: ownerEmail, password: ownerPassword } });
    const borrowerLogin = await call("/auth/login", { method: "POST", body: { email: borrowerEmail.toUpperCase(), password: borrowerPassword } });
    assert.equal(ownerLogin.status, 200);
    assert.equal(borrowerLogin.status, 200);
    const ownerToken = ownerLogin.data.token;
    let borrowerToken = borrowerLogin.data.token;

    const addedItem = await call("/items", { method: "POST", token: ownerToken, body: { name: "Test book", category: "Books", description: "Integration item" } });
    assert.equal(addedItem.status, 201);
    itemId = addedItem.data.item._id;
    assert.equal((await call("/items", { token: borrowerToken })).data.count, 0);

    const dueDate = new Date();
    dueDate.setDate(dueDate.getDate() + 3);
    const dueDateText = dueDate.toISOString().slice(0, 10);
    const createdLoan = await call("/lendings", { method: "POST", token: ownerToken, body: { itemId, borrowerEmail: borrowerEmail.toUpperCase(), expectedReturnDate: dueDateText } });
    assert.equal(createdLoan.status, 201);
    assert.equal(createdLoan.data.lending.qrToken, undefined, "The lender must not receive the return QR secret");
    lendingIds.push(createdLoan.data.lending._id);

    const ownerLoans = await call("/lendings", { token: ownerToken });
    const borrowerLoans = await call("/lendings", { token: borrowerToken });
    const ownerLoan = ownerLoans.data.lendings[0];
    const borrowerLoan = borrowerLoans.data.lendings[0];
    assert.equal(ownerLoan.qrToken, undefined);
    assert.ok(borrowerLoan.qrToken, "The borrower receives the QR code for returning the item");
    assert.equal((await call(`/lendings/${ownerLoan._id}/acknowledge`, { method: "PUT", token: ownerToken, body: {} })).status, 409);
    assert.equal((await call("/lendings/confirm-return", { method: "POST", token: borrowerToken, body: { qrToken: borrowerLoan.qrToken } })).status, 403);

    assert.equal((await call(`/lendings/${borrowerLoan._id}/acknowledge`, { method: "PUT", token: borrowerToken, body: {} })).status, 200);

    const extendedDate = new Date(dueDate);
    extendedDate.setDate(extendedDate.getDate() + 2);
    const extendedDateText = extendedDate.toISOString().slice(0, 10);
    assert.equal((await call(`/lendings/${borrowerLoan._id}/extension`, { method: "POST", token: borrowerToken, body: { requestedReturnDate: extendedDateText } })).status, 200);
    assert.equal((await call(`/lendings/${borrowerLoan._id}/extension/respond`, { method: "PUT", token: ownerToken, body: { action: "approved" } })).status, 200);

    const ownerNotifications = await call("/notifications", { token: ownerToken });
    const borrowerNotifications = await call("/notifications", { token: borrowerToken });
    assert.ok(ownerNotifications.data.notifications.some((notification) => notification.type === "extension"));
    assert.ok(ownerNotifications.data.notifications.some((notification) => notification.message.includes("confirmed receiving")));
    assert.ok(borrowerNotifications.data.notifications.some((notification) => notification.message.includes("approved")));
    assert.ok(borrowerNotifications.data.notifications.some((notification) => notification.type === "return" || notification.message.includes("lent you")));

    const borrowerNotificationId = borrowerNotifications.data.notifications[0]._id;
    assert.equal((await call(`/notifications/${borrowerNotificationId}/read`, { method: "PUT", token: ownerToken, body: {} })).status, 404);
    assert.equal((await call(`/notifications/${borrowerNotificationId}/read`, { method: "PUT", token: borrowerToken, body: {} })).status, 200);

    const returned = await call("/lendings/confirm-return", { method: "POST", token: ownerToken, body: { qrToken: borrowerLoan.qrToken } });
    assert.equal(returned.status, 200);
    assert.equal(returned.data.lending.qrToken, undefined);
    assert.equal((await call("/lendings/confirm-return", { method: "POST", token: ownerToken, body: { qrToken: borrowerLoan.qrToken } })).status, 404);
    assert.equal((await Item.findById(itemId)).availability, "available");

    assert.equal((await call("/auth/logout", { method: "POST", token: borrowerToken, body: {} })).status, 200);
    assert.equal((await call("/lendings", { token: borrowerToken })).status, 401);
    const relogin = await call("/auth/login", { method: "POST", body: { email: borrowerEmail, password: borrowerPassword } });
    assert.equal(relogin.status, 200);
    borrowerToken = relogin.data.token;
    assert.equal((await call("/lendings", { token: borrowerToken })).status, 200);

    assert.equal((await call(`/items/${itemId}`, { method: "DELETE", token: ownerToken })).status, 200);
  } finally {
    await Notification.deleteMany({ recipient: { $in: userIds } });
    await Lending.deleteMany({ $or: [{ lender: { $in: userIds } }, { borrower: { $in: userIds } }] });
    if (itemId) await Item.deleteMany({ _id: itemId });
    if (userIds.length) await User.deleteMany({ _id: { $in: userIds } });
    await new Promise((resolve) => server.close(resolve));
    await mongoose.disconnect();
  }
});
