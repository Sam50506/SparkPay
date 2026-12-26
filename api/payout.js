import { MAINTENANCE, MAINTENANCE_TEXT } from '../src/lib/maintenance.js';
import { ethers } from 'ethers';
import { createClient } from '@supabase/supabase-js';
import jwt from 'jsonwebtoken';
import { rateLimit } from '../src/lib/rateLimit.js';

const CASHBACK_SUSPENDED = true; // management decision, 26 December 2026

const RPC = 'https://rpc.testnet.arc.network';
const CHAIN_ID = 5042002;
const ADMIN_KEY = process.env.PAYOUT_ADMIN_KEY;
const JWT_SECRET = process.env.PAYOUT_ADMIN_KEY;
const ADMIN_ADDRESS = (process.env.ADMIN_ADDRESS || '0x9e086e6c07d5108ce40d84e9df1ce43caedd2306').toLowerCase();

export default async function handler(req, res) {
  if (MAINTENANCE) return res.status(503).json({ error: MAINTENANCE_TEXT });
  if (req.method !== 'POST') return res.status(405).json({ error: 'Method not allowed' });
  // Cashback is suspended: no payout and no change of a claim or balance, also not by an administrator.
  if (CASHBACK_SUSPENDED) return res.status(503).json({ error: 'Cashback is suspended. No claim was changed.' });

  const allowed = await rateLimit(req, res, 'strict');
  if (!allowed) return;

  const authHeader = req.headers['authorization'];
  const token = authHeader?.startsWith('Bearer ') ? authHeader.slice(7) : null;
  let authorized = false;
  if (token) {
    try {
      const decoded = jwt.verify(token, JWT_SECRET);
      if (decoded.address?.toLowerCase() === ADMIN_ADDRESS) authorized = true;
    } catch (e) {}
  }
    if (!authorized) {
    return res.status(401).json({ error: 'Unauthorized - please re-verify with passkey' });
  }

  const supabase = createClient(
    process.env.SUPABASE_URL,
    process.env.SUPABASE_SERVICE_KEY
  );

  try {
    const { claim_id } = req.body || {};
    let query = supabase.from('cashback_claims').select('*').eq('status', 'pending');
    if (claim_id) query = query.eq('id', claim_id);
    const { data: claims, error } = await query;

    if (error) throw error;
    if (!claims || claims.length === 0) {
      return res.status(200).json({ message: 'No pending claims', paid: 0 });
    }

    const provider = new ethers.JsonRpcProvider(RPC, { name: 'Arc Testnet', chainId: CHAIN_ID });
    const wallet = new ethers.Wallet(process.env.PAYOUT_PRIVATE_KEY, provider);

    const USDC_ADDR = process.env.REACT_APP_USDC_ADDR || '0x3600000000000000000000000000000000000000'; // Arc-native USDC ERC20 interface
    const ERC20_ABI = ['function transfer(address to, uint256 amount) returns (bool)', 'function decimals() view returns (uint8)'];
    const usdc = new ethers.Contract(USDC_ADDR, ERC20_ABI, wallet);
    let decimals;
    try {
      decimals = await usdc.decimals();
    } catch (e) {
      return res.status(500).json({ error: 'Could not read USDC decimals() - refusing to guess. Check USDC_ADDR. ' + e.message });
    }

    const results = [];
    for (const claim of claims) {
      try {
        if (!ethers.isAddress(claim.wallet_address)) {
          results.push({ wallet: claim.wallet_address, amount: claim.amount, error: 'Invalid address', status: 'failed' });
          continue;
        }
        const feeData = await provider.getFeeData();
        const gasPrice = feeData?.gasPrice || ethers.parseUnits('21', 'gwei');
        const amount = ethers.parseUnits(claim.amount.toString(), decimals);
        const tx = await usdc.transfer(claim.wallet_address, amount, {
          gasLimit: 100000,
          gasPrice
        });
        const receipt = await tx.wait();
        const transferEvent = receipt.logs.some(log => log.address.toLowerCase() === USDC_ADDR.toLowerCase());
        if (receipt.status !== 1 || !transferEvent) {
          await supabase.from('cashback_claims').update({ status: 'failed', tx_hash: tx.hash }).eq('id', claim.id);
          results.push({ wallet: claim.wallet_address, amount: claim.amount, tx: tx.hash, status: 'failed', error: 'No transfer event emitted - funds likely not moved' });
          continue;
        }
        await supabase.from('cashback_claims').update({ status: 'paid', tx_hash: tx.hash }).eq('id', claim.id);
        results.push({ wallet: claim.wallet_address, amount: claim.amount, tx: tx.hash, status: 'paid' });
      } catch (e) {
        const raw = (e.shortMessage || e.reason || e.message || 'Unknown error').toLowerCase();
        let msg = 'Payout failed. Please check the payout wallet balance.';
        if (raw.includes('insufficient funds')) {
          msg = 'Payout wallet has insufficient funds for gas';
        } else if (raw.includes('transfer amount exceeds balance') || raw.includes('execution reverted')) {
          msg = 'Payout wallet does not have enough USDC to cover this payout';
        }
        console.error('Payout tx failed for claim', claim.id, e.message);
        results.push({ wallet: claim.wallet_address, amount: claim.amount, error: msg, status: 'failed' });
      }
    }

    // If a specific claim was requested, surface its result as a top-level error/success
    // so the admin UI (which only checks `error`) reflects the real outcome.
    if (claim_id && results.length === 1) {
      const r = results[0];
      if (r.status !== 'paid') {
        return res.status(200).json({ error: r.error || 'Payout failed', paid: 0, results });
      }
    }

    return res.status(200).json({ message: 'Payouts processed', paid: results.filter(r => r.status === 'paid').length, results });
  } catch (e) {
    return res.status(500).json({ error: e.message });
  }
}
