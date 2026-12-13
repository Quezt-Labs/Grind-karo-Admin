import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { AlertTriangle } from "lucide-react";
import { BulkFormCheckCommentBar } from "@/components/shared/BulkFormCheckCommentBar";
import { FormCheckInboxExerciseCard } from "@/components/form-check/FormCheckInboxExerciseCard";
import type { ThreadFocusType } from "@/hooks/useFormCheckInboxRoute";
import type { BulkCommentResult } from "@/utils/bulkFormCheckComments";
import type { FormCheckInboxGroup } from "@/utils/groupFormCheckInboxItems";
import {
  formCheckExerciseDomId,
  formCheckVideoDomId,
} from "@/utils/groupFormCheckInboxItems";
import { scrollToPageElement } from "@/utils/scrollToPageElement";
import { cn } from "@/utils/cn";

export function FormCheckInboxExerciseList({
  exerciseGroups,
  pendingCount,
  onBulkApply,
  listKey,
  hasMore,
  onLoadMore,
  isLoadingMore = false,
  onAllPendingReviewed,
  showBulkBar = true,
  bulkBarSticky = true,
  bulkBarStickyTopClassName = "top-0",
  focusVideoId = null,
  focusCommentId = null,
  focusMessageId = null,
  focusThreadType = null,
  focusAction = null,
}: {
  exerciseGroups: FormCheckInboxGroup[];
  pendingCount: number;
  onBulkApply: (comment: string) => Promise<BulkCommentResult>;
  listKey?: string;
  hasMore?: boolean;
  onLoadMore?: () => void;
  isLoadingMore?: boolean;
  onAllPendingReviewed?: () => void;
  showBulkBar?: boolean;
  bulkBarSticky?: boolean;
  bulkBarStickyTopClassName?: string;
  focusVideoId?: string | null;
  focusCommentId?: string | null;
  focusMessageId?: string | null;
  focusThreadType?: ThreadFocusType | null;
  focusAction?: string | null;
}) {
  const cardRefs = useRef(new Map<string, HTMLElement>());
  const prevPendingRef = useRef(pendingCount);

  const focusGroupKey = useMemo(() => {
    for (const group of exerciseGroups) {
      if (
        focusVideoId &&
        group.videos.some((video) => video.id === focusVideoId)
      ) {
        return group.key;
      }
      if (
        focusCommentId &&
        group.videos.some((video) => video.coachCommentId === focusCommentId)
      ) {
        return group.key;
      }
    }
    return null;
  }, [exerciseGroups, focusVideoId, focusCommentId]);

  const deepLinkScrollKey = focusVideoId ?? focusCommentId;

  const defaultActiveKey =
    focusGroupKey ??
    exerciseGroups.find((g) => g.pendingCount > 0)?.key ??
    exerciseGroups[0]?.key ??
    null;

  const [activeKey, setActiveKey] = useState<string | null>(defaultActiveKey);
  const [prevListKey, setPrevListKey] = useState(listKey);
  const [prevDeepLinkScrollKey, setPrevDeepLinkScrollKey] =
    useState(deepLinkScrollKey);
  const [adoptedDeepLinkKey, setAdoptedDeepLinkKey] = useState<string | null>(
    deepLinkScrollKey && focusGroupKey ? deepLinkScrollKey : null,
  );

  if (listKey !== prevListKey) {
    setPrevListKey(listKey);
    setActiveKey(defaultActiveKey);
    setAdoptedDeepLinkKey(
      deepLinkScrollKey && focusGroupKey ? deepLinkScrollKey : null,
    );
  }

  // Deep-link: adopt focused exercise during render (not in an effect).
  if (deepLinkScrollKey !== prevDeepLinkScrollKey) {
    setPrevDeepLinkScrollKey(deepLinkScrollKey);
    if (focusGroupKey) {
      setActiveKey(focusGroupKey);
      setAdoptedDeepLinkKey(deepLinkScrollKey);
    } else {
      setAdoptedDeepLinkKey(null);
    }
  } else if (
    deepLinkScrollKey &&
    focusGroupKey &&
    adoptedDeepLinkKey !== deepLinkScrollKey
  ) {
    setActiveKey(focusGroupKey);
    setAdoptedDeepLinkKey(deepLinkScrollKey);
  }

  const scrollToCard = useCallback(
    (key: string, behavior: ScrollBehavior = "smooth") => {
      const el =
        cardRefs.current.get(key) ??
        document.getElementById(formCheckExerciseDomId(key));
      if (el) scrollToPageElement(el, { behavior });
    },
    [],
  );

  const scrollToFocusedVideo = useCallback(
    (videoId: string, behavior: ScrollBehavior = "smooth") => {
      const el = document.getElementById(formCheckVideoDomId(videoId));
      if (el) scrollToPageElement(el, { behavior });
    },
    [],
  );

  const goToExercise = useCallback(
    (key: string) => {
      scrollToCard(key);
      setActiveKey(key);
    },
    [scrollToCard],
  );

  // Deep link: scroll after list mounts / data loads (retries until target is in DOM).
  useEffect(() => {
    if (!deepLinkScrollKey || !focusGroupKey) return;

    let cancelled = false;
    const run = () => {
      if (cancelled) return;
      scrollToCard(focusGroupKey, "smooth");
      if (focusVideoId) {
        scrollToFocusedVideo(focusVideoId, "smooth");
      }
    };

    run();
    const t1 = window.setTimeout(run, 80);
    const t2 = window.setTimeout(run, 280);
    return () => {
      cancelled = true;
      window.clearTimeout(t1);
      window.clearTimeout(t2);
    };
  }, [
    deepLinkScrollKey,
    focusGroupKey,
    focusVideoId,
    exerciseGroups.length,
    scrollToCard,
    scrollToFocusedVideo,
  ]);

  useEffect(() => {
    if (
      prevPendingRef.current > 0 &&
      pendingCount === 0 &&
      onAllPendingReviewed
    ) {
      onAllPendingReviewed();
    }
    prevPendingRef.current = pendingCount;
  }, [pendingCount, onAllPendingReviewed]);

  const activeIndex = exerciseGroups.findIndex((g) => g.key === activeKey);
  const nextPendingGroup = exerciseGroups
    .slice(activeIndex + 1)
    .find((g) => g.pendingCount > 0);

  return (
    <div key={listKey} className="space-y-3">
      {hasMore ? (
        <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-amber-200 bg-amber-50 px-3 py-2 text-xs text-amber-900 dark:border-amber-800 dark:bg-amber-950/40 dark:text-amber-200">
          <div className="flex items-start gap-2">
            <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
            <p>
              More videos available. Use &ldquo;Needs review&rdquo; to narrow
              the list, or load more below.
            </p>
          </div>
          {onLoadMore ? (
            <button
              type="button"
              onClick={onLoadMore}
              disabled={isLoadingMore}
              className="shrink-0 rounded-md border border-amber-300 bg-white px-2.5 py-1 font-semibold text-amber-900 transition-colors hover:bg-amber-100 disabled:opacity-60 dark:border-amber-700 dark:bg-amber-900/40 dark:text-amber-100 dark:hover:bg-amber-900/70"
            >
              {isLoadingMore ? "Loading…" : "Load more"}
            </button>
          ) : null}
        </div>
      ) : null}

      {showBulkBar ? (
        <div className={cn(bulkBarSticky && "-mx-1 px-1 pb-2 pt-1")}>
          <BulkFormCheckCommentBar
            pendingCount={pendingCount}
            onApply={onBulkApply}
            sticky={bulkBarSticky}
            stickyTopClassName={bulkBarStickyTopClassName}
          />
        </div>
      ) : null}

      <div className="min-w-0 space-y-3">
        {exerciseGroups.map((group) => (
          <FormCheckInboxExerciseCard
            key={group.key}
            id={formCheckExerciseDomId(group.key)}
            ref={(el) => {
              if (el) cardRefs.current.set(group.key, el);
              else cardRefs.current.delete(group.key);
            }}
            videos={group.videos}
            showAthleteLink={false}
            focusVideoId={
              focusVideoId && group.videos.some((v) => v.id === focusVideoId)
                ? focusVideoId
                : null
            }
            focusCommentId={focusCommentId}
            focusMessageId={focusMessageId}
            focusThreadType={focusThreadType}
            focusAction={focusAction}
            isNavActive={group.key === activeKey}
            onGoToNextExercise={
              nextPendingGroup && group.key === activeKey
                ? () => goToExercise(nextPendingGroup.key)
                : undefined
            }
            hasNextPendingExercise={
              !!nextPendingGroup && group.key === activeKey
            }
          />
        ))}
      </div>
    </div>
  );
}
