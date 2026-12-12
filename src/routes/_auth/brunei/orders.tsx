import { createFileRoute } from "@tanstack/react-router";
import SectionHeader from "@/components/SectionHeader";
import SectionBody from "@/components/SectionBody";
import { useOrders } from "@/queries/useBrunei";
import { formatBND, type OrderRow } from "@/supabase/brunei";

export const Route = createFileRoute("/_auth/brunei/orders")({
  component: Orders,
});

function itemsSummary(order: OrderRow): string {
  if (!order.items?.length) return "No items recorded";
  return order.items.map((item) => `${item.name} ×${item.qty}`).join(", ");
}

// Read-only v1: orders created by WhatsApp Flows and the pipeline.
// Status/payment changes land with the order pipeline UI next.
function Orders() {
  const orders = useOrders();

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
              {order.status} · payment: {order.payment_status} ·{" "}
              {order.fulfilment}
              {order.contact_address
                ? ` · ${order.contact_address}`
                : ""} · {new Date(order.created_at).toLocaleString()}
            </div>
          </div>
        ))}
      </SectionBody>
    </>
  );
}
