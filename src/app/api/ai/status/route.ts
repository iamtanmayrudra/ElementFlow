import { connection } from "next/server";
import { userFromRequest } from "@/services/auth/accounts";
import { resolveProviderKind } from "@/services/ai/provider-factory";

// Read at request time: the provider depends on runtime environment variables.
// Signed-in users only: the answer reveals how the server is configured.
export async function GET(request: Request) {
  await connection();
  if (!(await userFromRequest(request))) {
    return Response.json(
      { ok: false, error: { code: "unauthorized", message: "Sign in to continue." } },
      { status: 401 },
    );
  }
  return Response.json({ provider: resolveProviderKind() });
}
