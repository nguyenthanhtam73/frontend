import { RoomShot } from "@/components/mascot/game/room-shot";
import { phongDevParamsFromSearch } from "@/lib/mascot/game/phong-dev-params";

/** Local QA for in-room Lịch chăm da sheet. Dev layout returns 404 in production. */
export default async function PhongDevPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const sp = await searchParams;
  return <RoomShot dev={phongDevParamsFromSearch(sp)} />;
}