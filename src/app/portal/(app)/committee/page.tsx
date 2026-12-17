import { redirect } from "next/navigation";
import { CommitteeRoom } from "@/components/portal/CommitteeRoom";
import { requireDelegatePage } from "@/lib/auth";
import { boardMember, committeeMembers, committeeNotice } from "@/lib/committee";
import { getActiveDay } from "@/lib/settings";

export const dynamic = "force-dynamic";
export const metadata = { title: "My committee" };

export default async function CommitteePage() {
  const session = await requireDelegatePage();
  const person = boardMember(session.delegateId);
  if (!person) redirect("/portal");
  const day = getActiveDay();
  return (
    <div className="space-y-4">
      <header>
        <p className="eyebrow">Executive Board · {person.portfolio}</p>
        <h1 className="mt-1.5 text-[26px] font-extrabold tracking-[-0.035em] text-primary sm:text-[34px]">
          {person.committee}
        </h1>
      </header>
      <CommitteeRoom
        initialDay={day}
        initialMembers={committeeMembers(person.committee, day, 1)}
        initialNotice={committeeNotice(person.committee)?.notice ?? ""}
      />
    </div>
  );
}
