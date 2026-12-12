import React from 'react';
import { StripeProvider, useStripe } from '@stripe/stripe-react-native';
import Constants from 'expo-constants';
import * as Linking from 'expo-linking';
import { supabase } from './supabase';

const publishableKey = process.env.EXPO_PUBLIC_STRIPE_PUBLISHABLE_KEY;
export const paymentsEnabled = Boolean(publishableKey);

// Expo Go needs the "/--/" path for bank and e-wallet redirects to come back to the app
const inExpoGo = Constants.executionEnvironment === 'storeClient' || Constants.appOwnership === 'expo';
const urlScheme = inExpoGo ? Linking.createURL('/--/') : Linking.createURL('');

export function PaymentsProvider({ children }) {
  if (!publishableKey) return children;
  return (
    <StripeProvider publishableKey={publishableKey} urlScheme={urlScheme}>
      {children}
    </StripeProvider>
  );
}

async function functionError(error) {
  try {
    const body = await error.context.json();
    return body.error || error.message;
  } catch {
    return error.message || 'Payment could not start.';
  }
}

/**
 * Returns pay(body, billing) -> true when paid, false when the person closed the sheet.
 * body: { kind: 'sale', sale_id } or { kind: 'membership', clinic_id, plan: 'yearly' | 'monthly' }
 * Pet owners can pay by card (and save it), FPX online banking or e-wallets switched on in Stripe.
 */
export function usePay() {
  const { initPaymentSheet, presentPaymentSheet } = useStripe();

  return async function pay(body, billing = {}) {
    if (!paymentsEnabled) {
      throw new Error('Online payment is not switched on yet. Please pay at the clinic counter.');
    }
    const { data, error } = await supabase.functions.invoke('payment-sheet', { body });
    if (error) throw new Error(await functionError(error));

    const init = await initPaymentSheet({
      merchantDisplayName: 'WVAC',
      customerId: data.customer,
      customerEphemeralKeySecret: data.ephemeralKey,
      paymentIntentClientSecret: data.paymentIntent,
      allowsDelayedPaymentMethods: true,
      returnURL: Linking.createURL('stripe-redirect'),
      defaultBillingDetails: { name: billing.name, email: billing.email },
    });
    if (init.error) throw new Error(init.error.message);

    const result = await presentPaymentSheet();
    if (result.error) {
      if (result.error.code === 'Canceled') return false;
      throw new Error(result.error.message);
    }
    return true;
  };
}
