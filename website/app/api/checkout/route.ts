import { NextRequest, NextResponse } from "next/server";
import { getStripe } from "@/lib/stripe";

const TIERS: Record<string, { name: string; amount: number; description: string }> = {
  pro: {
    name: "X1 Chat Pro",
    amount: 800,
    description: "Pro subscription — priority support, early access, premium themes.",
  },
  team: {
    name: "X1 Chat Team",
    amount: 1900,
    description: "Team subscription — per user / month.",
  },
};

export async function POST(req: NextRequest) {
  try {
    if (!process.env.STRIPE_SECRET_KEY) {
      return NextResponse.json({ error: "Paid plans are unavailable during the free beta." }, { status: 503 });
    }
    const body = await req.json().catch(() => ({}));
    const tier = String(body?.tier || "pro").toLowerCase();
    const info = Object.prototype.hasOwnProperty.call(TIERS, tier) ? TIERS[tier] : undefined;
    if (!info) {
      return NextResponse.json({ error: "Unknown tier" }, { status: 400 });
    }

    const stripe = getStripe();
    const origin = process.env.NEXT_PUBLIC_SITE_URL || "https://x1-chat-0x-mudit.vercel.app";

    const session = await stripe.checkout.sessions.create({
      mode: "subscription",
      line_items: [
        {
          price_data: {
            currency: "usd",
            product_data: { name: info.name, description: info.description },
            unit_amount: info.amount,
            recurring: { interval: "month" },
          },
          quantity: 1,
        },
      ],
      success_url: `${origin}/checkout/success?session_id={CHECKOUT_SESSION_ID}`,
      cancel_url: `${origin}/checkout/cancel`,
      allow_promotion_codes: true,
    });

    return NextResponse.json({ url: session.url });
  } catch (err) {
    const message = err instanceof Error ? err.message : "Checkout failed";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
