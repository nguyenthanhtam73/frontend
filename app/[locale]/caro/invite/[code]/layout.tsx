import type { ReactNode } from "react";

import { MergedMessagesLayout } from "@/components/i18n/merged-messages-layout";

import "@/components/mascot/game/be-da-caro.css";
import "@/components/mascot/game/be-da-caro-guest.css";

/** Public: a friend opens this from a chat, with no account. */
export default function CaroInviteLayout({ children }: { children: ReactNode }) {
  return <MergedMessagesLayout namespaces={["mascot"]}>{children}</MergedMessagesLayout>;
}
