import { CheckCircle2 } from "lucide-react";
import Link from "next/link";

export const metadata = {
  title: "Payment successful",
  description: "Your X1 Chat subscription is active.",
};

export default function CheckoutSuccessPage() {
  return (
    <main id="main-content" tabIndex={-1}>
      <section className="section" style={{ paddingTop: 80, textAlign: "center" }}>
        <div className="container" style={{ maxWidth: 560 }}>
          <div
            style={{
              width: 72,
              height: 72,
              borderRadius: "50%",
              background: "#e6f6ef",
              color: "#15905f",
              display: "inline-flex",
              alignItems: "center",
              justifyContent: "center",
              marginBottom: 24,
            }}
          >
            <CheckCircle2 size={40} aria-hidden="true" />
          </div>
          <h2>Payment successful</h2>
          <p style={{ color: "var(--muted)", fontSize: 17, lineHeight: 1.6, marginTop: 12, marginBottom: 32 }}>
            Thank you for subscribing to X1 Chat Pro. A receipt has been sent to
            your email. You can manage your subscription at any time from your
            Stripe customer portal.
          </p>
          <div className="hero-actions center">
            <Link className="btn btn-primary btn-lg" href="/download">
              Download X1 Chat
            </Link>
            <Link className="btn btn-secondary btn-lg" href="/">
              Back to home
            </Link>
          </div>
        </div>
      </section>
    </main>
  );
}
