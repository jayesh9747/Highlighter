import mongoose from "mongoose";
import { MongoMemoryServer } from "mongodb-memory-server";
import request from "supertest";
import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";
import { createApp } from "../app.js";

const app = createApp();
let mongo: MongoMemoryServer;

async function register(email: string) {
  const response = await request(app)
    .post("/auth/register")
    .send({ email, password: "password123", name: "Tester" })
    .expect(201);
  return response.body.token as string;
}

beforeAll(async () => {
  mongo = await MongoMemoryServer.create();
  await mongoose.connect(mongo.getUri());
});

beforeEach(async () => {
  await mongoose.connection.db?.dropDatabase();
});

afterAll(async () => {
  await mongoose.disconnect();
  await mongo.stop();
});

describe("auth", () => {
  it("registers, logs in, and returns the current user", async () => {
    await register("user@example.com");

    const login = await request(app)
      .post("/auth/login")
      .send({ email: "user@example.com", password: "password123" })
      .expect(200);

    expect(login.body.token).toEqual(expect.any(String));

    const me = await request(app)
      .get("/me")
      .set("Authorization", `Bearer ${login.body.token}`)
      .expect(200);

    expect(me.body.user.email).toBe("user@example.com");
  });

  it("rejects protected routes without a token", async () => {
    await request(app).get("/me").expect(401);
  });
});

describe("highlights", () => {
  it("creates, lists, updates, searches, and deletes highlights scoped to the user", async () => {
    const token = await register("owner@example.com");
    const otherToken = await register("other@example.com");

    const created = await request(app)
      .post("/highlights")
      .set("Authorization", `Bearer ${token}`)
      .send({
        url: "https://example.com/article?b=2&a=1#section",
        domain: "example.com",
        pageTitle: "Article",
        selectedText: "important text",
        note: "first note",
        color: "yellow",
        startOffset: 4,
        endOffset: 18,
        prefixText: "An ",
        suffixText: " appears",
        domPath: "body/0/p/0",
        occurrenceIndex: 0
      })
      .expect(201);

    const id = created.body.highlight.id;
    const list = await request(app)
      .get("/highlights")
      .query({ url: "https://example.com/article?a=1&b=2" })
      .set("Authorization", `Bearer ${token}`)
      .expect(200);

    expect(list.body.items).toHaveLength(1);
    expect(list.body.items[0].selectedText).toBe("important text");

    await request(app)
      .put(`/highlights/${id}`)
      .set("Authorization", `Bearer ${otherToken}`)
      .send({ note: "stolen" })
      .expect(404);

    const updated = await request(app)
      .put(`/highlights/${id}`)
      .set("Authorization", `Bearer ${token}`)
      .send({ note: "updated note", color: "green" })
      .expect(200);

    expect(updated.body.highlight.note).toBe("updated note");

    const search = await request(app)
      .get("/search")
      .query({ q: "updated" })
      .set("Authorization", `Bearer ${token}`)
      .expect(200);

    expect(search.body.items).toHaveLength(1);

    await request(app).delete(`/highlights/${id}`).set("Authorization", `Bearer ${token}`).expect(204);
  });

  it("normalizes ChatGPT conversation URLs so the same chat restores across URL noise", async () => {
    const token = await register("chatgpt@example.com");

    await request(app)
      .post("/highlights")
      .set("Authorization", `Bearer ${token}`)
      .send({
        url: "https://chatgpt.com/c/chat-123?model=gpt-5#turn",
        domain: "chatgpt.com",
        pageTitle: "Important Chat - ChatGPT",
        sourceApp: "chatgpt",
        conversationId: "chat-123",
        conversationTitle: "Important Chat",
        messageRole: "assistant",
        messageIndex: 2,
        selectedText: "important answer",
        startOffset: 0,
        endOffset: 16,
        prefixText: "",
        suffixText: "",
        domPath: "",
        occurrenceIndex: 0
      })
      .expect(201);

    const list = await request(app)
      .get("/highlights")
      .query({ url: "https://chat.openai.com/c/chat-123?temporary-chat=false" })
      .set("Authorization", `Bearer ${token}`)
      .expect(200);

    expect(list.body.items).toHaveLength(1);
    expect(list.body.items[0]).toMatchObject({
      sourceApp: "chatgpt",
      conversationId: "chat-123",
      conversationTitle: "Important Chat",
      messageRole: "assistant",
      messageIndex: 2
    });
  });
});
