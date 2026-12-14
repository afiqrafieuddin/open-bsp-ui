import { createFileRoute } from "@tanstack/react-router";
import SectionHeader from "@/components/SectionHeader";
import SectionBody from "@/components/SectionBody";
import {
  useConfirmPaymentProof,
  useOrders,
  useRejectPaymentProof,
} from "@/queries/useBrunei";
import { formatBND, type OrderRow } from "@/supabase/brunei";

export const Route = createFileRoute("/_auth/brunei/orders")({
  component: Orders,
});

function itemsSummary(order: OrderRow): string {
  if (!order.items?.length) return "No items recorded";
  return order.items.map((item) => `${item.name} ×${item.qty}`).join(", ");
}

// Orders from WhatsApp Flows and the pipeline. Payment proof (§3 #6):
// orders at awaiting_proof show an amber badge plus Confirm/Reject —
// the proof image itself stays in the WhatsApp chat (inbox).
function Orders() {
  const orders = useOrders();
  const confirmProof = useConfirmPaymentProof();
  const rejectProof = useRejectPaymentProof();

  const onReject = (order: OrderRow) => {
    const note = window.prompt(
      "Reason shared with the customer (e.g. blurry, wrong amount):",
    );
    if (note === null) return;
    rejectProof.mutate({ order, note });
  };

  return (
    <>
      <SectionHeader title="Orders" />
      <SectionBody>
        {orders.isPending && (
          <div className="text-muted-foreground text-center py-[40px]">…</div>
        )}
        {orders.isError && (
          <div className="text-destructive text-center py-[40px]">
            Could not load orders.
          </div>
        )}
        {(confirmProof.isError || rejectProof.isError) && (
          <div className="text-destructive text-center py-[10px]">
            Action failed — the proof may already have been actioned. Refresh
            the list and try again.
          </div>
        )}
        {orders.data?.length === 0 && (
          <div className="text-muted-foreground text-center py-[40px]">
            No orders yet. Orders from WhatsApp Flows appear here.
          </div>
        )}
        {orders.data?.map((order) => (
          <div
            key={order.id}
            className="rounded-xl px-[10px] py-[8px] hover:bg-accent"
          >
            <div className="flex justify-between items-baseline gap-[12px]">
              <div className="truncate text-foreground text-[16px]">
                {order.reference}
              </div>
              <div className="shrink-0 text-foreground text-[14px]">
                {formatBND(order.total_cents, order.currency)}
              </div>
            </div>
            <div className="text-muted-foreground text-[14px] truncate">
              {itemsSummary(order)}
            </div>
            <div className="text-muted-foreground text-[14px] truncate">
              {order.status} · payment:{" "}
              {order.payment_status === "awaiting_proof" ? (
                <span className="rounded bg-amber-100 px-[6px] py-[1px] font-medium text-amber-800 dark:bg-amber-900 dark:text-amber-200">
                  proof received — check bank
                </span>
              ) : (
                order.payment_status
              )}{" "}
              · {order.fulfilment}
              {order.contact_address
                ? ` · ${order.contact_address}`
                : ""} · {new Date(order.created_at).toLocaleString()}
            </div>
            {order.payment_status === "proof_rejected" &&
              order.payment_note && (
                <div className="text-destructive text-[14px] truncate">
                  Proof rejected: {order.payment_note}
                </div>
              )}
            {order.payment_status === "awaiting_proof" && (
              <div className="mt-[6px] flex items-center gap-[8px]">
                <span className="text-muted-foreground text-[14px]">
                  {order.payment_proof_at
                    ? `Proof sent ${new Date(order.payment_proof_at).toLocaleString()} — open the chat to view the image.`
                    : "Proof received — open the chat to view the image."}
                </span>
                <button
                  type="button"
                  className="chip"
                  disabled={confirmProof.isPending || rejectProof.isPending}
                  onClick={() => confirmProof.mutate(order)}
                >
                  Confirm payment
                </button>
                <button
                  type="button"
                  className="chip"
                  disabled={confirmProof.isPending || rejectProof.isPending}
                  onClick={() => onReject(order)}
                >
                  Reject proof
                </button>
              </div>
            )}
          </div>
        ))}
      </SectionBody>
    </>
  );
}
