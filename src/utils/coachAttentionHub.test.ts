import { describe, expect, it } from "vitest";
import { buildCoachAttentionModel } from "./coachAttentionHub";

describe("buildCoachAttentionModel", () => {
  it("prioritizes action queue threads over raw notification groups", () => {
    const model = buildCoachAttentionModel({
      queueItems: [
        {
          id: "q1",
          athleteId: "u1",
          athleteName: "Riya",
          athleteEmail: null,
          videoReference: "Squat · Set 2",
          latestCommentPreview: "Thanks coach",
          latestActivityAt: "2026-03-01T10:00:00.000Z",
          priority: "P0",
          state: "needs_reply",
          stateReason: null,
          threadType: "workout",
          videoId: "v1",
          commentId: "c1",
          messageId: null,
          overdueAt: null,
          unreadCount: 1,
          repliesRemaining: null,
          replyBlocked: false,
          replyLockReason: null,
          uploadIncidentBlocking: null,
          uploadIncidentCount: null,
          uploadIncidentState: null,
          uploadIncidentHint: null,
          groupedCount: 1,
        },
      ],
      queueNeedsReplyCount: 2,
      formCheckGroups: [],
      chatInbox: [],
      pendingFormCheckCount: 0,
      otherNotifications: [],
    });

    expect(model.items[0]?.title).toBe("Riya");
    expect(model.items[0]?.href).toContain("userId=u1");
    expect(model.badgeCount).toBe(2);
  });

  it("adds pending review lane without inflating per-video badge", () => {
    const model = buildCoachAttentionModel({
      queueItems: [],
      queueNeedsReplyCount: 0,
      formCheckGroups: [],
      chatInbox: [],
      pendingFormCheckCount: 4,
      otherNotifications: [],
    });

    expect(model.items.some((i) => i.id === "fc-pending-review")).toBe(true);
    expect(model.badgeCount).toBe(1);
    expect(model.lanes.find((l) => l.lane === "form_check_review")?.count).toBe(
      4,
    );
  });
});
