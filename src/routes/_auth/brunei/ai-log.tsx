import { useState } from "react";
import { createFileRoute } from "@tanstack/react-router";
import SectionHeader from "@/components/SectionHeader";
import SectionBody from "@/components/SectionBody";
import PillToggle from "@/components/PillToggle";
import { useAiInteractions } from "@/queries/useBrunei";

export const Route = createFileRoute("/_auth/brunei/ai-log")({
  component: AiLog,
});

// AI interaction log (§7): every assistant decision is recorded — what the
// customer asked, what was answered, and what was handed to staff instead.
// Filter to escalations to review what the assistant would not handle.
function AiLog() {
  const [filter, setFilter] = useState<"all" | "escalated">("all");
  const interactions = useAiInteractions(filter === "escalated");

  return (
    <>
      <SectionHeader title="AI log" />
      <SectionBody>
        <div className="px-[10px] pt-[6px] pb-[10px]">
          <PillToggle
            options={[
              { value: "all", label: "All" },
              { value: "escalated", label: "Escalated" },
            ]}
            value={filter}
            onChange={setFilter}
          />
        </div>

        {interactions.isPending && (
          <div className="text-muted-foreground text-center py-[40px]">…</div>
        )}
        {interactions.isError && (
          <div className="text-destructive text-center py-[40px]">
            Could not load the AI log.
          </div>
        )}
        {interactions.data?.length === 0 && (
          <div className="text-muted-foreground text-center py-[40px]">
            {filter === "escalated"
              ? "Nothing has been escalated yet."
              : "No AI interactions recorded yet."}
          </div>
        )}
        {interactions.data?.map((interaction) => (
          <div
            key={interaction.id}
            className={
              "rounded-xl px-[10px] py-[8px] hover:bg-accent" +
              (interaction.escalated ? " border border-destructive/40" : "")
            }
          >
            <div className="text-foreground text-[15px]">
              {interaction.question || "(no question text)"}
            </div>
            {interaction.answer && (
              <div className="text-muted-foreground text-[14px] mt-[2px]">
                {interaction.answer}
              </div>
            )}
            <div className="text-muted-foreground text-[14px] mt-[2px] truncate">
              {interaction.intent ?? "—"}
              {interaction.language ? ` · ${interaction.language}` : ""}
              {interaction.escalated
                ? ` · escalated: ${interaction.escalation_reasons.join(", ") || "human review"}`
                : ""}
              {" · "}
              {new Date(interaction.created_at).toLocaleString()}
            </div>
          </div>
        ))}
      </SectionBody>
    </>
  );
}
