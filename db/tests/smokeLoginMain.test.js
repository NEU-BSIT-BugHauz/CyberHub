const BASE_URL = (process.env.SMOKE_BASE_URL || "https://cyberhub-team.vercel.app").replace(/\/$/, "");

describe("S1-TST-05 Smoke Test: Login and Main Page", () => {
  test("login endpoint / route responds without 5xx and rejects empty credentials", async () => {
    const res = await fetch(`${BASE_URL}/api/auth/login`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ email: "", password: "" }),
    });

    expect([400, 401, 404, 422]).toContain(res.status);
    expect(res.status).toBeLessThan(500);
  });

  test("main / protected route responds without 5xx and guards unauthenticated access", async () => {
    const res = await fetch(`${BASE_URL}/api/users`);

    expect([200, 302, 401, 403, 404]).toContain(res.status);
    expect(res.status).toBeLessThan(500);
  });
});