import { z } from 'zod';

/**
 * The server later sends requests to this URL, so it is restricted to the browser vendors'
 * push services. Accepting any URL would let a user aim the server at internal hosts.
 */
const PUSH_HOSTS = [/^fcm\.googleapis\.com$/, /\.push\.services\.mozilla\.com$/, /\.notify\.windows\.com$/, /^web\.push\.apple\.com$/];

const pushEndpoint = z.url({ protocol: /^https$/ }).max(1000).refine((value) => {
  const { hostname, port } = new URL(value);
  return port === '' && PUSH_HOSTS.some((host) => host.test(hostname));
}, 'Unsupported push service');

export const pushSubscriptionSchema = z.object({
  endpoint: pushEndpoint,
  keys: z.object({ p256dh: z.string().min(1).max(200), auth: z.string().min(1).max(100) }),
});
export const pushUnsubscribeSchema = z.object({ endpoint: pushEndpoint });

export type PushSubscriptionInput = z.infer<typeof pushSubscriptionSchema>;
