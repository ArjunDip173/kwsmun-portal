import { requireApiAdmin, logAudit } from "@/lib/auth";
import {
  createDelegate,
  searchDelegates,
  countDelegates,
  PersonError,
} from "@/lib/delegates";
import { syncStaffAccount } from "@/lib/staff";
import { generateGatePass } from "@/lib/pass";
import { delegateInputSchema } from "@/lib/validation";
import { getDb } from "@/lib/db";
import { fail, ok, readJson, searchParam } from "@/lib/api";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  const auth = await requireApiAdmin(["MASTER_ADMIN", "SECRETARIAT_ADMIN"]);
  if (!auth.ok) return auth.response;
  const query = searchParam(request, "q") || undefined;
  const committee = searchParam(request, "committee") || undefined;
  const packageType = searchParam(request, "package") || undefined;
  const hostelStatus = searchParam(request, "hostel") || undefined;
  const paymentStatus = searchParam(request, "payment") || undefined;
  const personType = searchParam(request, "type") || undefined;
  const delegates = searchDelegates({
    query,
    committee,
    packageType,
    hostelStatus,
    paymentStatus,
    personType,
    limit: 1000,
  });
  return ok(
    { delegates, counts: countDelegates() },
    { headers: { "Cache-Control": "no-store" } },
  );
}

export async function POST(request: Request) {
  const auth = await requireApiAdmin(["MASTER_ADMIN", "SECRETARIAT_ADMIN"]);
  if (!auth.ok) return auth.response;
  const body = await readJson(request);
  const parsed = delegateInputSchema.safeParse(body);
  if (!parsed.success) {
    return fail(parsed.error.issues[0]?.message || "Invalid delegate details.");
  }

  if (parsed.data.staff_access && auth.session.role !== "MASTER_ADMIN") {
    return fail("Only a Master Admin can give someone a staff login.", 403);
  }

  const duplicate = getDb()
    .prepare(
      "SELECT delegate_code FROM delegates WHERE lower(email) = lower(?) AND lower(full_name) = lower(?)",
    )
    .get(parsed.data.email, parsed.data.full_name) as
    | { delegate_code: string }
    | undefined;
  if (duplicate) {
    return fail(
      `${parsed.data.full_name} is already registered as ${duplicate.delegate_code}.`,
      409,
    );
  }
  try {
    const delegate = createDelegate(parsed.data);
    // Shown once; emailing their credentials issues a new one.
    const staffLogin = syncStaffAccount(delegate);
    let passWarning: string | null = null;
    try {
      await generateGatePass(delegate, true);
    } catch (error) {
      console.error("Pass generation failed:", error);
      passWarning =
        "Delegate saved, but the PNG gate pass could not be rendered. Use Regenerate Pass.";
    }
    logAudit(
      auth.session.adminId,
      "DELEGATE_CREATE",
      `${delegate.delegate_code} · ${delegate.full_name}`,
    );
    return ok({ delegate, passWarning, staffLogin }, { status: 201, headers: { "Cache-Control": "no-store" } });
  } catch (error) {
    if (error instanceof PersonError) return fail(error.message);
    console.error("Create delegate failed:", error);
    return fail("Could not create the delegate. Please try again.", 500);
  }
}
