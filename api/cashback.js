import { CASHBACK_PAUSED_TEXT } from '../src/lib/cashbackPause.js';

// Suspended. There is no password that opens this route any more. Awards come back only when the server
// itself checks the payment on the blockchain.
export default function handler(req, res) {
  if (req.method !== 'POST') return res.status(405).end();
  return res.status(503).json({ error: CASHBACK_PAUSED_TEXT });
}
