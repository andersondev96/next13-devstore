import fs from "node:fs/promises";
import path from "node:path";
import { describe, it, expect, beforeEach, afterEach } from "vitest";

import { POST } from "@/app/api/auth/register/route";
import { hashPassword } from "@/lib/password";

const usersFilePath = path.join(process.cwd(), "src", "data", "users.json");

async function readUsers() {
  const content = await fs.readFile(usersFilePath, "utf-8");
  return JSON.parse(content);
}

describe("POST /api/auth/register", () => {
  let originalContent: string;

  beforeEach(async () => {
    originalContent = await fs.readFile(usersFilePath, "utf-8");
    await fs.writeFile(usersFilePath, "[]", "utf-8");
  });

  afterEach(async () => {
    await fs.writeFile(usersFilePath, originalContent, "utf-8");
  });

  it("creates an user and returns 201", async () => {
    const payload = {
      name: "Test User",
      email: "test@example.com",
      password: "Password1",
    };

    const req = new Request("http://localhost/api/auth/register", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
    });

    const res = await POST(req);
    const body = await res.json();

    expect(res.status).toBe(201);
    expect(body.email).toBe(payload.email);

    const users = await readUsers();
    expect(users.length).toBe(1);
    expect(users[0].email).toBe(payload.email);
    // password should be hashed
    expect(users[0].password).not.toBe(payload.password);
  });

  it("rejects duplicate email with 409", async () => {
    // create existing user
    await fs.writeFile(
      usersFilePath,
      JSON.stringify([
        {
          id: "u1",
          name: "X",
          email: "dup@example.com",
          password: await hashPassword("x"),
          image: null,
          createdAt: new Date().toISOString(),
          updatedAt: new Date().toISOString(),
          addresses: [],
          pendingEmail: null,
          emailVerificationPending: false,
          emailVerificationSentAt: null,
        },
      ]),
      "utf-8",
    );

    const payload = {
      name: "Test User",
      email: "dup@example.com",
      password: "Password1",
    };
    const req = new Request("http://localhost/api/auth/register", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
    });

    const res = await POST(req);
    const body = await res.json();

    expect(res.status).toBe(409);
    expect(body.message).toMatch(/já está cadastrado/);
  });
});
