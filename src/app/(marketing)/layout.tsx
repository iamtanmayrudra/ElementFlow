import { PublicHeader } from "@/components/layout/public-header";
import { SiteFooter } from "@/components/layout/site-footer";

export default function MarketingLayout({ children }: LayoutProps<"/">) {
  return (
    <>
      <PublicHeader />
      <div className="flex-1">{children}</div>
      <SiteFooter />
    </>
  );
}
