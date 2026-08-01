// Generates a VAPID keypair for Web Push.
// Usage: npm run push:keygen — copy the output into .env.local.
// The private key must never be committed.

import webpush from 'web-push';

const keys = webpush.generateVAPIDKeys();

console.log('VAPID_SUBJECT=mailto:admin@swadlink.com');
console.log(`VAPID_PUBLIC_KEY=${keys.publicKey}`);
console.log(`VAPID_PRIVATE_KEY=${keys.privateKey}`);
