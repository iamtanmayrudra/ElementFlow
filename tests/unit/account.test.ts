import { describe, expect, it } from "vitest";
import {
  AuthError,
  changePassword,
  loginUser,
  registerUser,
  updateProfile,
} from "@/services/auth/auth-service";
import { createMemoryUserRepository } from "@/services/auth/user-store";

async function setup() {
  const repo = createMemoryUserRepository();
  const user = await registerUser(repo, {
    name: "Ada Lovelace",
    email: "ada@example.com",
    password: "first-password",
  });
  return { repo, user };
}

describe("updateProfile", () => {
  it("changes the display name and keeps the email", async () => {
    const { repo, user } = await setup();
    const updated = await updateProfile(repo, user.id, { name: "  Ada King  " });
    expect(updated).toEqual({ id: user.id, name: "Ada King", email: "ada@example.com", plan: "free" });
  });

  it("rejects an empty name", async () => {
    const { repo, user } = await setup();
    await expect(updateProfile(repo, user.id, { name: "   " })).rejects.toMatchObject({
      code: "invalid_input",
    });
  });

  it("reports a missing account", async () => {
    const { repo } = await setup();
    await expect(updateProfile(repo, "missing", { name: "Someone" })).rejects.toBeInstanceOf(
      AuthError,
    );
  });
});

describe("changePassword", () => {
  it("lets the user sign in with the new password only", async () => {
    const { repo, user } = await setup();
    await changePassword(repo, user.id, {
      currentPassword: "first-password",
      newPassword: "second-password",
    });
    await expect(
      loginUser(repo, { email: "ada@example.com", password: "second-password" }),
    ).resolves.toMatchObject({ id: user.id });
    await expect(
      loginUser(repo, { email: "ada@example.com", password: "first-password" }),
    ).rejects.toMatchObject({ code: "invalid_credentials" });
  });

  it("does not change anything when the current password is wrong", async () => {
    const { repo, user } = await setup();
    await expect(
      changePassword(repo, user.id, {
        currentPassword: "not-the-password",
        newPassword: "second-password",
      }),
    ).rejects.toMatchObject({ code: "invalid_credentials" });
    await expect(
      loginUser(repo, { email: "ada@example.com", password: "first-password" }),
    ).resolves.toMatchObject({ id: user.id });
  });

  it("rejects a new password equal to the current one", async () => {
    const { repo, user } = await setup();
    await expect(
      changePassword(repo, user.id, {
        currentPassword: "first-password",
        newPassword: "first-password",
      }),
    ).rejects.toMatchObject({ code: "invalid_input" });
  });

  it("rejects a short new password", async () => {
    const { repo, user } = await setup();
    await expect(
      changePassword(repo, user.id, { currentPassword: "first-password", newPassword: "short" }),
    ).rejects.toMatchObject({ code: "invalid_input" });
  });
});
