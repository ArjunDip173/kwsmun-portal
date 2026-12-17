"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { Loader2, LogOut } from "lucide-react";

export function SignOutButton({
  endpoint = "/api/auth/logout",
  redirectTo = "/login",
  label = "Sign out",
  compact = false,
}: {
  endpoint?: string;
  redirectTo?: string;
  label?: string;
  compact?: boolean;
}) {
  const router = useRouter();
  const [loading, setLoading] = useState(false);

  async function signOut() {
    setLoading(true);
    try {
      await fetch(endpoint, { method: "POST" });
      // Drop any pass copies the offline service worker saved on this device.
      if ("caches" in window) {
        const keys = await caches.keys();
        await Promise.all(keys.filter((key) => key.startsWith("kwsmun-portal")).map((key) => caches.delete(key)));
      }
    } catch {
      /* clear client-side anyway */
    }
    router.replace(redirectTo);
    router.refresh();
  }

  if (compact) {
    return (
      <button
        type="button"
        onClick={signOut}
        disabled={loading}
        className="grid h-9 w-9 place-items-center rounded-full text-subtle transition hover:bg-mist hover:text-primary"
        aria-label={label}
        title={label}
      >
        {loading ? (
          <Loader2 className="h-4 w-4 animate-spin" />
        ) : (
          <LogOut className="h-4 w-4" />
        )}
      </button>
    );
  }

  return (
    <button
      type="button"
      onClick={signOut}
      disabled={loading}
      className="btn-ghost btn-sm"
    >
      {loading ? (
        <Loader2 className="h-3.5 w-3.5 animate-spin" />
      ) : (
        <LogOut className="h-3.5 w-3.5" />
      )}
      {label}
    </button>
  );
}
