import { ArrowLeft } from "lucide-react";
import Link from "next/link";

export const metadata = {
  title: "Checkout canceled",
  description: "Your checkout was canceled.",
};

export default function CheckoutCancelPage() {
  return (
    <main id="main-content" tabIndex={-1}>
      <section className="section" style={{ paddingTop: 80, textAlign: "center" }}>
        <div className="container" style={{ maxWidth: 560 }}>
          <h2>Checkout canceled</h2>
          <p style={{ color: "var(--muted)", fontSize: 17, lineHeight: 1.6, marginTop: 12, marginBottom: 32 }}>
            No charge was made. You can try again whenever you are ready.
          </p>
          <div className="hero-actions center">
            <Link className="btn btn-primary btn-lg" href="/pricing">
              <ArrowLeft size={18} aria-hidden="true" /> Back to pricing
            </Link>
          </div>
        </div>
      </section>
    </main>
  );
}
