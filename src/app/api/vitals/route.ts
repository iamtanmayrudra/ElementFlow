import {
  MAX_VITALS_BODY_BYTES,
  formatWebVitalLog,
  parseWebVitalBody,
} from "@/services/monitoring/web-vitals";

export async function POST(request: Request): Promise<Response> {
  const declared = Number(request.headers.get("content-length") ?? "0");
  if (declared > MAX_VITALS_BODY_BYTES) {
    return new Response(null, { status: 413 });
  }

  const text = await request.text();
  const result = parseWebVitalBody(text);
  if (!result.ok) {
    const status = result.reason === "too-large" ? 413 : 400;
    return new Response(null, { status });
  }

  console.info(formatWebVitalLog(result.report));
  return new Response(null, { status: 204 });
}
