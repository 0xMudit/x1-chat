"use client";

import { useState } from "react";
import { CreditCard } from "lucide-react";

export default function CheckoutButton({
  tier,
  className,
  children,
}: {
  tier: "pro" | "team";
  className?: string;
  children: React.ReactNode;
}) {
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function onClick() {
    setLoading(true);
    setError(null);
    try {
      const res = await fetch("/api/checkout", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ tier }),
      });
      const data = await res.json();
      if (!res.ok || !data.url) {
        throw new Error(data.error || "Checkout failed");
      }
      window.location.href = data.url;
    } catch (e) {
      setError(e instanceof Error ? e.message : "Checkout failed");
      setLoading(false);
    }
  }

  return (
    <div style={{ width: "100%" }}>
      <button
        type="button"
        className={className}
        onClick={onClick}
        disabled={loading}
        aria-busy={loading}
        style={{ width: "100%" }}
      >
        <CreditCard size={16} aria-hidden="true" />
        {loading ? "Redirecting…" : children}
      </button>
      <span role="status" aria-live="polite" style={{position:"absolute",width:1,height:1,overflow:"hidden"}}>{loading ? "Opening checkout…" : ""}</span>
      {error && (
        <p role="alert" style={{ color: "#be2c67", fontSize: 13, marginTop: 8, textAlign: "center" }}>
          {error}
        </p>
      )}
    </div>
  );
}
