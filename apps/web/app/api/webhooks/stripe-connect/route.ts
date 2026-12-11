/**
 * Stripe Connect webhook (PAY-005): events from organisers' Express accounts.
 *
 * Stripe sends connected-account events to a separate endpoint with its own
 * signing secret ("Listen to events on Connected accounts").
 * Local dev:  stripe listen --forward-connect-to localhost:3001/api/webhooks/stripe-connect
 * Production: add the endpoint in the dashboard with event account.updated.
 */

import type Stripe from 'stripe';
import { getStripe } from '@boletify/api/stripe';
import { syncConnectedAccount } from '@boletify/api/connect';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export async function POST(request: Request) {
  const secret = process.env.STRIPE_CONNECT_WEBHOOK_SECRET;
  const signature = request.headers.get('stripe-signature');
  if (!secret || !signature) {
    return new Response('Webhook not configured', { status: 400 });
  }

  const body = await request.text();
  let event: Stripe.Event;
  try {
    event = getStripe().webhooks.constructEvent(body, signature, secret);
  } catch (err) {
    console.error('[stripe connect webhook] signature verification failed', err);
    return new Response('Invalid signature', { status: 400 });
  }

  try {
    if (event.type === 'account.updated') {
      await syncConnectedAccount(event.data.object);
    }
  } catch (err) {
    console.error(`[stripe connect webhook] ${event.type} failed`, err);
    return new Response('Handler error', { status: 500 });
  }

  return Response.json({ received: true });
}
