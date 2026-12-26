import { MAINTENANCE, MAINTENANCE_TEXT } from '../src/lib/maintenance.js';
import { createClient } from '@supabase/supabase-js';
import jwt from 'jsonwebtoken';

const CASHBACK_SUSPENDED = true; // management decision, 26 December 2026

const JWT_SECRET = process.env.PAYOUT_ADMIN_KEY;
const ADMIN_ADDRESS = (process.env.ADMIN_ADDRESS || '0x9e086e6c07d5108ce40d84e9df1ce43caedd2306').toLowerCase();

export default async function handler(req, res) {
  if (MAINTENANCE) return res.status(503).json({ error: MAINTENANCE_TEXT });
  if (req.method !== 'POST') return res.status(405).json({ error: 'Method not allowed' });
  // Cashback is suspended: no payout and no change of a claim or balance, also not by an administrator.
  if (CASHBACK_SUSPENDED) return res.status(503).json({ error: 'Cashback is suspended. No claim was changed.' });
  
  const token = req.headers['authorization']?.replace('Bearer ', '');
  try {
    const decoded = jwt.verify(token, JWT_SECRET);
    if (decoded.address?.toLowerCase() !== ADMIN_ADDRESS) throw new Error('Unauthorized');
  } catch { return res.status(401).json({ error: 'Unauthorized' }); }

  const { claim_id } = req.body;
  if (!claim_id) return res.status(400).json({ error: 'claim_id required' });

  const supabase = createClient(process.env.REACT_APP_SUPABASE_URL, process.env.SUPABASE_SERVICE_KEY);
  const { reason } = req.body;

  const { data: claimRow, error: fetchErr } = await supabase.from('cashback_claims').select('wallet_address,amount,status').eq('id', claim_id).single();
  if (fetchErr || !claimRow) return res.status(404).json({ error: 'Claim not found' });
  if (claimRow.status !== 'pending') return res.status(400).json({ error: 'Only pending claims can be rejected' });

  // claim_cashback() already decremented the balance when the claim was submitted -
  // rejecting must restore it, otherwise the user's cashback is silently lost.
  const { error: refundErr } = await supabase.rpc('increment_cashback', { wallet: claimRow.wallet_address, amt: String(claimRow.amount) });
  if (refundErr) return res.status(500).json({ error: 'Failed to restore balance: ' + refundErr.message });

  const { error } = await supabase.from('cashback_claims').update({ status: 'rejected', rejection_reason: reason || '' }).eq('id', claim_id);
  if (error) return res.status(500).json({ error: error.message });
  return res.json({ success: true });
}
