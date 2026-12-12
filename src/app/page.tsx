import { FlowchartLanding } from "@/components/home/flowchart-landing";
import { AppShell } from "@/components/layout/app-shell";

export const dynamic = "force-dynamic";

export default async function HomePage({
  searchParams,
}: {
  searchParams: Promise<{ capture?: string }>;
}) {
  const resolvedParams = await searchParams;
  const isCaptureMode = resolvedParams.capture === "1";

  return (
    <AppShell>
      <main className={isCaptureMode ? "capture-mode" : undefined}>
        <FlowchartLanding isCaptureMode={isCaptureMode} />
      </main>
    </AppShell>
  );
}
