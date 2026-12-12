import { useState } from "react";
import { createFileRoute } from "@tanstack/react-router";
import SectionHeader from "@/components/SectionHeader";
import SectionBody from "@/components/SectionBody";
import {
  useFlowSubmissions,
  useMarkSubmissionActioned,
} from "@/queries/useBrunei";

export const Route = createFileRoute("/_auth/brunei/submissions")({
  component: Submissions,
});

const KIND_LABEL: Record<string, string> = {
  order: "Order",
  booking: "Booking",
  quote: "Quote",
  feedback: "Feedback",
};

// WhatsApp Flow submissions (§3 #4): every form completion lands here.
// Expand a row to see the raw payload; "Mark actioned" is the staff
// acknowledgement that the request has been picked up.
function Submissions() {
  const submissions = useFlowSubmissions();
  const markActioned = useMarkSubmissionActioned();
  const [expandedId, setExpandedId] = useState<string | null>(null);

  return (
    <>
      <SectionHeader title="Form submissions" />
      <SectionBody>
        {submissions.isPending && (
          <div className="text-muted-foreground text-center py-[40px]">…</div>
        )}
        {submissions.isError && (
          <div className="text-destructive text-center py-[40px]">
            Could not load submissions.
          </div>
        )}
        {submissions.data?.length === 0 && (
          <div className="text-muted-foreground text-center py-[40px]">
            No form submissions yet.
          </div>
        )}
        {submissions.data?.map((submission) => {
          const expanded = expandedId === submission.id;
          return (
            <div
              key={submission.id}
              className="rounded-xl px-[10px] py-[8px] hover:bg-accent"
            >
              <div className="flex justify-between items-baseline gap-[12px]">
                <button
                  type="button"
                  className="truncate text-foreground text-[16px] text-left"
                  onClick={() => setExpandedId(expanded ? null : submission.id)}
                >
                  {KIND_LABEL[submission.kind] ?? submission.kind}
                  {submission.contact_address
                    ? ` · ${submission.contact_address}`
                    : ""}
                </button>
                {submission.status === "new" ? (
                  <button
                    type="button"
                    className="chip shrink-0 disabled:opacity-50"
                    disabled={markActioned.isPending}
                    onClick={() => markActioned.mutate(submission.id)}
                  >
                    Mark actioned
                  </button>
                ) : (
                  <span className="shrink-0 text-muted-foreground text-[14px]">
                    {submission.status}
                  </span>
                )}
              </div>
              <div className="text-muted-foreground text-[14px]">
                {new Date(submission.submitted_at).toLocaleString()}
              </div>
              {expanded && (
                <pre className="mt-[8px] overflow-x-auto rounded-lg bg-muted p-[10px] text-[13px] text-foreground">
                  {JSON.stringify(submission.payload, null, 2)}
                </pre>
              )}
            </div>
          );
        })}
      </SectionBody>
    </>
  );
}
