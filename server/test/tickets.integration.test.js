import assert from "node:assert/strict";
import { after, before, beforeEach, test } from "node:test";
import mongoose from "mongoose";
import { MongoMemoryServer } from "mongodb-memory-server";
import request from "supertest";
import app from "../src/app.js";
import { errorHandler } from "../src/middleware/errorHandler.js";
import Ticket from "../src/models/Ticket.js";

let memoryServer;
let databaseUri;

const ticketPayload = (overrides = {}) => ({
  title: "Checkout latency",
  description: "Elevated latency during checkout",
  service: "checkout",
  team: "payments",
  severity: "P1",
  createdBy: "on-call",
  ...overrides,
});

before(async () => {
  memoryServer = await MongoMemoryServer.create();
  databaseUri = memoryServer.getUri();
  await mongoose.connect(databaseUri);
  await Ticket.init();
});

beforeEach(async () => {
  await Ticket.deleteMany({});
});

after(async () => {
  await mongoose.disconnect();
  await memoryServer.stop();
});

test("creates, reads, updates, and deletes tickets with server timeline entries", async () => {
  const createdResponse = await request(app)
    .post("/api/tickets")
    .send(ticketPayload())
    .expect(201);
  const created = createdResponse.body.data;

  assert.equal(created.version, 1);
  assert.equal(created.timeline.length, 1);
  assert.equal(created.timeline[0].action, "created");
  assert.equal(created.timeline[0].actor, "on-call");

  const fetched = await request(app).get(`/api/tickets/${created._id}`).expect(200);
  assert.equal(fetched.body.data.title, "Checkout latency");

  const updatedResponse = await request(app)
    .patch(`/api/tickets/${created._id}`)
    .send({ version: 1, status: "investigating", assignee: "sam" })
    .expect(200);
  assert.equal(updatedResponse.body.data.version, 2);
  assert.equal(updatedResponse.body.data.timeline.length, 2);
  assert.equal(updatedResponse.body.data.timeline[1].action, "updated");
  assert.equal(updatedResponse.body.data.timeline[1].actor, "ops");
  assert.equal(updatedResponse.body.data.timeline[1].changes.status, "investigating");

  const attributedUpdate = await request(app)
    .patch(`/api/tickets/${created._id}`)
    .send({ version: 2, status: "mitigating", actor: "incident-commander" })
    .expect(200);
  assert.equal(attributedUpdate.body.data.version, 3);
  assert.equal(attributedUpdate.body.data.timeline[2].actor, "incident-commander");
  assert.equal(attributedUpdate.body.data.createdBy, "on-call");
  assert.equal(attributedUpdate.body.data.actor, undefined);

  await request(app)
    .patch(`/api/tickets/${created._id}`)
    .send({ version: 3, createdBy: "another-user" })
    .expect(400);

  await request(app).delete(`/api/tickets/${created._id}`).expect(204);
  await request(app).get(`/api/tickets/${created._id}`).expect(404);
});

test("filters and paginates tickets", async () => {
  await Ticket.create([
    ticketPayload({
      title: "Checkout latency",
      service: "checkout",
      status: "open",
      assignee: "sam",
    }),
    ticketPayload({
      title: "Payment timeout",
      service: "payments",
      status: "investigating",
      severity: "P2",
      assignee: "lee",
    }),
    ticketPayload({
      title: "Old checkout issue",
      service: "checkout",
      status: "resolved",
      severity: "P3",
      assignee: "sam",
    }),
  ]);

  const response = await request(app)
    .get("/api/tickets")
    .query({
      status: "open",
      severity: "P1",
      service: "checkout",
      assignee: "sam",
      search: "latency",
      page: 1,
      limit: 1,
    })
    .expect(200);

  assert.equal(response.body.data.length, 1);
  assert.equal(response.body.data[0].title, "Checkout latency");
  assert.deepEqual(response.body.pagination, {
    page: 1,
    limit: 1,
    total: 1,
    totalPages: 1,
  });
});

test("returns status and severity counts from the aggregation endpoint", async () => {
  await Ticket.create([
    ticketPayload({ title: "Incident one", status: "open", severity: "P1" }),
    ticketPayload({ title: "Incident two", status: "mitigating", severity: "P2" }),
    ticketPayload({ title: "Incident three", status: "resolved", severity: "P2" }),
  ]);

  const { body } = await request(app).get("/api/tickets/stats").expect(200);
  assert.deepEqual(body.data, {
    total: 3,
    byStatus: { open: 1, investigating: 0, mitigating: 1, resolved: 1 },
    bySeverity: { P1: 1, P2: 2, P3: 0, P4: 0 },
  });
});

