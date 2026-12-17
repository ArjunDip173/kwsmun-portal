import { requireApiStation } from "@/lib/auth";
import { mealScan, redeemMealManually, redactForStation } from "@/lib/scans";
import { fail, ok, readJson } from "@/lib/api";
import type { MealType } from "@/lib/constants";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function POST(request: Request) {
  const auth = await requireApiStation("CATERING");
  if (!auth.ok) return auth.response;
  const body = (await readJson(request)) as
    | {
        token?: string;
        delegateId?: number;
        mealType?: MealType;
        dayNumber?: number;
      }
    | null;
  if (!body) return fail("Invalid scan request.");

  if (typeof body.token === "string" && body.token.trim()) {
    const result = mealScan(body.token.trim(), auth.session.adminId);
    return ok({ result: redactForStation(result, auth.session) });
  }

  if (body.delegateId && body.mealType && body.dayNumber) {
    const result = redeemMealManually(
      Number(body.delegateId),
      body.mealType,
      Number(body.dayNumber),
      auth.session.adminId,
    );
    return ok({ result: redactForStation(result, auth.session), override: true });
  }

  return fail("Scan a meal voucher or select a delegate and meal manually.");
}
