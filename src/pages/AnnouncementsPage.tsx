import { useMemo, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  Headphones,
  Megaphone,
  Plus,
  Pencil,
  Trash2,
  Type,
  Video,
} from "lucide-react";
import toast from "react-hot-toast";
import { PageHeader } from "@/components/ui/PageHeader";
import { Button } from "@/components/ui/Button";
import { Input } from "@/components/ui/Input";
import { Textarea } from "@/components/ui/Textarea";
import { DataTable } from "@/components/ui/DataTable";
import { ErrorAlert } from "@/components/ui/ErrorAlert";
import { Spinner } from "@/components/ui/Spinner";
import { StatusBadge } from "@/components/ui/StatusBadge";
import { ConfirmModal } from "@/components/shared/ConfirmModal";
import { MediaUploadField } from "@/components/shared/MediaUploadField";
import { Select } from "@/components/ui/Select";
import {
  Dialog,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/ShadDialog";
import { athleteEngagementService } from "@/services/athleteEngagementService";
import { programService } from "@/services/programService";
import type { Column } from "@/types/dashboard";
import type {
  Announcement,
  AnnouncementKind,
  AnnouncementAudience,
  CoachingAnnouncementTier,
} from "@/types/athleteEngagement";
import { cn } from "@/utils/cn";

type Row = {
  id: string;
  kind: string;
  audience: string;
  title: string;
  preview: string;
  sortOrder: number;
  isActive: string;
};

const SEGMENT_SELECTED =
  "border-primary-500 bg-primary-50 text-primary-700 dark:bg-primary-950/40 dark:text-primary-300";
const SEGMENT_IDLE =
  "border-gray-200 text-gray-600 hover:bg-gray-50 dark:border-gray-700 dark:text-gray-300 dark:hover:bg-gray-700/40";

const PROGRAM_AUDIENCE_PRESETS = [
  {
    value: "kickstart",
    label: "7-day kickstart (free home card)",
  },
] as const;

const AUDIENCE_TYPE_OPTIONS: Array<{
  value: AnnouncementAudience;
  label: string;
  description: string;
}> = [
  {
    value: "coaching",
    label: "Coaching",
    description: "Target MINI, MEGA, or ULTRA members",
  },
  {
    value: "program",
    label: "Program",
    description: "Program audience key (retail slug or kickstart)",
  },
];

const COACHING_TIER_OPTIONS: Array<{
  value: CoachingAnnouncementTier;
  label: string;
}> = [
  { value: "mini", label: "MINI" },
  { value: "mega", label: "MEGA" },
  { value: "ultra", label: "ULTRA" },
];

const KIND_OPTIONS: Array<{
  value: AnnouncementKind;
  label: string;
  icon: typeof Type;
}> = [
  { value: "text", label: "Text", icon: Type },
  { value: "audio", label: "Audio", icon: Headphones },
  { value: "video", label: "Video", icon: Video },
];

function audienceLabel(item: Announcement): string {
  if (item.audience === "program") {
    return `Program · ${item.audienceKey}`;
  }
  const tier =
    COACHING_TIER_OPTIONS.find((option) => option.value === item.audienceKey)
      ?.label ?? item.audienceKey.toUpperCase();
  return `Coaching · ${tier}`;
}

function kindLabel(kind: AnnouncementKind): string {
  return KIND_OPTIONS.find((option) => option.value === kind)?.label ?? kind;
}

function previewText(item: Announcement): string {
  if (item.kind === "text") {
    return item.text ?? "—";
  }
  if (item.kind === "audio") {
    return item.mediaUrl ?? "—";
  }
  return item.mediaUrl ?? item.title ?? "—";
}

function canSave(
  kind: AnnouncementKind,
  title: string,
  text: string,
  mediaUrl: string,
  youtubeUrl: string,
  audienceKey: string,
): boolean {
  if (!audienceKey.trim()) return false;
  if (kind === "text") return text.trim().length > 0;
  if (kind === "audio") {
    return title.trim().length > 0 && mediaUrl.trim().length > 0;
  }
  return (
    title.trim().length > 0 &&
    (mediaUrl.trim().length > 0 || youtubeUrl.trim().length > 0)
  );
}

function resolveVideoMediaUrl(
  uploadedUrl: string,
  youtubeUrl: string,
): string | undefined {
  const uploaded = uploadedUrl.trim();
  const youtube = youtubeUrl.trim();
  if (uploaded) return uploaded;
  if (youtube) return youtube;
  return undefined;
}

export function AnnouncementsPage() {
  const queryClient = useQueryClient();
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<Announcement | null>(null);
  const [deleteId, setDeleteId] = useState<string | null>(null);
  const [kind, setKind] = useState<AnnouncementKind>("text");
  const [audience, setAudience] = useState<AnnouncementAudience>("coaching");
  const [audienceKey, setAudienceKey] = useState("mega");
  const [title, setTitle] = useState("");
  const [text, setText] = useState("");
  const [author, setAuthor] = useState("");
  const [mediaUrl, setMediaUrl] = useState("");
  const [youtubeUrl, setYoutubeUrl] = useState("");
  const [sortOrder, setSortOrder] = useState("0");
  const [isActive, setIsActive] = useState(true);

  const { data, isLoading, isError } = useQuery({
    queryKey: ["admin-announcements"],
    queryFn: () => athleteEngagementService.listAnnouncements(),
  });

  const { data: programs = [] } = useQuery({
    queryKey: ["admin-programs"],
    queryFn: () => programService.getAll(),
  });

  const programCatalogOptions = useMemo(
    () =>
      programs.map((program) => ({
        value: program.slug,
        label: program.name,
      })),
    [programs],
  );

  const programQuickPickOptions = useMemo(
    () => [...PROGRAM_AUDIENCE_PRESETS, ...programCatalogOptions],
    [programCatalogOptions],
  );

  const programQuickPickValue = programQuickPickOptions.some(
    (o) => o.value === audienceKey,
  )
    ? audienceKey
    : "";

  const announcementMap = useMemo(() => {
    const map = new Map<string, Announcement>();
    data?.forEach((item) => map.set(item.id, item));
    return map;
  }, [data]);

  const saveMutation = useMutation({
    mutationFn: async () => {
      const resolvedMediaUrl =
        kind === "video"
          ? resolveVideoMediaUrl(mediaUrl, youtubeUrl)
          : mediaUrl.trim() || undefined;

      const payload = {
        kind,
        audience,
        audienceKey: audienceKey.trim(),
        title: title.trim() || undefined,
        text: text.trim() || undefined,
        author: author.trim() || undefined,
        mediaUrl: resolvedMediaUrl,
        sortOrder: parseInt(sortOrder, 10) || 0,
        isActive,
      };
      if (editing) {
        return athleteEngagementService.updateAnnouncement(editing.id, payload);
      }
      return athleteEngagementService.createAnnouncement(payload);
    },
    onSuccess: () => {
      toast.success(editing ? "Announcement updated" : "Announcement created");
      queryClient.invalidateQueries({ queryKey: ["admin-announcements"] });
      closeModal();
    },
    onError: () => {
      toast.error("Could not save announcement");
    },
  });

  const deleteMutation = useMutation({
    mutationFn: (id: string) => athleteEngagementService.deleteAnnouncement(id),
    onSuccess: () => {
      toast.success("Announcement deleted");
      queryClient.invalidateQueries({ queryKey: ["admin-announcements"] });
      setDeleteId(null);
    },
  });

  function openCreate() {
    setEditing(null);
    setKind("text");
    setAudience("coaching");
    setAudienceKey("mega");
    setTitle("");
    setText("");
    setAuthor("");
    setMediaUrl("");
    setYoutubeUrl("");
    setSortOrder("0");
    setIsActive(true);
    setModalOpen(true);
  }

  function openEdit(item: Announcement) {
    setEditing(item);
    setKind(item.kind);
    setAudience(item.audience ?? "coaching");
    setAudienceKey(item.audienceKey ?? "mega");
    setTitle(item.title ?? "");
    setText(item.text ?? "");
    setAuthor(item.author ?? "");
    const url = item.mediaUrl ?? "";
    const isYoutube = Boolean(item.youtubeVideoId);
    if (item.kind === "video" && isYoutube) {
      setMediaUrl("");
      setYoutubeUrl(url);
    } else {
      setMediaUrl(url);
      setYoutubeUrl("");
    }
    setSortOrder(String(item.sortOrder));
    setIsActive(item.isActive);
    setModalOpen(true);
  }

  function closeModal() {
    setModalOpen(false);
    setEditing(null);
  }

  const saveAllowed = canSave(
    kind,
    title,
    text,
    mediaUrl,
    youtubeUrl,
    audienceKey,
  );

  const rows: Row[] = (data ?? []).map((item) => ({
    id: item.id,
    kind: kindLabel(item.kind),
    audience: audienceLabel(item),
    title: item.title ?? (item.kind === "text" ? "Text" : "—"),
    preview: previewText(item),
    sortOrder: item.sortOrder,
    isActive: item.isActive ? "Active" : "Inactive",
  }));

  const columns: Column<Row>[] = [
    { key: "kind", header: "Type", sortable: true },
    { key: "audience", header: "Audience", sortable: true },
    { key: "title", header: "Title", sortable: true },
    {
      key: "preview",
      header: "Preview",
      sortable: false,
      render: (value) => {
        const text = String(value ?? "");
        return (
          <span className="block max-w-[min(24rem,40vw)] truncate" title={text}>
            {text}
          </span>
        );
      },
    },
    { key: "sortOrder", header: "Order", sortable: true },
    {
      key: "isActive",
      header: "Status",
      sortable: true,
      render: (value) => (
        <StatusBadge status={value === "Active" ? "active" : "inactive"} />
      ),
    },
    {
      key: "id",
      header: "Actions",
      sortable: false,
      render: (value) => {
        const item = announcementMap.get(value as string);
        if (!item) return null;
        return (
          <div className="flex gap-1">
            <button
              type="button"
              onClick={() => openEdit(item)}
              aria-label="Edit announcement"
              className="rounded p-1.5 text-gray-500 hover:bg-gray-100 dark:hover:bg-gray-700"
            >
              <Pencil className="h-4 w-4" />
            </button>
            <button
              type="button"
              onClick={() => setDeleteId(item.id)}
              aria-label="Delete announcement"
              className="rounded p-1.5 text-gray-500 hover:bg-red-50 hover:text-red-600 dark:hover:bg-red-900/20"
            >
              <Trash2 className="h-4 w-4" />
            </button>
          </div>
        );
      },
    },
  ];

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <PageHeader
          title="Announcements"
          description="Text, audio, or video messages shown daily in the athlete app"
        />
        <Button onClick={openCreate}>
          <Plus className="h-4 w-4" />
          Add announcement
        </Button>
      </div>

      {isError && <ErrorAlert message="Failed to load announcements" />}

      {isLoading ? (
        <div className="flex justify-center py-16">
          <Spinner />
        </div>
      ) : (
        <DataTable columns={columns} data={rows} />
      )}

      <Dialog
        open={modalOpen}
        onOpenChange={(next) => {
          if (!next) closeModal();
        }}
      >
        <DialogContent className="max-h-[90vh] max-w-lg gap-0 overflow-y-auto p-5">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <Megaphone className="h-5 w-5 text-primary-500" />
              {editing ? "Edit announcement" : "New announcement"}
            </DialogTitle>
          </DialogHeader>

          <div className="grid grid-cols-3 gap-2 pt-4">
            {KIND_OPTIONS.map((option) => {
              const Icon = option.icon;
              const selected = kind === option.value;
              return (
                <button
                  key={option.value}
                  type="button"
                  aria-pressed={selected}
                  onClick={() => {
                    setKind(option.value);
                    if (option.value === "text") {
                      setMediaUrl("");
                      setYoutubeUrl("");
                    }
                  }}
                  className={cn(
                    "flex flex-col items-center gap-1 rounded-lg border px-2 py-3 text-xs font-medium transition-colors",
                    selected ? SEGMENT_SELECTED : SEGMENT_IDLE,
                  )}
                >
                  <Icon className="h-4 w-4" />
                  {option.label}
                </button>
              );
            })}
          </div>

          <div className="mt-4 space-y-3">
            <div>
              <p className="mb-2 text-sm font-medium text-gray-700 dark:text-gray-200">
                Audience
              </p>
              <div className="grid grid-cols-2 gap-2">
                {AUDIENCE_TYPE_OPTIONS.map((option) => {
                  const selected = audience === option.value;
                  return (
                    <button
                      key={option.value}
                      type="button"
                      aria-pressed={selected}
                      onClick={() => {
                        setAudience(option.value);
                        if (option.value === "coaching") {
                          setAudienceKey("mega");
                        } else {
                          setAudienceKey(
                            PROGRAM_AUDIENCE_PRESETS[0]?.value ?? "",
                          );
                        }
                      }}
                      className={cn(
                        "rounded-lg border px-3 py-2 text-left text-xs transition-colors",
                        selected ? SEGMENT_SELECTED : SEGMENT_IDLE,
                      )}
                    >
                      <span className="font-semibold">{option.label}</span>
                      <span className="mt-0.5 block text-[11px] opacity-80">
                        {option.description}
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>

            {audience === "coaching" ? (
              <div>
                <p className="mb-2 text-sm font-medium text-gray-700 dark:text-gray-200">
                  Coaching tier
                </p>
                <div className="grid grid-cols-3 gap-2">
                  {COACHING_TIER_OPTIONS.map((option) => {
                    const selected = audienceKey === option.value;
                    return (
                      <button
                        key={option.value}
                        type="button"
                        aria-pressed={selected}
                        onClick={() => setAudienceKey(option.value)}
                        className={cn(
                          "rounded-lg border px-3 py-2 text-center text-xs font-semibold transition-colors",
                          selected ? SEGMENT_SELECTED : SEGMENT_IDLE,
                        )}
                      >
                        {option.label}
                      </button>
                    );
                  })}
                </div>
              </div>
            ) : (
              <div className="space-y-3">
                <Select
                  label="Quick pick"
                  value={programQuickPickValue}
                  onValueChange={(value) => {
                    if (value) setAudienceKey(value);
                  }}
                  options={[
                    { value: "", label: "— Choose preset or program —" },
                    ...programQuickPickOptions,
                  ]}
                  placeholder="Optional shortcut"
                />
                <Input
                  label="Audience key"
                  value={audienceKey}
                  onChange={(e) => setAudienceKey(e.target.value)}
                  placeholder="kickstart"
                />
                <p className="-mt-1 text-xs text-gray-500 dark:text-gray-400">
                  Must match the athlete app (e.g. kickstart or a program slug).
                </p>
              </div>
            )}

            {kind !== "text" && (
              <Input
                label="Title"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder={
                  kind === "audio" ? "Weekly coach note" : "Technique tip"
                }
              />
            )}

            {kind === "text" && (
              <>
                <Textarea
                  label="Message"
                  rows={4}
                  value={text}
                  onChange={(e) => setText(e.target.value)}
                  placeholder="Announcement text shown to athletes"
                />
                <Input
                  label="Author (optional)"
                  value={author}
                  onChange={(e) => setAuthor(e.target.value)}
                />
              </>
            )}

            {kind === "audio" && (
              <>
                <MediaUploadField
                  label="Audio file"
                  accept="audio/*,.mp3,.m4a,.wav,.ogg,.webm"
                  mediaType="audio"
                  currentUrl={mediaUrl || null}
                  onUrlChange={(url) => setMediaUrl(url ?? "")}
                  hint="MP3, M4A, WAV — uploaded to GrindKaro storage."
                />
                <Textarea
                  label="Caption (optional)"
                  rows={2}
                  value={text}
                  onChange={(e) => setText(e.target.value)}
                />
              </>
            )}

            {kind === "video" && (
              <>
                <MediaUploadField
                  label="Video file"
                  accept="video/*,.mp4,.webm,.mov"
                  mediaType="video"
                  currentUrl={mediaUrl || null}
                  onUrlChange={(url) => setMediaUrl(url ?? "")}
                  hint="MP4 or WebM — uploaded to GrindKaro storage."
                />
                <Input
                  label="YouTube URL (optional)"
                  value={youtubeUrl}
                  onChange={(e) => setYoutubeUrl(e.target.value)}
                  placeholder="https://www.youtube.com/watch?v=…"
                />
                <p className="-mt-1 text-xs text-gray-500 dark:text-gray-400">
                  Use an uploaded file or a YouTube link — uploaded file takes
                  priority if both are set.
                </p>
                <Textarea
                  label="Caption (optional)"
                  rows={2}
                  value={text}
                  onChange={(e) => setText(e.target.value)}
                />
              </>
            )}

            <Input
              label="Sort order"
              type="number"
              value={sortOrder}
              onChange={(e) => setSortOrder(e.target.value)}
            />
            <label className="flex items-center gap-2 text-sm">
              <input
                type="checkbox"
                checked={isActive}
                onChange={(e) => setIsActive(e.target.checked)}
              />
              Active
            </label>
            {!saveAllowed && !saveMutation.isPending ? (
              <p className="text-xs text-gray-500 dark:text-gray-400">
                Add required fields for this type (message, title + media, and
                audience key).
              </p>
            ) : null}
          </div>

          <DialogFooter className="mt-5 gap-2 sm:justify-end">
            <Button variant="secondary" onClick={closeModal}>
              Cancel
            </Button>
            <Button
              onClick={() => saveMutation.mutate()}
              disabled={!saveAllowed || saveMutation.isPending}
              isLoading={saveMutation.isPending}
            >
              Save
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <ConfirmModal
        open={!!deleteId}
        title="Delete announcement?"
        message="This announcement will be removed from the daily rotation."
        confirmLabel="Delete"
        onConfirm={() => deleteId && deleteMutation.mutate(deleteId)}
        onCancel={() => setDeleteId(null)}
        isLoading={deleteMutation.isPending}
      />
    </div>
  );
}
