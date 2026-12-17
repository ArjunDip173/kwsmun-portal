import { notFound } from "next/navigation";
import { MealPortal } from "@/components/portal/MealPortal";
import { requireDelegatePage } from "@/lib/auth";
import { getDelegate } from "@/lib/delegates";
import { buildPortalStatus } from "@/lib/portal";

export const dynamic = "force-dynamic";
export const metadata = { title: "Meal Vouchers" };

export default async function MealsPage() {
  const session = await requireDelegatePage();
  const delegate = getDelegate(session.delegateId);
  if (!delegate) notFound();
  return <MealPortal initial={buildPortalStatus(delegate)} />;
}
