import { Suspense } from "react";
import { AppShell } from "@/components/layout/app-shell";
import { requireUser } from "@/services/auth/current-user";

// Export and version history share the workspace frame (header, sidebar,
// footer). They get a wider content area than regular pages.
export default function EditorToolsLayout({ children }: LayoutProps<"/editor/[componentId]">) {
  return (
    <Suspense fallback={null}>
      <SignedInShell>{children}</SignedInShell>
    </Suspense>
  );
}

async function SignedInShell({ children }: { children: React.ReactNode }) {
  const user = await requireUser();
  return (
    <AppShell userName={user.name} userEmail={user.email} width="wide">
      {children}
    </AppShell>
  );
}
