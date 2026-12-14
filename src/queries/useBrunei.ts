/* eslint-disable @typescript-eslint/no-unsafe-assignment, @typescript-eslint/no-unsafe-call, @typescript-eslint/no-unsafe-member-access -- deliberate: Brunei tables are not in db_types yet (see supabase/brunei.ts). */
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import useBoundStore from "@/stores/useBoundStore";
import { useCurrentAgent } from "@/queries/useAgents";
import {
  type AiInteractionRow,
  bruneiFrom,
  type FlowSubmissionRow,
  type OrderRow,
  type PoolConversationRow,
  type ProductRow,
} from "@/supabase/brunei";

// Brunei (wa-saas) data hooks: shared-inbox pool (§6), orders, Flow
// submissions, catalogue and the AI interaction log (§7). All reads/writes
// are scoped by the active organization; RLS enforces membership.

function useActiveOrgId() {
  return useBoundStore((state) => state.ui.activeOrgId);
}

const poolKeys = {
  pool: (orgId: string | null) => ["brunei", "pool", orgId] as const,
  mine: (orgId: string | null, agentId?: string) =>
    ["brunei", "mine", orgId, agentId] as const,
  orders: (orgId: string | null) => ["brunei", "orders", orgId] as const,
  submissions: (orgId: string | null) =>
    ["brunei", "submissions", orgId] as const,
  products: (orgId: string | null) => ["brunei", "products", orgId] as const,
  aiLog: (orgId: string | null, escalatedOnly: boolean) =>
    ["brunei", "ai-log", orgId, escalatedOnly] as const,
};

/** The unassigned pool (§6): oldest first, so nobody waits behind newer chats. */
export function usePoolConversations() {
  const orgId = useActiveOrgId();
  return useQuery({
    queryKey: poolKeys.pool(orgId),
    enabled: !!orgId,
    queryFn: async () => {
      const { data, error } = await bruneiFrom("conversations")
        .select(
          "id,address,name,organization_address,organization_id,service," +
            "created_at,updated_at,assigned_to,assigned_at",
        )
        .eq("organization_id", orgId)
        .is("assigned_to", null)
        .order("created_at", { ascending: true })
        .limit(50);
      if (error) throw error;
      return data as PoolConversationRow[];
    },
  });
}

/** Conversations currently assigned to me. */
export function useMyConversations() {
  const orgId = useActiveOrgId();
  const { data: agent } = useCurrentAgent();
  return useQuery({
    queryKey: poolKeys.mine(orgId, agent?.id),
    enabled: !!orgId && !!agent?.id,
    queryFn: async () => {
      const { data, error } = await bruneiFrom("conversations")
        .select(
          "id,address,name,organization_address,organization_id,service," +
            "created_at,updated_at,assigned_to,assigned_at",
        )
        .eq("organization_id", orgId)
        .eq("assigned_to", agent!.id)
        .order("assigned_at", { ascending: true })
        .limit(50);
      if (error) throw error;
      return data as PoolConversationRow[];
    },
  });
}

async function writeAssignmentEvent(fields: {
  organizationId: string;
  conversationId: string;
  actor: string;
  event: string;
  fromStaff: string | null;
  toStaff: string | null;
  note?: string;
}) {
  const { error } = await bruneiFrom("assignment_events").insert({
    organization_id: fields.organizationId,
    conversation_id: fields.conversationId,
    actor: fields.actor,
    event: fields.event,
    from_staff: fields.fromStaff,
    to_staff: fields.toStaff,
    note: fields.note ?? null,
  });
  if (error) throw error;
}

/**
 * Claim a pool conversation (§6): assigns to me only while still
 * unassigned (the `.is` filter makes a lost race a no-op update), and
 * appends the audit event either way it lands.
 */
