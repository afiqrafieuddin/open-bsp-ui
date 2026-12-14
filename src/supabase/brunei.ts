import { supabase } from "@/supabase/client";

// Brunei commerce tables (wa-saas migrations 20261212120000/130000: orders,
// products, flow_submissions, ai_interactions, assignment_events, plus
// conversations.assigned_to) are live in the database but not yet in the
// generated db_types, so these queries go through a deliberately untyped
// view until the next `gen types` sync. Row shapes mirror the migrations.

export interface ProductRow {
  id: string;
  organization_id: string;
  sku: string | null;
  name: string;
  name_ms: string | null;
  description: string | null;
  category: string;
  price_cents: number;
  currency: string;
  stock_status: string;
  stock_qty: number | null;
  active: boolean;
  created_at: string;
}

export interface OrderItem {
  name: string;
  qty: number;
  unit_price_cents: number;
}

export interface OrderRow {
  id: string;
  organization_id: string;
  conversation_id: string | null;
  contact_address: string | null;
  reference: string;
  status: string;
  payment_status: string;
  fulfilment: string;
  items: OrderItem[];
  total_cents: number;
  currency: string;
  payment_proof_message_id: string | null;
  payment_proof_at: string | null;
  payment_verified_at: string | null;
  payment_note: string | null;
  notes: string | null;
  created_at: string;
}

export interface FlowSubmissionRow {
  id: string;
  organization_id: string;
  conversation_id: string | null;
  contact_address: string | null;
  kind: string;
  payload: Record<string, unknown>;
  status: string;
  submitted_at: string;
}

export interface AiInteractionRow {
  id: string;
  organization_id: string;
  conversation_id: string | null;
  contact_address: string | null;
  intent: string | null;
  action: string | null;
  question: string | null;
  answer: string | null;
  language: string | null;
  escalated: boolean;
  escalation_reasons: string[];
  created_at: string;
}

export interface PoolConversationRow {
  id: string;
  address: string;
  name: string | null;
  organization_address: string;
  organization_id: string;
  service: string;
  created_at: string;
  updated_at: string;
  assigned_to: string | null;
  assigned_at: string | null;
}

// eslint-disable-next-line @typescript-eslint/no-explicit-any
const untyped = supabase as unknown as { from: (table: string) => any };

export function bruneiFrom(
  table: string,
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
): any {
  return untyped.from(table);
}

/** Integer BND cents ("sen") -> "BND 12.50".-display only; never compute. */
export function formatBND(cents: number, currency = "BND"): string {
  return `${currency} ${(cents / 100).toFixed(2)}`;
}
