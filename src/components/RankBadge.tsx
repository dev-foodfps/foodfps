import { RANK_LABELS } from "@/hooks/useDisplayRanks";

/** Small rank tag shown next to a player's name; renders nothing for regular users. */
export const RankBadge = ({ rank }: { rank: string | null }) => {
  if (!rank || !RANK_LABELS[rank]) return null;
  return (
    <span className="ml-1 inline-block rounded bg-primary/15 px-1 py-0.5 align-middle text-[10px] font-bold leading-none text-primary">
      {RANK_LABELS[rank]}
    </span>
  );
};