export function useClaimConversation() {
  const orgId = useActiveOrgId();
  const { data: agent } = useCurrentAgent();
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (conversation: PoolConversationRow) => {
      if (!agent) throw new Error("No agent for the signed-in user");
      const { data, error } = await bruneiFrom("conversations")
        .update({
          assigned_to: agent.id,
          assigned_at: new Date().toISOString(),
        })
        .eq("id", conversation.id)
        .is("assigned_to", null)
        .select("id");
      if (error) throw error;
      const claimed = (data?.length ?? 0) > 0;
      if (claimed) {
        await writeAssignmentEvent({
          organizationId: orgId!,
          conversationId: conversation.id,
          actor: agent.id,
          event: "claimed",
          fromStaff: null,
          toStaff: agent.id,
        });
      }
      return claimed;
    },
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ["brunei"] });
    },
  });
}

/** Release one of my conversations back to the pool. */
export function useReleaseConversation() {
  const orgId = useActiveOrgId();
  const { data: agent } = useCurrentAgent();
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (conversation: PoolConversationRow) => {
      if (!agent) throw new Error("No agent for the signed-in user");
      const { error } = await bruneiFrom("conversations")
        .update({ assigned_to: null, assigned_at: null })
        .eq("id", conversation.id)
        .eq("assigned_to", agent.id);
      if (error) throw error;
      await writeAssignmentEvent({
        organizationId: orgId!,
        conversationId: conversation.id,
        actor: agent.id,
        event: "unassigned",
        fromStaff: agent.id,
        toStaff: null,
      });
    },
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ["brunei"] });
    },
  });
}

export function useOrders() {
  const orgId = useActiveOrgId();
  return useQuery({
    queryKey: poolKeys.orders(orgId),
    enabled: !!orgId,
    queryFn: async () => {
      const { data, error } = await bruneiFrom("orders")
        .select("*")
        .eq("organization_id", orgId)
        .order("created_at", { ascending: false })
        .limit(50);
      if (error) throw error;
      return data as OrderRow[];
    },
  });
}

/**
 * Payment proof (§3 #6): staff confirm a bank-transfer screenshot.
 * awaiting_proof -> verified; an order sitting at awaiting_payment also
 * advances to preparing, which fires the existing order-status template
 * notification (migration 20261213130000). Guarded on the current
 * payment_status so a stale click cannot double-confirm. Audit event
 * actor is the acting agent id (order_events.actor is text).
 */
export function useConfirmPaymentProof() {
  const orgId = useActiveOrgId();
  const { data: agent } = useCurrentAgent();
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (order: OrderRow) => {
      if (!agent) throw new Error("No agent for the signed-in user");
      const advance = order.status === "awaiting_payment";
      const { data, error } = await bruneiFrom("orders")
        .update({
          payment_status: "verified",
          payment_verified_at: new Date().toISOString(),
          updated_at: new Date().toISOString(),
          ...(advance ? { status: "preparing" } : {}),
        })
        .eq("id", order.id)
        .eq("payment_status", "awaiting_proof")
        .select("id");
      if (error) throw error;
      if ((data?.length ?? 0) === 0) {
        throw new Error("Proof was already actioned by someone else");
      }
      const { error: eventError } = await bruneiFrom("order_events").insert({
        organization_id: orgId,
        order_id: order.id,
        actor: agent.id,
        event: "payment_verified",
        from_status: order.status,
        to_status: advance ? "preparing" : order.status,
        from_payment_status: "awaiting_proof",
        to_payment_status: "verified",
      });
      if (eventError) throw eventError;
    },
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ["brunei"] });
    },
  });
}

/**
 * Reject a payment proof (§3 #6): awaiting_proof -> proof_rejected with
 * the staff note, an audit event, and an automatic text to the customer
 * asking them to resend a clearer image (sender null = dispatched by
 * whatsapp-dispatcher like any staff reply).
 */
