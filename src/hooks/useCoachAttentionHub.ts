import { useQuery } from "@tanstack/react-query";
import { formCheckActionQueueService } from "@/services/formCheckActionQueueService";
import { useFormCheckPendingCount } from "@/hooks/useFormCheckPendingCount";
import { useNotificationInbox } from "@/hooks/useNotificationInbox";
import { useChatInbox, useChatUnreadTotal } from "@/hooks/useChatBadges";
import { buildCoachAttentionModel } from "@/utils/coachAttentionHub";
import type { AdminNotification } from "@/types/user";

export const COACH_ATTENTION_QUERY_KEY = ["coach-attention-hub"] as const;

function filterOtherNotifications(
  items: AdminNotification[],
): AdminNotification[] {
  return items.filter(
    (n) =>
      !n.type.includes("FORM_CHECK") &&
      n.type !== "CHAT_MESSAGE" &&
      n.type !== "CLIENT_UPLOAD_FAILED" &&
      n.type !== "CLIENT_ERROR",
  );
}

export function useCoachAttentionHub(panelOpen: boolean) {
  const { data: pendingCount = 0 } = useFormCheckPendingCount();
  const { data: chatUnreadTotal = 0 } = useChatUnreadTotal();
  const { formCheckGroups, otherItems } = useNotificationInbox();
  const shouldLoadChatInbox = panelOpen || chatUnreadTotal > 0;
  const { data: chatInbox = [] } = useChatInbox({ poll: shouldLoadChatInbox });

  const queueQuery = useQuery({
    queryKey: [...COACH_ATTENTION_QUERY_KEY, "queue"],
    queryFn: () =>
      formCheckActionQueueService.list({
        tab: "needs_reply",
        limit: 8,
        offset: 0,
      }),
    staleTime: 12_000,
    refetchInterval: () =>
      typeof document !== "undefined" && document.visibilityState === "visible"
        ? 30_000
        : false,
    refetchIntervalInBackground: false,
    refetchOnWindowFocus: true,
  });

  const model = buildCoachAttentionModel({
    queueItems: queueQuery.data?.items ?? [],
    queueNeedsReplyCount:
      queueQuery.data?.tabCounts?.needs_reply ??
      queueQuery.data?.items?.length ??
      0,
    formCheckGroups,
    chatInbox: shouldLoadChatInbox ? chatInbox : [],
    chatUnreadFallback: chatUnreadTotal,
    pendingFormCheckCount: pendingCount,
    otherNotifications: filterOtherNotifications(otherItems),
  });

  return {
    model,
    isLoading: panelOpen && queueQuery.isLoading && !queueQuery.data,
    refetch: queueQuery.refetch,
  };
}
