import type { ReactNode } from "react";

import { MergedMessagesLayout } from "@/components/i18n/merged-messages-layout";
import { HOI_DAP_MESSAGE_NAMESPACES } from "@/lib/i18n/client-messages";

export default function HoiDapLayout({ children }: { children: ReactNode }) {
  return <MergedMessagesLayout namespaces={HOI_DAP_MESSAGE_NAMESPACES}>{children}</MergedMessagesLayout>;
}