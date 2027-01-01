import {
  registrationAdsCount,
  registrationOrganicCount,
} from "@/lib/admin/registrations-by-source";
import type { AdminRegistrationSourceDay } from "@/lib/types/admin-registrations";

export function RegistrationSourceChannelCell({
  total,
  organic,
  adsLabel,
  organicLabel,
}: {
  total: number;
  organic: number;
  adsLabel: string;
  organicLabel: string;
}) {
  const ads = registrationAdsCount(total, organic);
  const showSplit = organic > 0;
  return (
    <td className="px-2 py-2.5 text-right align-top">
      <div className="tabular-nums">{total}</div>
      {showSplit ? (
        <div className="mt-0.5 text-[10px] leading-snug text-muted-foreground">
          <div className="whitespace-nowrap">
            {adsLabel} {ads}
          </div>
          <div className="whitespace-nowrap">
            {organicLabel} {organic}
          </div>
        </div>
      ) : null}
    </td>
  );
}

export function tiktokOrganic(day: AdminRegistrationSourceDay): number {
  return registrationOrganicCount(day, "tiktok");
}

export function facebookOrganic(day: AdminRegistrationSourceDay): number {
  return registrationOrganicCount(day, "facebook");
}