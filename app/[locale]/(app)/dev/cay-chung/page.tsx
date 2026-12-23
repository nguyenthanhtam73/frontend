import { TreeShot } from "@/components/mascot/game/tree-shot";

/** Local screenshots only. The dev layout answers 404 in production. */
export default async function CayChungShotPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const sp = await searchParams;
  const theme = sp.theme === "dark" ? "dark" : "light";
  return <TreeShot initialTheme={theme} />;
}
