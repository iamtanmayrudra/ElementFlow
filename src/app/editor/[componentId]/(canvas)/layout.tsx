import { SiteFooter } from "@/components/layout/site-footer";

// The editor is a full-height tool whose toolbar acts as its header, so it
// keeps the shared footer as a slim bar instead of the full workspace frame.
export default function EditorCanvasLayout({
  children,
}: LayoutProps<"/editor/[componentId]">) {
  return (
    <div className="relative flex h-screen flex-col overflow-hidden">
      <div className="min-h-0 flex-1">{children}</div>
      <SiteFooter compact />
    </div>
  );
}
