import { Suspense } from "react";
import { requireUser } from "@/services/auth/current-user";

// Every editor route needs a signed-in user, so the check lives above both
// the canvas and the tools groups.
export default function EditorLayout({ children }: LayoutProps<"/editor/[componentId]">) {
  return (
    <Suspense fallback={null}>
      <EditorGate>{children}</EditorGate>
    </Suspense>
  );
}

async function EditorGate({ children }: { children: React.ReactNode }) {
  await requireUser();
  return children;
}
