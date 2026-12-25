import { desc } from "drizzle-orm";
import { ActionForm } from "@/components/admin/action-form";
import { Empty, PageHead, Tag, when } from "@/components/admin/ui";
import { db, schema } from "@/db";
import { requireStaff } from "@/lib/auth";
import { handleMessage } from "../../actions/orders";

export const metadata = { title: "Messages" };

export default async function MessagesPage() {
  await requireStaff("messages");
  const rows = await db().select().from(schema.messages).orderBy(desc(schema.messages.createdAt)).limit(200);
  const sorted = [...rows.filter((m) => !m.handledAt), ...rows.filter((m) => m.handledAt)];
  return (
    <>
      <PageHead title="Messages" />
      {sorted.length === 0 && <Empty>No messages yet. They arrive here from the contact page.</Empty>}
      <ul className="space-y-4">
        {sorted.map((m) => (
          <li key={m.id} className={`border border-line bg-white p-5 text-sm ${m.handledAt ? "opacity-70" : ""}`}>
            <div className="flex flex-wrap items-baseline justify-between gap-3">
              <p>
                <span className="font-semibold">{m.topic}</span>
                {m.orderNumber && <span className="text-graphite">, order {m.orderNumber}</span>}
              </p>
              <Tag strong={!m.handledAt}>{m.handledAt ? "Answered" : "New"}</Tag>
            </div>
            <p className="mt-1 text-xs text-graphite">
              {m.name}, {when(m.createdAt)}
            </p>
            <p className="mt-4 max-w-prose whitespace-pre-wrap [overflow-wrap:anywhere]">{m.body}</p>
            <div className="mt-5 flex flex-wrap items-center gap-6">
              <a href={`mailto:${encodeURIComponent(m.email)}?subject=${encodeURIComponent(`Re: ${m.topic}`)}`} className="link">
                Reply to {m.email}
              </a>
              <ActionForm action={handleMessage} hidden={{ id: m.id }} submit={m.handledAt ? "Mark as new" : "Mark as answered"} tone="plain" className="" />
              <ActionForm action={handleMessage} hidden={{ id: m.id, do: "delete" }} submit="Delete" tone="plain" className="" confirm="Delete this message for good?" />
            </div>
          </li>
        ))}
      </ul>
    </>
  );
}
