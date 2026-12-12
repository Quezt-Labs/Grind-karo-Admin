import { useEffect, useMemo, useRef, useState } from "react";
import { useNavigate } from "react-router-dom";
import type { LucideIcon } from "lucide-react";
import {
  ChevronRight,
  MessageCircle,
  Sparkles,
  Video,
  Wallet,
  X,
} from "lucide-react";
import { cn } from "@/utils/cn";
import { useCoachAttentionHub } from "@/hooks/useCoachAttentionHub";
import type { AttentionItem, AttentionLaneId } from "@/utils/coachAttentionHub";

const LANE_ICONS: Record<AttentionLaneId, LucideIcon> = {
  form_check_reply: Video,
  chat: MessageCircle,
  form_check_review: Video,
  updates: Wallet,
};

function laneTone(lane: AttentionLaneId): string {
  switch (lane) {
    case "form_check_reply":
      return "bg-indigo-50 text-indigo-700 dark:bg-indigo-950/40 dark:text-indigo-200";
    case "chat":
      return "bg-violet-50 text-violet-700 dark:bg-violet-950/40 dark:text-violet-200";
    case "form_check_review":
      return "bg-amber-50 text-amber-800 dark:bg-amber-950/35 dark:text-amber-200";
    case "updates":
      return "bg-emerald-50 text-emerald-800 dark:bg-emerald-950/35 dark:text-emerald-200";
    default:
      return "bg-gray-100 text-gray-700 dark:bg-gray-800 dark:text-gray-200";
  }
}

function LaneSection({
  lane,
  label,
  items,
  onOpen,
}: {
  lane: AttentionLaneId;
  label: string;
  items: AttentionItem[];
  onOpen: (href: string) => void;
}) {
  if (items.length === 0) return null;
  const SectionIcon = LANE_ICONS[lane];
  return (
    <section className="border-b border-gray-100 px-3 py-2 last:border-b-0 dark:border-gray-700/80">
      <div className="mb-1.5 flex items-center gap-2 px-1">
        <SectionIcon className="h-3.5 w-3.5 text-gray-500 dark:text-gray-400" />
        <h4 className="text-[11px] font-bold uppercase tracking-wide text-gray-500 dark:text-gray-400">
          {label}
        </h4>
      </div>
      <ul className="space-y-1">
        {items.map((item) => {
          const ItemIcon = LANE_ICONS[item.lane];
          return (
            <li key={item.id}>
              <button
                type="button"
                onClick={() => onOpen(item.href)}
                className="flex w-full items-start gap-2.5 rounded-xl px-2 py-2.5 text-left transition-colors hover:bg-gray-50 dark:hover:bg-gray-700/50"
              >
                <span
                  className={cn(
                    "mt-0.5 shrink-0 rounded-lg p-2",
                    laneTone(item.lane),
                  )}
                >
                  <ItemIcon className="h-3.5 w-3.5" />
                </span>
                <span className="min-w-0 flex-1">
                  <span className="block truncate text-sm font-semibold text-gray-900 dark:text-white">
                    {item.title}
                  </span>
                  <span className="mt-0.5 block line-clamp-2 text-xs leading-snug text-gray-500 dark:text-gray-400">
                    {item.subtitle}
                  </span>
                </span>
                <ChevronRight className="mt-2 h-4 w-4 shrink-0 text-gray-400" />
              </button>
            </li>
          );
        })}
      </ul>
    </section>
  );
}

