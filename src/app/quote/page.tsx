import type { Metadata } from "next";
import { SiteHeader } from "@/components/SiteHeader";
import { SiteFooter } from "@/components/SiteFooter";
import { QuoteForm } from "@/components/QuoteForm";

export const metadata: Metadata = {
  title: "Get a Free Motorbike Quote | Cash For Bikes UK",
  description: "Tell us about your motorbike and get a free, no-obligation cash quote.",
};

export default async function QuotePage({
  searchParams,
}: {
  searchParams: Promise<{ reg?: string }>;
}) {
  const { reg } = await searchParams;

  return (
    <div className="min-h-screen bg-background text-foreground">
      <SiteHeader />
      <section className="mx-auto max-w-3xl px-4 py-12 md:px-8 md:py-16">
        <QuoteForm key={reg ?? ""} initialReg={reg ?? ""} />
      </section>
      <SiteFooter />
    </div>
  );
}
