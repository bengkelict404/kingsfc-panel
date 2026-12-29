import { PublicHeader } from "@/components/PublicHeader";
import { PaymentWizard } from "@/components/PaymentWizard";

export const dynamic = "force-dynamic";

export default async function PayPage({
  searchParams,
}: {
  searchParams: Promise<{ matchId?: string }>;
}) {
  const { matchId } = await searchParams;

  return (
    <div className="min-h-screen bg-slate-50 pb-16">
      <PublicHeader />
      <main className="mx-auto max-w-2xl px-4 pt-4">
        <PaymentWizard initialMatchId={matchId} />
      </main>
    </div>
  );
}