export function useRejectPaymentProof() {
  const orgId = useActiveOrgId();
  const { data: agent } = useCurrentAgent();
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (args: { order: OrderRow; note: string }) => {
      const { order, note } = args;
      if (!agent) throw new Error("No agent for the signed-in user");
      const { data, error } = await bruneiFrom("orders")
        .update({
          payment_status: "proof_rejected",
          payment_note: note,
          updated_at: new Date().toISOString(),
        })
        .eq("id", order.id)
        .eq("payment_status", "awaiting_proof")
        .select("id");
      if (error) throw error;
      if ((data?.length ?? 0) === 0) {
        throw new Error("Proof was already actioned by someone else");
      }
      const { error: eventError } = await bruneiFrom("order_events").insert({
        organization_id: orgId,
        order_id: order.id,
        actor: agent.id,
        event: "payment_proof_rejected",
        from_status: order.status,
        to_status: order.status,
        from_payment_status: "awaiting_proof",
        to_payment_status: "proof_rejected",
        note,
      });
      if (eventError) throw eventError;

      // Automatic customer notification (best-effort: the rejection itself
      // is already recorded; a failed text must not undo it).
      try {
        const { data: conv } = await bruneiFrom("conversations")
          .select("organization_address,address,service")
          .eq("id", order.conversation_id)
          .maybeSingle();
        if (conv) {
          const text =
            `Maaf, bukti bayaran untuk pesanan ${order.reference} tidak ` +
            `dapat disahkan${note ? `: ${note}` : ""}. Sila hantar semula ` +
            `gambar resit yang lebih jelas.`;
          const { error: msgError } = await bruneiFrom("messages").insert({
            organization_id: orgId,
            conversation_id: order.conversation_id,
            service: conv.service,
            organization_address: conv.organization_address,
            conversation_address: order.contact_address ?? conv.address,
            sender_address: null,
            agent_id: agent.id,
            content: { version: "1", type: "text", kind: "text", text },
          });
          if (msgError) throw msgError;
        }
      } catch {
        // Notification is best-effort; rejection + audit already landed.
      }
    },
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ["brunei"] });
    },
  });
}

export function useFlowSubmissions() {
  const orgId = useActiveOrgId();
  return useQuery({
    queryKey: poolKeys.submissions(orgId),
    enabled: !!orgId,
    queryFn: async () => {
      const { data, error } = await bruneiFrom("flow_submissions")
        .select("*")
        .eq("organization_id", orgId)
        .order("submitted_at", { ascending: false })
        .limit(50);
      if (error) throw error;
      return data as FlowSubmissionRow[];
    },
  });
}

export function useMarkSubmissionActioned() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (id: string) => {
      const { error } = await bruneiFrom("flow_submissions")
        .update({ status: "actioned" })
        .eq("id", id);
      if (error) throw error;
    },
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ["brunei"] });
    },
  });
}

export function useProducts() {
  const orgId = useActiveOrgId();
  return useQuery({
    queryKey: poolKeys.products(orgId),
    enabled: !!orgId,
    queryFn: async () => {
      const { data, error } = await bruneiFrom("products")
        .select("*")
        .eq("organization_id", orgId)
        .order("category")
        .order("name")
        .limit(100);
      if (error) throw error;
      return data as ProductRow[];
    },
  });
}

export type NewProduct = {
  sku: string | null;
  name: string;
  nameMs: string | null;
  category: string;
  priceCents: number;
  stockStatus: string;
};

export function useCreateProduct() {
  const orgId = useActiveOrgId();
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (product: NewProduct) => {
      const { error } = await bruneiFrom("products").insert({
        organization_id: orgId,
        sku: product.sku,
        name: product.name,
        name_ms: product.nameMs,
        category: product.category,
        price_cents: product.priceCents,
        currency: "BND",
        stock_status: product.stockStatus,
        active: true,
      });
      if (error) throw error;
    },
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ["brunei"] });
    },
  });
}

export function useSetProductActive() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (args: { id: string; active: boolean }) => {
      const { error } = await bruneiFrom("products")
        .update({ active: args.active })
        .eq("id", args.id);
      if (error) throw error;
    },
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ["brunei"] });
    },
  });
}

export function useAiInteractions(escalatedOnly: boolean) {
  const orgId = useActiveOrgId();
  return useQuery({
    queryKey: poolKeys.aiLog(orgId, escalatedOnly),
    enabled: !!orgId,
    queryFn: async () => {
      let query = bruneiFrom("ai_interactions")
        .select("*")
        .eq("organization_id", orgId)
        .order("created_at", { ascending: false })
        .limit(50);
      if (escalatedOnly) query = query.eq("escalated", true);
      const { data, error } = await query;
      if (error) throw error;
      return data as AiInteractionRow[];
    },
  });
}
