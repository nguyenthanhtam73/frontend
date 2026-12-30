import { setRequestLocale } from "next-intl/server";

import { HandoffFlow } from "@/components/handoff/handoff-flow";

export default async function HandoffPage({
  params,
}: {
  params: Promise<{ locale: string }>;
}) {
  const { locale } = await params;
  setRequestLocale(locale);
  return <HandoffFlow />;
}
