// Supabase Edge Function: stripe-webhook
// Stripe calls this after a payment succeeds. It marks the bill as paid or
// starts/extends the membership. Safe to receive the same event twice.
// Deploy:  supabase functions deploy stripe-webhook --no-verify-jwt
// Secrets: supabase secrets set STRIPE_WEBHOOK_SECRET=whsec_...

import Stripe from 'npm:stripe@17';
import { createClient } from 'npm:@supabase/supabase-js@2';

const stripe = new Stripe(Deno.env.get('STRIPE_SECRET_KEY') ?? '', {
  httpClient: Stripe.createFetchHttpClient(),
});
const cryptoProvider = Stripe.createSubtleCryptoProvider();

Deno.serve(async (req) => {
  const signature = req.headers.get('Stripe-Signature') ?? '';
  const body = await req.text();

  let event: Stripe.Event;
  try {
    event = await stripe.webhooks.constructEventAsync(
      body,
      signature,
      Deno.env.get('STRIPE_WEBHOOK_SECRET') ?? '',
      undefined,
      cryptoProvider,
    );
  } catch (e) {
    return new Response(`Webhook signature check failed: ${(e as Error).message}`, { status: 400 });
  }

  if (event.type === 'payment_intent.succeeded') {
    const pi = event.data.object as Stripe.PaymentIntent;
    const m = pi.metadata ?? {};
    const admin = createClient(
      Deno.env.get('SUPABASE_URL')!,
      Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!,
    );

    let method = 'online';
    if (typeof pi.payment_method === 'string') {
      const pm = await stripe.paymentMethods.retrieve(pi.payment_method);
      method = pm.type; // card, fpx, grabpay ...
    }

    if (m.kind === 'sale' && m.sale_id) {
      await admin
        .from('sales')
        .update({
          status: 'paid',
          paid_at: new Date().toISOString(),
          payment_method: `app (${method})`,
          payment_ref: pi.id,
        })
        .eq('id', m.sale_id)
        .eq('status', 'unpaid');
    }

    if (m.kind === 'membership' && m.clinic_id && m.user_id) {
      const { data: already } = await admin
        .from('memberships')
        .select('id')
        .eq('payment_ref', pi.id)
        .maybeSingle();
      if (!already) {
        const { data: last } = await admin
          .from('memberships')
          .select('expires_at')
          .eq('owner_id', m.user_id)
          .eq('clinic_id', m.clinic_id)
          .order('expires_at', { ascending: false })
          .limit(1)
          .maybeSingle();
        // Renewing early adds time on top of what's left
        const from = Math.max(Date.now(), last ? new Date(last.expires_at).getTime() : 0);
        const expires = new Date(from);
        if (m.plan === 'monthly') expires.setMonth(expires.getMonth() + 1);
        else expires.setFullYear(expires.getFullYear() + 1);

        await admin.from('memberships').insert({
          clinic_id: m.clinic_id,
          owner_id: m.user_id,
          plan: m.plan === 'monthly' ? 'monthly' : 'yearly',
          starts_at: new Date().toISOString(),
          expires_at: expires.toISOString(),
          payment_ref: pi.id,
        });
      }
    }
  }

  return new Response(JSON.stringify({ received: true }), {
    headers: { 'Content-Type': 'application/json' },
  });
});
