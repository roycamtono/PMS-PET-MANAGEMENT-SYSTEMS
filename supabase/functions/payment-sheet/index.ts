// Supabase Edge Function: payment-sheet
// Creates a Stripe PaymentIntent for a bill or a membership and returns what the
// app's payment sheet needs. Amounts always come from the database, never the phone.
// Deploy:  supabase functions deploy payment-sheet
// Secrets: supabase secrets set STRIPE_SECRET_KEY=sk_live_...

import Stripe from 'npm:stripe@17';
import { createClient } from 'npm:@supabase/supabase-js@2';

const stripe = new Stripe(Deno.env.get('STRIPE_SECRET_KEY') ?? '', {
  httpClient: Stripe.createFetchHttpClient(),
});

const cors = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
};

function json(body: unknown, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { ...cors, 'Content-Type': 'application/json' },
  });
}

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: cors });

  try {
    const supabaseUrl = Deno.env.get('SUPABASE_URL')!;
    const userClient = createClient(supabaseUrl, Deno.env.get('SUPABASE_ANON_KEY')!, {
      global: { headers: { Authorization: req.headers.get('Authorization') ?? '' } },
    });
    const { data: { user } } = await userClient.auth.getUser();
    if (!user) return json({ error: 'Please sign in again.' }, 401);

    const admin = createClient(supabaseUrl, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!);
    const body = await req.json();

    let amount = 0;
    let description = '';
    const metadata: Record<string, string> = { user_id: user.id, kind: String(body.kind) };

    if (body.kind === 'sale') {
      const { data: sale } = await admin
        .from('sales')
        .select('id, number, total, status, owner_id, clinic:clinics(name)')
        .eq('id', body.sale_id)
        .single();
      if (!sale || sale.owner_id !== user.id) return json({ error: 'Bill not found.' }, 404);
      if (sale.status !== 'unpaid') return json({ error: 'This bill is already settled.' }, 400);
      amount = Math.round(Number(sale.total) * 100);
      // deno-lint-ignore no-explicit-any
      description = `${(sale as any).clinic?.name ?? 'Clinic'} bill ${sale.number}`;
      metadata.sale_id = sale.id;
    } else if (body.kind === 'membership') {
      const plan = body.plan === 'monthly' ? 'monthly' : 'yearly';
      const { data: clinic } = await admin
        .from('clinics')
        .select('id, name, member_price_year, member_price_month')
        .eq('id', body.clinic_id)
        .single();
      if (!clinic) return json({ error: 'Clinic not found.' }, 404);
      const price = plan === 'monthly' ? clinic.member_price_month : clinic.member_price_year;
      if (!price) return json({ error: 'This plan is not offered by the clinic.' }, 400);
      amount = Math.round(Number(price) * 100);
      description = `${clinic.name} membership (${plan})`;
      metadata.clinic_id = clinic.id;
      metadata.plan = plan;
    } else {
      return json({ error: 'Unknown payment type.' }, 400);
    }

    // Stripe's minimum charge in ringgit is RM2.00
    if (amount < 200) return json({ error: 'Online payments start from RM2.00.' }, 400);

    // One Stripe customer per WVAC user, so cards can be saved for next time
    const { data: profile } = await admin
      .from('profiles')
      .select('full_name, phone, stripe_customer_id')
      .eq('id', user.id)
      .single();
    let customerId = profile?.stripe_customer_id as string | null;
    if (!customerId) {
      const customer = await stripe.customers.create({
        email: user.email ?? undefined,
        name: profile?.full_name || undefined,
        phone: profile?.phone || undefined,
        metadata: { user_id: user.id },
      });
      customerId = customer.id;
      await admin.from('profiles').update({ stripe_customer_id: customerId }).eq('id', user.id);
    }

    const ephemeralKey = await stripe.ephemeralKeys.create(
      { customer: customerId },
      { apiVersion: '2024-06-20' },
    );
    const intent = await stripe.paymentIntents.create({
      amount,
      currency: 'myr',
      customer: customerId,
      description,
      metadata,
      // Cards, FPX online banking, GrabPay etc. - whatever you switch on in the Stripe dashboard
      automatic_payment_methods: { enabled: true },
    });

    return json({
      paymentIntent: intent.client_secret,
      ephemeralKey: ephemeralKey.secret,
      customer: customerId,
      amount,
    });
  } catch (e) {
    console.error(e);
    return json({ error: e instanceof Error ? e.message : 'Payment could not start.' }, 500);
  }
});
