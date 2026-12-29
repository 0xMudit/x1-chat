import { Check, Download, ShieldCheck, Users, Building2, Sparkles } from "lucide-react";
import { getLatestRelease, REPO } from "@/lib/release";
import CheckoutButton from "@/components/CheckoutButton";

export const metadata = {
  title: "Pricing", alternates: { canonical: "/pricing" },
  description: "X1 Chat pricing — free and open source, with paid editions for teams and enterprises.",
};

const tiers = [
  {
    name: "Free",
    price: "$0",
    period: "forever",
    description: "For individuals. The full desktop app, open source under MIT.",
    features: [
      "Unlimited local chats",
      "Streaming with live speed stats",
      "Vision attachments",
      "Local SQLite history & search",
      "One-click auto-update",
      "Community support",
    ],
    cta: "Download free",
    href: "/download",
    highlight: false,
  },
  {
    name: "Pro",
    price: "$8",
    period: "per month",
    description: "For power users who want priority support and extras.",
    features: [
      "Everything in Free",
      "Priority email support",
      "Early access to new features",
      "Premium themes & layouts",
      "Cloud sync (optional)",
      "Commercial use license",
    ],
    cta: "Subscribe to Pro",
    href: "/download",
    highlight: true,
  },
  {
    name: "Team",
    price: "$19",
    period: "per user / month",
    description: "For teams sharing models, prompts and knowledge.",
    features: [
      "Everything in Pro",
      "Shared prompt library",
      "Team chat history sync",
      "Admin console",
      "SSO (SAML / OIDC)",
      "Usage analytics",
    ],
    cta: "Contact sales",
    href: "mailto:sales@x1chat.dev",
    highlight: false,
  },
  {
    name: "Enterprise",
    price: "Custom",
    period: "contact us",
    description: "For organizations with security and compliance needs.",
    features: [
      "Everything in Team",
      "On-prem deployment",
      "Dedicated support engineer",
      "SLA & uptime guarantee",
      "Custom model hosting",
      "Security review & audit",
    ],
    cta: "Talk to sales",
    href: "mailto:sales@x1chat.dev",
    highlight: false,
  },
];

