"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { patchAccount } from "@/components/account-list";

export function PlanDeletion({ id, planned }: { id: string; planned: boolean }) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  if (planned) return <p className="notice">✓ Marked as &quot;plan to delete&quot;. It shows under Accounts → To delete.</p>;
  return (
    <>
      <button className="secondary" disabled={busy} onClick={async () => {
        setBusy(true); setErr(null);
        const fail = await patchAccount(id, { decision: "delete" });
        if (fail) { setErr(fail); setBusy(false); } else router.refresh();
      }}>Mark as &quot;plan to delete&quot;</button>
      {err && <p className="error" role="alert">{err}</p>}
    </>
  );
}
