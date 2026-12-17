import { notFound, redirect } from "next/navigation";
import { HostelPortal } from "@/components/portal/HostelPortal";
import { requireDelegatePage } from "@/lib/auth";
import { getDelegate } from "@/lib/delegates";
import { buildPortalStatus } from "@/lib/portal";

export const dynamic = "force-dynamic";
export const metadata = { title: "Hostel Pass" };

export default async function HostelPage() {
  const session = await requireDelegatePage();
  const delegate = getDelegate(session.delegateId);
  if (!delegate) notFound();
  if (delegate.package_type !== "RESIDENTIAL") redirect("/portal");
  return <HostelPortal initial={buildPortalStatus(delegate)} />;
}
