import { SiteHeader } from "@/components/layout/site-header";
import { SiteFooter } from "@/components/layout/site-footer";
import { BackButton } from "@/components/ui/back-button";
import { LegalNav } from "@/features/legal/legal-nav";
import { LEGAL_DOCS } from "@/features/legal/business";

export default function LegalLayout({ children }: LayoutProps<"/">) {
  return (
    <>
      <SiteHeader />
      <main className="mx-auto max-w-6xl px-4 pb-20 pt-6 sm:px-6">
        <BackButton fallback="/" className="mb-8" />
        <div className="grid grid-cols-[minmax(0,1fr)] gap-8 lg:grid-cols-[250px_minmax(0,1fr)] lg:gap-12">
          <aside className="min-w-0 lg:sticky lg:top-28 lg:self-start">
            <p className="mb-3 hidden px-4 text-xs font-semibold uppercase tracking-wider text-sb-variant lg:block">Legal</p>
            <LegalNav docs={LEGAL_DOCS} />
          </aside>
          {children}
        </div>
      </main>
      <SiteFooter />
    </>
  );
}
