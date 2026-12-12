import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { Bot, ClipboardList, Inbox, Package, ShoppingBag } from "lucide-react";
import SectionHeader from "@/components/SectionHeader";
import SectionBody from "@/components/SectionBody";
import SectionItem from "@/components/SectionItem";

export const Route = createFileRoute("/_auth/brunei/")({
  component: BruneiIndex,
});

// Brunei commerce layer (wa-saas scope §3/§6/§7): shared-inbox pool,
// orders, WhatsApp Flow submissions, catalogue and the AI interaction log.
// Plain English labels — i18n keys fall back to the key text itself.
function BruneiIndex() {
  const navigate = useNavigate();
  const go = (
    to:
      | "/brunei/pool"
      | "/brunei/orders"
      | "/brunei/submissions"
      | "/brunei/catalogue"
      | "/brunei/ai-log",
  ) => navigate({ to, hash: (prevHash) => prevHash! });

  return (
    <>
      <SectionHeader title="Brunei" />
      <SectionBody>
        <div className="instructions px-[10px] pt-[6px] pb-[10px]">
          <p>
            Orders, forms and the shared inbox for this business. The pool is
            one list everyone sees, oldest first — claim a chat to take
            ownership of it.
          </p>
        </div>
        <SectionItem
          title="Shared inbox pool"
          description="Unassigned conversations, oldest first"
          aside={<Inbox className="w-[24px] h-[24px] stroke-[2]" />}
          onClick={() => go("/brunei/pool")}
        />
        <SectionItem
          title="Orders"
          description="Chat orders and Flow orders, payment status included"
          aside={<ShoppingBag className="w-[24px] h-[24px] stroke-[2]" />}
          onClick={() => go("/brunei/orders")}
        />
        <SectionItem
          title="Form submissions"
          description="Orders, bookings, quotes and feedback from WhatsApp Flows"
          aside={<ClipboardList className="w-[24px] h-[24px] stroke-[2]" />}
          onClick={() => go("/brunei/submissions")}
        />
        <SectionItem
          title="Catalogue"
          description="Products the chatbot and AI can quote from"
          aside={<Package className="w-[24px] h-[24px] stroke-[2]" />}
          onClick={() => go("/brunei/catalogue")}
        />
        <SectionItem
          title="AI log"
          description="What the assistant answered, and what it handed to staff"
          aside={<Bot className="w-[24px] h-[24px] stroke-[2]" />}
          onClick={() => go("/brunei/ai-log")}
        />
      </SectionBody>
    </>
  );
}
