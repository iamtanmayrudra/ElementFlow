/**
 * Pull one JSON value out of model text. Models sometimes wrap JSON in a code
 * fence or add a sentence around it; anything else is a failure.
 */
export function extractJson(text: string): unknown {
  const trimmed = text.trim();

  const candidates: string[] = [trimmed];
  const fenced = /```(?:json)?\s*([\s\S]*?)```/i.exec(trimmed);
  if (fenced) candidates.push(fenced[1].trim());
  const first = trimmed.indexOf("{");
  const last = trimmed.lastIndexOf("}");
  if (first !== -1 && last > first) {
    candidates.push(trimmed.slice(first, last + 1));
  }

  for (const candidate of candidates) {
    try {
      return JSON.parse(candidate);
    } catch {
      // try the next candidate
    }
  }
  throw new SyntaxError("The reply did not contain a valid JSON object.");
}