export default async function PricingPage() {
  const release = await getLatestRelease();
  const billing = Boolean(process.env.STRIPE_SECRET_KEY);
  if (!billing) return (
    <main id="main-content" tabIndex={-1} className="launch">
      <section className="intro">
        <div className="kicker">Public beta</div>
        <h1>Free for Windows</h1>
        <p>The beta includes unlimited local chat, image questions and searchable history. No subscription or account required.</p>
        <div className="launch-actions"><a className="pill" href="/download">Get X1 Chat</a></div>
        <small>Paid plans · Coming soon</small>
      </section>
    </main>
  );
  return (
    <main id="main-content" tabIndex={-1}>
      <section className="section" style={{ paddingTop: 48 }}>
        <div className="container">
          <div className="section-head">
            <span className="eyebrow">Pricing</span>
            <h2>Simple, transparent pricing.</h2>
            <p>
              The Windows beta is free. Paid editions are planned for a future release.
            </p>
          </div>

          <div className="pricing-grid">
            {tiers.map((tier) => (
              <article
                key={tier.name}
                style={{
                  background: tier.highlight ? "linear-gradient(165deg,#2b2122,#18171f)" : "var(--soft)",
                  border: tier.highlight ? "2px solid var(--ember)" : "1px solid var(--edge)",
                  borderRadius: 20,
                  padding: 28,
                  boxShadow: tier.highlight
                    ? "0 26px 54px -32px rgba(9,50,120,0.35)"
                    : "0 1px 2px rgba(13,17,23,0.04),0 4px 14px rgba(13,17,23,0.04)",
                  display: "flex",
                  flexDirection: "column",
                }}
              >
                {tier.highlight && (
                  <span
                    style={{
                      alignSelf: "flex-start",
                      fontSize: 11,
                      fontWeight: 700,
                      letterSpacing: "0.08em",
                      textTransform: "uppercase",
                      color: "var(--paper)",
                      background: "var(--ember)",
                      padding: "3px 8px",
                      borderRadius: 6,
                      marginBottom: 12,
                    }}
                  >
                    Pro edition
                  </span>
                )}
                <h3 style={{ fontSize: "1.35rem", marginBottom: 4 }}>{tier.name}</h3>
                <div style={{ display: "flex", alignItems: "baseline", gap: 6, marginBottom: 4 }}>
                  <strong style={{ fontSize: "2.2rem", fontWeight: 800, letterSpacing: "-0.03em" }}>
                    {tier.price}
                  </strong>
                  <span style={{ fontSize: 13, color: "var(--copy)" }}>{tier.period}</span>
                </div>
                <p style={{ color: "var(--copy)", fontSize: 14, marginBottom: 20, lineHeight: 1.55 }}>
                  {tier.description}
                </p>
                <ul style={{ listStyle: "none", padding: 0, margin: "0 0 24px", display: "grid", gap: 10, flex: 1 }}>
                  {tier.features.map((f) => (
                    <li
                      key={f}
                      style={{ display: "flex", alignItems: "flex-start", gap: 9, fontSize: 14, color: "var(--text)", lineHeight: 1.45 }}
                    >
                      <Check size={16} aria-hidden="true" style={{ color: "var(--ember)", flexShrink: 0, marginTop: 2 }} />
                      {f}
                    </li>
                  ))}
                </ul>
                {!billing && tier.name !== "Free" ? (
                  <span className="btn btn-block">Coming soon</span>
                ) : tier.name === "Pro" ? (
                  <CheckoutButton tier="pro" className="btn btn-primary btn-block">
                    {tier.cta}
                  </CheckoutButton>
                ) : (
                  <a
                    className={tier.highlight ? "btn btn-primary btn-block" : "btn btn-secondary btn-block"}
                    href={tier.href}
                  >
                    {tier.cta}
                  </a>
                )}
              </article>
            ))}
          </div>

          <div style={{ marginTop: 64, textAlign: "center" }}>
            <p style={{ color: "var(--copy)", fontSize: 15, marginBottom: 16 }}>
              The public beta is free. No credit card or account required.
            </p>
            <a className="text-link" href="/download">
              Or download the free edition <Download size={14} aria-hidden="true" />
            </a>
          </div>
        </div>
      </section>

      <section className="section section-soft">
        <div className="container">
          <div className="section-head">
            <span className="eyebrow">Compare</span>
            <h2>Which edition is right for you?</h2>
          </div>
          <div className="compare-grid">
            {[
              { icon: Sparkles, title: "Individuals", body: "Free forever. Run local models on your own machine with no account." },
              { icon: Users, title: "Teams", body: "Shared prompts, sync and admin controls for growing teams." },
              { icon: Building2, title: "Enterprises", body: "On-prem, SSO, SLAs and dedicated support for large orgs." },
            ].map((c) => {
              const Icon = c.icon;
              return (
                <article className="feature-card" key={c.title}>
                  <span className="feature-icon tint-blue">
                    <Icon size={20} aria-hidden="true" />
                  </span>
                  <h3>{c.title}</h3>
                  <p>{c.body}</p>
                </article>
              );
            })}
          </div>
        </div>
      </section>

      <section className="final-cta">
        <div className="final-glow" aria-hidden="true" />
        <div className="container final-inner">
          <h2>Start building with X1 Chat today.</h2>
          <p>
            Download the free edition in minutes, or talk to sales about a team
            plan.
          </p>
          <div className="hero-actions center">
            <a className="btn btn-light btn-lg" href="/download">
              <Download size={18} aria-hidden="true" /> Download for Windows
            </a>
            <a className="btn btn-outline-light btn-lg" href="mailto:sales@x1chat.dev">
              Contact sales
            </a>
          </div>
          <span className="final-meta">
            v{release.version} · {release.sizeLabel} · MIT License
          </span>
        </div>
      </section>
    </main>
  );
}