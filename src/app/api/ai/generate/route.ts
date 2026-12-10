import { handleAIRequest } from "@/services/ai/request-handler";

export async function POST(request: Request) {
  return handleAIRequest(request, "generate");
}
