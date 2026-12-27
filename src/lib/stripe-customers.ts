import { prisma } from "@/lib/db";
import { stripeRequest } from "@/lib/stripe-connect";

type StripeCustomerResponse = { id: string };

export async function getOrCreateStripeCustomer(userId: string): Promise<string> {
  const user = await prisma.user.findUnique({
    where: { id: userId },
    select: { id: true, email: true, name: true, stripeCustomer: true },
  });
  if (!user) throw new Error("DuskVorn user not found");
  if (user.stripeCustomer?.stripeCustomerId) return user.stripeCustomer.stripeCustomerId;

  const form = new URLSearchParams();
  form.set("email", user.email);
  if (user.name) form.set("name", user.name);
  form.set("metadata[duskvorn_user_id]", user.id);

  // Stable idempotency key ensures retries after a network timeout do not
  // create multiple Stripe Customer objects for the same DuskVorn account.
  const customer = await stripeRequest<StripeCustomerResponse>(
    "/customers",
    form,
    "duskvorn-customer-" + user.id,
  );

  try {
    const saved = await prisma.stripeCustomer.create({
      data: {
        userId: user.id,
        stripeCustomerId: customer.id,
        email: user.email,
      },
      select: { stripeCustomerId: true },
    });
    return saved.stripeCustomerId;
  } catch (error) {
    // A concurrent request may have won the unique userId insert. Re-read
    // the canonical row; never create a second local customer mapping.
    const existing = await prisma.stripeCustomer.findUnique({
      where: { userId: user.id },
      select: { stripeCustomerId: true },
    });
    if (existing) return existing.stripeCustomerId;
    throw error;
  }
}
