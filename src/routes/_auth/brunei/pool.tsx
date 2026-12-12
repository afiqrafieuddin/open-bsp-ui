import { createFileRoute, useNavigate } from "@tanstack/react-router";
import SectionHeader from "@/components/SectionHeader";
import SectionBody from "@/components/SectionBody";
import {
  useClaimConversation,
  useMyConversations,
  usePoolConversations,
  useReleaseConversation,
} from "@/queries/useBrunei";
import type { PoolConversationRow } from "@/supabase/brunei";

export const Route = createFileRoute("/_auth/brunei/pool")({
  component: Pool,
});

function waitingSince(iso: string): string {
  const minutes = Math.max(
    0,
    Math.round((Date.now() - new Date(iso).getTime()) / 60000),
  );
  if (minutes < 60) return `${minutes} min waiting`;
  const hours = Math.round(minutes / 60);
  return hours < 24
    ? `${hours} h waiting`
    : `${Math.round(hours / 24)} d waiting`;
}

function PoolRow({
  conversation,
  actionLabel,
  onAction,
  pending,
}: {
  conversation: PoolConversationRow;
  actionLabel: string;
  onAction: () => void;
  pending: boolean;
}) {
  const display =
    conversation.name?.trim() ||
    conversation.address ||
    conversation.id.slice(0, 8);
  return (
    <div className="flex items-center gap-[12px] rounded-xl px-[10px] py-[8px] hover:bg-accent">
      <div className="flex flex-col justify-center grow min-w-0">
        <div className="truncate text-foreground text-[16px]">{display}</div>
        <div className="text-muted-foreground text-[14px] truncate">
          {conversation.service} · {conversation.address} ·{" "}
          {waitingSince(conversation.created_at)}
        </div>
      </div>
      <button
        type="button"
        className="chip shrink-0 disabled:opacity-50"
        disabled={pending}
        onClick={onAction}
      >
        {actionLabel}
      </button>
    </div>
  );
}

// Shared inbox pool (§6): one visible unassigned list, oldest first.
// Claiming assigns the chat to you and writes the audit event; releasing
// puts it back. Open the chat itself from Conversations.
function Pool() {
  const navigate = useNavigate();
  const pool = usePoolConversations();
  const mine = useMyConversations();
  const claim = useClaimConversation();
  const release = useReleaseConversation();

  // Conversations open by id in the location hash (see ChatListItem).
  const openConversation = (id: string) =>
    navigate({ to: "/conversations", hash: id });

  return (
    <>
      <SectionHeader title="Shared inbox pool" />
      <SectionBody>
        <div className="instructions px-[10px] pt-[6px] pb-[10px]">
          <p>
            Nobody owns these chats yet. Claiming one makes you its owner — the
            claim is recorded, so the team can always see who picked up what and
            when.
          </p>
        </div>

        <div className="label px-[10px] pt-[6px]">Assigned to me</div>
        {mine.isPending && (
          <div className="text-muted-foreground px-[10px] py-[6px]">…</div>
        )}
        {mine.isError && (
          <div className="text-destructive px-[10px] py-[6px]">
            Could not load your conversations.
          </div>
        )}
        {mine.data?.length === 0 && (
          <div className="text-muted-foreground px-[10px] py-[6px]">
            Nothing assigned to you right now.
          </div>
        )}
        {mine.data?.map((conversation) => (
          <div key={conversation.id} className="flex flex-col">
            <PoolRow
              conversation={conversation}
              actionLabel="Open"
              pending={false}
              onAction={() => openConversation(conversation.id)}
            />
            <div className="px-[10px] pb-[6px]">
              <button
                type="button"
                className="link muted"
                disabled={release.isPending}
                onClick={() => release.mutate(conversation)}
              >
                Release back to pool
              </button>
            </div>
          </div>
        ))}

        <div className="label px-[10px] pt-[14px]">Waiting in pool</div>
        {pool.isPending && (
          <div className="text-muted-foreground px-[10px] py-[6px]">…</div>
        )}
        {pool.isError && (
          <div className="text-destructive px-[10px] py-[6px]">
            Could not load the pool.
          </div>
        )}
        {pool.data?.length === 0 && (
          <div className="text-muted-foreground px-[10px] py-[6px]">
            The pool is empty — every chat has an owner.
          </div>
        )}
        {pool.data?.map((conversation) => (
          <PoolRow
            key={conversation.id}
            conversation={conversation}
            actionLabel="Claim"
            pending={claim.isPending}
            onAction={() => claim.mutate(conversation)}
          />
        ))}
      </SectionBody>
    </>
  );
}
