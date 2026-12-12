import type { ChatInboxItem } from "@/types/chat";
import type { AdminNotification } from "@/types/user";
import type { FormCheckActionQueueItem } from "@/services/formCheckActionQueueService";
import {
  FORM_CHECK_ACTION_QUEUE_PATH,
  FORM_CHECK_INBOX_PATH,
} from "@/lib/formCheckNavRoutes";
import { buildFormCheckThreadRoute } from "@/utils/formCheckRoutes";
import {
  formCheckMeta,
  type FormCheckInboxGroup,
} from "@/utils/notificationInboxDisplay";

export type AttentionLaneId =
  | "form_check_reply"
  | "chat"
  | "form_check_review"
  | "updates";

export type AttentionItem = {
  id: string;
  lane: AttentionLaneId;
  title: string;
  subtitle: string;
  href: string;
  sortAt: number;
};

export type AttentionLaneSummary = {
  lane: AttentionLaneId;
  label: string;
  count: number;
  href: string;
};

export type CoachAttentionModel = {
  items: AttentionItem[];
  badgeCount: number;
  lanes: AttentionLaneSummary[];
};

const PAYMENT_TYPES = new Set([
  "COACHING_SUBSCRIPTION_PAID",
  "PROGRAM_PURCHASE_PAID",
  "BOOK_PURCHASE_PAID",
]);

function queueItemToAttention(item: FormCheckActionQueueItem): AttentionItem {
  const title =
    item.athleteName?.trim() || item.athleteEmail?.trim() || "Athlete";
  const subtitle =
    item.videoReference?.trim() ||
    item.latestCommentPreview?.trim() ||
    "Form-check thread needs your reply";
  return {
    id: `fc-queue:${item.id}`,
    lane: "form_check_reply",
    title,
    subtitle,
    href: buildFormCheckThreadRoute(
      {
        userId: item.athleteId,
        videoId: item.videoId,
        commentId: item.commentId,
        messageId: item.messageId,
        threadType: item.threadType,
      },
      "reply",
    ),
    sortAt: Date.parse(item.latestActivityAt) || Date.now(),
  };
}

function formCheckGroupToAttention(group: FormCheckInboxGroup): AttentionItem {
  const primary = group.notifications[0]!;
  const meta = group.meta;
  const count = group.notifications.length;
  return {
    id: `fc-group:${group.key}`,
    lane: "form_check_reply",
    title: meta.athleteName?.trim() || primary.title,
    subtitle:
      count > 1
        ? `${count} updates · ${meta.preview}`
        : meta.preview || primary.message,
    href: buildFormCheckThreadRoute({
      userId: meta.userId,
      videoId: meta.videoId,
      commentId: meta.commentId,
      messageId: meta.messageId,
      threadType: meta.threadType,
    }),
    sortAt: Date.parse(primary.createdAt) || Date.now(),
  };
}

function chatItemToAttention(item: ChatInboxItem): AttentionItem {
  const name = item.userName?.trim() || item.userEmail?.trim() || "Athlete";
  const preview = item.latestMessage?.content?.trim() || "New message";
  return {
    id: `chat:${item.userId}`,
    lane: "chat",
    title: name,
    subtitle: preview,
    href: `/chat?userId=${encodeURIComponent(item.userId)}`,
    sortAt: Date.parse(item.latestMessage.createdAt) || Date.now(),
  };
}

function paymentNotificationToAttention(n: AdminNotification): AttentionItem {
  return {
    id: `pay:${n.id}`,
    lane: "updates",
    title: n.title,
    subtitle: n.message,
    href: "/payments-ops",
    sortAt: Date.parse(n.createdAt) || Date.now(),
  };
}

export function buildCoachAttentionModel(input: {
  queueItems: FormCheckActionQueueItem[];
  queueNeedsReplyCount: number;
  formCheckGroups: FormCheckInboxGroup[];
  chatInbox: ChatInboxItem[];
  /** When inbox list isn't loaded yet, keep chat lane visible on the badge. */
  chatUnreadFallback?: number;
  pendingFormCheckCount: number;
  otherNotifications: AdminNotification[];
  maxItemsPerLane?: number;
}): CoachAttentionModel {
  const max = input.maxItemsPerLane ?? 5;
  const items: AttentionItem[] = [];

  const queueSlice = input.queueItems.slice(0, max);
  if (queueSlice.length > 0) {
    items.push(...queueSlice.map(queueItemToAttention));
  } else {
    items.push(
      ...input.formCheckGroups.slice(0, max).map(formCheckGroupToAttention),
    );
  }

  const unreadChat = input.chatInbox
    .filter((row) => row.unreadCount > 0)
    .sort(
      (a, b) =>
        Date.parse(b.latestMessage.createdAt) -
        Date.parse(a.latestMessage.createdAt),
    )
    .slice(0, max)
    .map(chatItemToAttention);
  items.push(...unreadChat);

  if (input.pendingFormCheckCount > 0) {
    items.push({
      id: "fc-pending-review",
      lane: "form_check_review",
      title: `${input.pendingFormCheckCount} video${
        input.pendingFormCheckCount === 1 ? "" : "s"
      } waiting for review`,
      subtitle: "Open the inbox and leave coach feedback on new uploads.",
      href: `${FORM_CHECK_INBOX_PATH}?review=pending`,
      sortAt: Date.now(),
    });
  }

  const paymentAlerts = input.otherNotifications
    .filter((n) => PAYMENT_TYPES.has(n.type))
    .slice(0, 3)
    .map(paymentNotificationToAttention);
  items.push(...paymentAlerts);

  items.sort((a, b) => b.sortAt - a.sortAt);

  const needsReplyCount =
    input.queueNeedsReplyCount > 0
      ? input.queueNeedsReplyCount
      : input.formCheckGroups.length;
  const inboxChatCount = input.chatInbox.filter(
    (row) => row.unreadCount > 0,
  ).length;
  const chatCount =
    inboxChatCount > 0
      ? inboxChatCount
      : Math.max(0, input.chatUnreadFallback ?? 0);
  const reviewLaneCount = input.pendingFormCheckCount > 0 ? 1 : 0;
  const updatesCount = paymentAlerts.length;

  const allLanes: AttentionLaneSummary[] = [
    {
      lane: "form_check_reply",
      label: "Threads need reply",
      count: needsReplyCount,
      href: `${FORM_CHECK_ACTION_QUEUE_PATH}?tab=needs_reply`,
    },
    {
      lane: "chat",
      label: "Unread chats",
      count: chatCount,
      href: "/chat",
    },
    {
      lane: "form_check_review",
      label: "Videos to review",
      count: input.pendingFormCheckCount,
      href: `${FORM_CHECK_INBOX_PATH}?review=pending`,
    },
    {
      lane: "updates",
      label: "Payments & updates",
      count: updatesCount,
      href: "/payments-ops",
    },
  ];
  const lanes = allLanes.filter((lane) => lane.count > 0);

  const badgeCount =
    needsReplyCount + chatCount + reviewLaneCount + updatesCount;

  return { items, badgeCount, lanes };
}

/** Used when merging notification fallbacks — export for tests */
export function notificationGroupKey(n: AdminNotification): string {
  return formCheckMeta(n).groupKey;
}