export function CoachAttentionHub() {
  const [open, setOpen] = useState(false);
  const panelRef = useRef<HTMLDivElement>(null);
  const navigate = useNavigate();
  const { model, isLoading } = useCoachAttentionHub(open);

  useEffect(() => {
    function handleClickOutside(e: MouseEvent) {
      if (panelRef.current && !panelRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    }
    if (open) document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, [open]);

  const grouped = useMemo(() => {
    const map: Record<AttentionLaneId, AttentionItem[]> = {
      form_check_reply: [],
      chat: [],
      form_check_review: [],
      updates: [],
    };
    for (const item of model.items) {
      map[item.lane].push(item);
    }
    return map;
  }, [model.items]);

  const laneLabels: Record<AttentionLaneId, string> = {
    form_check_reply: "Athlete waiting on you",
    chat: "Unread messages",
    form_check_review: "New uploads to review",
    updates: "Payments & updates",
  };

  function openHref(href: string) {
    navigate(href);
    setOpen(false);
  }

  const badge = model.badgeCount;

  return (
    <div className="relative" ref={panelRef}>
      <button
        type="button"
        onClick={() => setOpen((prev) => !prev)}
        className={cn(
          "relative rounded-lg p-2 transition-colors",
          open
            ? "bg-primary-50 text-primary-700 dark:bg-primary-900/30 dark:text-primary-300"
            : "hover:bg-gray-100 dark:hover:bg-gray-700",
        )}
        title="Coach hub — grouped priorities with deep links"
        aria-label="Open coach attention hub"
      >
        <span
          className={cn(
            "flex h-8 w-8 items-center justify-center rounded-full",
            badge > 0
              ? "bg-gradient-to-br from-primary-500 via-violet-500 to-indigo-600 text-white shadow-md shadow-indigo-500/25"
              : "bg-gray-100 text-gray-600 dark:bg-gray-700 dark:text-gray-200",
          )}
        >
          <Sparkles className="h-4 w-4" />
        </span>
        {badge > 0 ? (
          <span className="absolute -right-0.5 -top-0.5 flex h-4.5 min-w-4.5 items-center justify-center rounded-full bg-rose-500 px-1 text-[10px] font-bold text-white ring-2 ring-white dark:ring-gray-800">
            {badge > 99 ? "99+" : badge}
          </span>
        ) : null}
      </button>

      {open ? (
        <div className="absolute right-0 top-full z-50 mt-2 w-[min(100vw-1.5rem,26rem)] overflow-hidden rounded-2xl border border-gray-200/80 bg-white shadow-xl dark:border-gray-600 dark:bg-gray-900 sm:w-[28rem]">
          <HubPanelHeader onClose={() => setOpen(false)} />

          {model.lanes.length > 0 ? (
            <div className="flex flex-wrap gap-1.5 border-b border-gray-100 px-3 py-2 dark:border-gray-700">
              {model.lanes.map((lane) => (
                <button
                  key={lane.lane}
                  type="button"
                  onClick={() => openHref(lane.href)}
                  className="rounded-full bg-gray-100 px-2.5 py-1 text-[10px] font-semibold text-gray-700 transition-colors hover:bg-gray-200 dark:bg-gray-800 dark:text-gray-200 dark:hover:bg-gray-700"
                >
                  {lane.label} · {lane.count}
                </button>
              ))}
            </div>
          ) : null}

          <div className="max-h-[min(70vh,24rem)] overflow-y-auto">
            {isLoading ? (
              <p className="px-4 py-8 text-center text-sm text-gray-500">
                Loading your queue…
              </p>
            ) : model.items.length === 0 ? (
              <HubEmptyState />
            ) : (
              (Object.keys(laneLabels) as AttentionLaneId[]).map((lane) => (
                <LaneSection
                  key={lane}
                  lane={lane}
                  label={laneLabels[lane]}
                  items={grouped[lane]}
                  onOpen={openHref}
                />
              ))
            )}
          </div>

          <p className="border-t border-gray-100 px-3 py-2 text-[10px] leading-snug text-gray-400 dark:border-gray-700 dark:text-gray-500">
            Grouped priorities — use the bell icon only for the full raw
            notification feed.
          </p>
        </div>
      ) : null}
    </div>
  );
}

function HubPanelHeader({ onClose }: { onClose: () => void }) {
  return (
    <div className="flex items-start justify-between gap-2 border-b border-gray-100 px-4 py-3 dark:border-gray-700">
      <div>
        <p className="text-sm font-semibold text-gray-900 dark:text-white">
          Coach hub
        </p>
        <p className="mt-0.5 text-xs text-gray-500 dark:text-gray-400">
          Important work, one tap — form checks, chat, reviews.
        </p>
      </div>
      <button
        type="button"
        onClick={onClose}
        className="rounded-md p-1 hover:bg-gray-100 dark:hover:bg-gray-800"
        aria-label="Close coach hub"
      >
        <X className="h-4 w-4 text-gray-400" />
      </button>
    </div>
  );
}

function HubEmptyState() {
  return (
    <div className="flex flex-col items-center px-6 py-10 text-center">
      <div className="mb-3 flex h-12 w-12 items-center justify-center rounded-2xl bg-primary/10">
        <Sparkles className="h-6 w-6 text-primary" />
      </div>
      <p className="text-sm font-semibold text-gray-900 dark:text-white">
        You&apos;re clear for now
      </p>
      <p className="mt-1 text-xs text-gray-500 dark:text-gray-400">
        New athlete replies and chats will stack here instead of flooding the
        bell.
      </p>
    </div>
  );
}
