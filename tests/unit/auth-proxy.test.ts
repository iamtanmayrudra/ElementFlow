import { beforeAll, describe, expect, it } from "vitest";
import { NextRequest } from "next/server";
import { proxy } from "@/proxy";
import { createSessionToken } from "@/services/auth/session";

const SECRET = "p".repeat(40);

function request(path: string, cookie?: string) {
  return new NextRequest(`http://localhost${path}`, {
    headers: cookie ? { cookie } : {},
  });
}

describe("proxy gate", () => {
  beforeAll(() => {
    process.env.COMPOFORGE_SESSION_SECRET = SECRET;
  });

  it("sends anonymous visitors on protected pages to sign-in, keeping the destination", () => {
    const response = proxy(request("/editor/hero-section?tab=export"));
    expect(response.status).toBe(307);
    expect(response.headers.get("location")).toBe(
      "http://localhost/login?next=%2Feditor%2Fhero-section%3Ftab%3Dexport",
    );
  });

  it("refuses a forged cookie", () => {
    const response = proxy(request("/dashboard", "compoforge_session=forged.value"));
    expect(response.status).toBe(307);
  });

  it("refuses an expired session", () => {
    const token = createSessionToken("user-1", SECRET, 1_000, 1);
    expect(proxy(request("/dashboard", `compoforge_session=${token}`)).status).toBe(307);
  });

  it("lets a valid session through", () => {
    const token = createSessionToken("user-1", SECRET);
    const response = proxy(request("/dashboard", `compoforge_session=${token}`));
    expect(response.headers.get("location")).toBeNull();
  });

  it("does not gate public pages", () => {
    expect(proxy(request("/login")).headers.get("location")).toBeNull();
    expect(proxy(request("/")).headers.get("location")).toBeNull();
  });
});
