import type { FormCheckQuota } from "@/types/user";

export function FormCheckQuotaBanner({ quota }: { quota: FormCheckQuota }) {
  if (quota.weeklyLimit == null) return null;

  return (
    <div className="rounded-lg border border-gray-200 bg-gray-50 px-3 py-2 text-xs text-gray-700 dark:border-gray-700 dark:bg-gray-900/40 dark:text-gray-300">
      Form checks this 4-week block ({quota.weekStart}):{" "}
      <span className="font-semibold">{quota.usedThisWeek}</span> program{" "}
      {quota.usedThisWeek === 1 ? "week" : "weeks"} reviewed · no week limits,
      reply whenever you choose
    </div>
  );
}