test("rejects duplicate active incidents but allows a new incident after resolution", async () => {
  const created = await request(app)
    .post("/api/tickets")
    .send(ticketPayload())
    .expect(201);

  const duplicate = await request(app)
    .post("/api/tickets")
    .send(ticketPayload())
    .expect(409);
  assert.equal(duplicate.body.error.code, "DUPLICATE_ACTIVE_TICKET");

  await request(app)
    .patch(`/api/tickets/${created.body.data._id}`)
    .send({ version: 1, status: "resolved" })
    .expect(200);

  await request(app).post("/api/tickets").send(ticketPayload()).expect(201);
});

test("rejects stale optimistic-concurrency versions", async () => {
  const created = await request(app)
    .post("/api/tickets")
    .send(ticketPayload())
    .expect(201);

  await request(app)
    .patch(`/api/tickets/${created.body.data._id}`)
    .send({ version: 1, status: "investigating" })
    .expect(200);

  const stale = await request(app)
    .patch(`/api/tickets/${created.body.data._id}`)
    .send({ version: 1, status: "mitigating" })
    .expect(409);
  assert.equal(stale.body.error.code, "VERSION_CONFLICT");
});

test("returns 400 for malformed ids and Zod validation failures", async () => {
  const badId = await request(app).get("/api/tickets/not-an-id").expect(400);
  assert.equal(badId.body.error.code, "VALIDATION_ERROR");

  const invalidBody = await request(app)
    .post("/api/tickets")
    .send(ticketPayload({ severity: "P0", title: "" }))
    .expect(400);
  assert.equal(invalidBody.body.error.code, "VALIDATION_ERROR");
  assert.ok(Array.isArray(invalidBody.body.error.details));
});

test("returns 404 for a valid but missing ticket id", async () => {
  const missingId = new mongoose.Types.ObjectId().toString();
  const response = await request(app).get(`/api/tickets/${missingId}`).expect(404);
  assert.equal(response.body.error.code, "NOT_FOUND");
});

test("returns 404 when updating or deleting a valid but missing ticket id", async () => {
  const missingId = new mongoose.Types.ObjectId().toString();

  const updateResponse = await request(app)
    .patch(`/api/tickets/${missingId}`)
    .send({ version: 1, status: "investigating" })
    .expect(404);
  assert.equal(updateResponse.body.error.code, "NOT_FOUND");

  const deleteResponse = await request(app)
    .delete(`/api/tickets/${missingId}`)
    .expect(404);
  assert.equal(deleteResponse.body.error.code, "NOT_FOUND");
});

test("rejects updates that collide with another active ticket", async () => {
  const original = await request(app)
    .post("/api/tickets")
    .send(ticketPayload({ title: "Checkout latency", service: "checkout" }))
    .expect(201);
  await request(app)
    .post("/api/tickets")
    .send(ticketPayload({ title: "Payment timeout", service: "payments" }))
    .expect(201);

  const collision = await request(app)
    .patch(`/api/tickets/${original.body.data._id}`)
    .send({ version: 1, title: "Payment timeout", service: "payments" })
    .expect(409);

  assert.equal(collision.body.error.code, "DUPLICATE_ACTIVE_TICKET");
});

test("reports the database as disconnected and fails ticket requests immediately", async () => {
  const connectedHealth = await request(app).get("/health").expect(200);
  assert.deepEqual(connectedHealth.body, {
    status: "ok",
    db: "connected",
  });

  await mongoose.disconnect();
  const startedAt = Date.now();

  try {
    const [health, stats] = await Promise.all([
      request(app).get("/health"),
      request(app).get("/api/tickets/stats"),
    ]);

    assert.equal(health.status, 503);
    assert.deepEqual(health.body, {
      status: "degraded",
      db: "disconnected",
    });
    assert.equal(stats.status, 503);
    assert.equal(stats.body.error.code, "DATABASE_UNAVAILABLE");
    assert.ok(Date.now() - startedAt < 2000);
  } finally {
    await mongoose.connect(databaseUri);
    await Ticket.init();
  }
});

test("maps Mongoose validation errors to a 400 response", () => {
  let status;
  let body;
  const error = new mongoose.Error.ValidationError();

  errorHandler(
    error,
    {},
    {
      status(value) {
        status = value;
        return this;
      },
      json(value) {
        body = value;
      },
    },
    () => {},
  );

  assert.equal(status, 400);
  assert.equal(body.error.code, "VALIDATION_ERROR");
});
