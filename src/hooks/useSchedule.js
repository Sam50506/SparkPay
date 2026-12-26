import { useCallback } from 'react';
import { ethers } from 'ethers';
import { SCHED_ADDR, ARC_CHAIN_ID, ARC_RPC_FALLBACK2, sbFetch, awaitReceipt, fetchArcGasPrice } from '../config';
import { lsSave, ls } from '../config';
import { getWalletProvider } from './getWalletProvider';
import { SCHEDULING_PAUSED, PAUSED_TEXT } from '../lib/schedulingPause';

/* Standalone read-only provider — never touches BrowserProvider, so it
   cannot trigger the "could not coalesce error" that ethers v6 throws
   when the testnet returns inconsistent network metadata. */
const readRpc = () => {
  const net = ethers.Network.from({ name: 'arc-testnet', chainId: ARC_CHAIN_ID });
  return new ethers.JsonRpcProvider(ARC_RPC_FALLBACK2, net, { staticNetwork: net });
};

export const SCHED_ABI = [
  'function schedule(address payable recipient,uint256 releaseTime,string calldata country) external payable returns (uint256)',
  'function execute(uint256 id) external',
  'function cancel(uint256 id) external',
  'function edit(uint256 id,address payable newRecipient,uint256 newReleaseTime,string calldata newCountry) external payable',
  'function adminEdit(uint256 id,address payable newRecipient,uint256 newAmount,uint256 newReleaseTime,string calldata newCountry) external payable',
  'function topUp(uint256 id) external payable',
  'function getPayment(uint256 id) external view returns (tuple(address sender,address recipient,uint256 amount,uint256 releaseTime,bool executed,bool cancelled,string country))',
  'function paymentCount() external view returns (uint256)',
  'function getUserPayments(address user) external view returns (uint256[])',
  'event PaymentScheduled(uint256 indexed id, address indexed sender, address indexed recipient, uint256 amount, uint256 releaseTime, string country)'
];

export function useSchedule({ signer, address, walletName, newSched, setNewSched, setLoading, setStatus, setTxns, refreshBal }) {

  const handleSchedule = useCallback(async () => {
    if (SCHEDULING_PAUSED) { setStatus({ type: 'error', msg: PAUSED_TEXT }); return; }
    const [sy,sm,sd]=newSched.next.split('-').map(Number);const [sh,smin]=(newSched.time||'12:00').split(':').map(Number);const releaseTimeCheck=Math.floor(new Date(sy,sm-1,sd,sh,smin,0).getTime()/1000);
    if (releaseTimeCheck < Math.floor(Date.now()/1000) + 120) {
      setStatus({ type: 'error', msg: 'Release time must be at least 2 minutes in the future.' });
      return;
    }
    if (!newSched.addr || !newSched.amount || !newSched.next) {
      setStatus({ type: 'error', msg: 'Fill all required fields' });
      return;
    }
    if (!signer) { setStatus({ type: 'error', msg: 'Connect your wallet first' }); return; }
    const releaseTime=Math.floor(new Date(sy,sm-1,sd,sh,smin,0).getTime()/1000);
    setLoading(true);
    let tx;
    try {
      const amt = ethers.parseUnits(newSched.amount, 18);
      setStatus({ type: 'info', msg: 'Locking USDC in escrow...' });

      /* Bypass ethers v6 BrowserProvider/Signer — send directly via MetaMask
         to avoid staticNetwork interference causing error 4100. */
      const eth = getWalletProvider(walletName);
      if (!eth) { setStatus({ type: 'error', msg: 'Wallet not found. Please reconnect.' }); setLoading(false); return; }
      const accts = await eth.request({ method: 'eth_requestAccounts' });
      const fromAddr = accts[0];
      const iface = new ethers.Interface(SCHED_ABI);
      const data = iface.encodeFunctionData('schedule', [
        ethers.getAddress(newSched.addr.trim()),
        releaseTime,
        newSched.country || ''
      ]);
      const gasPrice = await fetchArcGasPrice();
      const txHash = await eth.request({
        method: 'eth_sendTransaction',
        params: [{
          from: fromAddr,
          to: SCHED_ADDR,
          value: '0x' + amt.toString(16),
          data: data,
          gas: '0x30d40',
          gasPrice: '0x' + gasPrice.toString(16)
        }]
      });
      tx = { hash: txHash };
      setStatus({ type: 'info', msg: 'Transaction submitted! Waiting for confirmation...' });

      const finalizeSchedule = async () => {
        setStatus({ type: 'success', msg: 'Payment scheduled! USDC locked in escrow until ' + new Date(releaseTime * 1000).toLocaleString() });
        let saveFailed = false;
        try {
          // Read the real payment id from the PaymentScheduled event instead of
          // guessing from paymentCount() - guessing is a race condition when another
          // user's schedule() call gets mined in between, which causes id collisions
          // that silently overwrite each other in the database.
          const rp2 = readRpc();
          const receipt = await rp2.getTransactionReceipt(tx.hash);
          let newId = null;
          for (const log of receipt?.logs || []) {
            if (log.address.toLowerCase() !== SCHED_ADDR.toLowerCase()) continue;
            try {
              const parsed = iface.parseLog(log);
              if (parsed?.name === 'PaymentScheduled') { newId = Number(parsed.args.id); break; }
            } catch (_) { /* not this event, skip */ }
          }
          if (newId === null) throw new Error('Could not find PaymentScheduled event in transaction logs');

          const saveRow = () => fetch('/api/schedule-request', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              action: 'create',
              payment_id: newId, sender: address, recipient: ethers.getAddress(newSched.addr.trim()),
              amount: newSched.amount, release_time: releaseTime, country: newSched.country || '',
              tx_hash: tx.hash
            })
          }).then(async r => { if (!r.ok) throw new Error(await r.text()); });

          try {
            await saveRow();
          } catch (firstErr) {
            console.error('Failed to save scheduled_payments row, retrying once:', firstErr.message);
            await new Promise(r => setTimeout(r, 3000));
            await saveRow();
          }
        } catch (dbErr) {
          saveFailed = true;
          console.error('Failed to save scheduled_payments row after retry:', dbErr.message);
          setStatus({ type: 'error', msg: 'Payment was scheduled on-chain, but saving it to the app failed. Please save this transaction hash and contact support so it can be recorded manually: ' + tx.hash });
        }
        const schedRec = {
          id: tx.hash + '_sched', hash: tx.hash, recipient: newSched.addr,
          amount: parseFloat(newSched.amount), country: newSched.country,
          timestamp: releaseTime, status: 'scheduled', type: 'scheduled', releaseTime
        };
        setTxns(prev => {
          const u = [schedRec, ...prev.slice(0, 499)];
          lsSave('arc_txhistory_' + address, u);
          return u;
        });
        setNewSched({ addr: '', amount: '', country: '', freq: 'once', next: '', time: '' });
        setTimeout(refreshBal, 4000);
      };

      try {
        // Use standalone RPC to wait for receipt — avoids coalesce on polling
        const rp = readRpc();
        await Promise.race([
          rp.waitForTransaction(tx.hash, 1, 30000),
          new Promise((_, r) => setTimeout(() => r(new Error('timeout')), 30000))
        ]);
      } catch (waitErr) {
        // SECURITY/UX: at this point `tx` already exists, meaning the transaction
        // was genuinely broadcast to the network. ANY failure from here on (a 30s
        // timeout, an RPC rate-limit glitch like "could not coalesce error", or any
        // other polling hiccup) means we failed to OBSERVE confirmation - it does
        // NOT mean the transaction itself failed. Treating those as "scheduling
        // failed" is a false negative that can cause the user to resubmit and lock
        // funds twice for what may already be a successful schedule. So: never
        // declare failure here. Always fall back to background polling via
        // awaitReceipt and only report an outcome once we have a real answer.
        console.warn('tx.wait() did not resolve cleanly, falling back to background poll:', waitErr.message);
        setStatus({ type: 'info', msg: 'Still confirming on-chain (this can take a bit longer than usual)... Transaction hash: ' + tx.hash });
        setLoading(false);
        awaitReceipt(readRpc(), tx.hash, 300000).then(receipt => {
          if (receipt) {
            finalizeSchedule();
          } else {
            setStatus({ type: 'error', msg: 'Could not confirm transaction after 5 minutes. Before retrying, check this tx hash on the block explorer to make sure you don\'t schedule it twice: ' + tx.hash });
          }
        });
        return;
      }
      await finalizeSchedule();
    } catch (e) {
      console.error('Schedule error full:', e);
      console.error('Schedule error JSON:', JSON.stringify(e, Object.getOwnPropertyNames(e), 2));
      console.error('Inner e.error:', e?.error);
      console.error('Inner e.info:', e?.info);

      // If tx was already broadcast, fall back to background polling regardless of error type
      if (typeof tx !== 'undefined' && tx?.hash) {
        console.warn('Error after tx broadcast, falling back to poll:', tx.hash);
        setStatus({ type: 'info', msg: 'Confirming your transaction in the background... Hash: ' + tx.hash });
        setLoading(false);
        awaitReceipt(readRpc(), tx.hash, 300000).then(receipt => {
          if (receipt) {
            setStatus({ type: 'success', msg: 'Payment scheduled! USDC locked in escrow until ' + new Date(releaseTime * 1000).toLocaleString() });
            setNewSched({ addr: '', amount: '', country: '', freq: 'once', next: '', time: '' });
            setTimeout(refreshBal, 4000);
          } else {
            setStatus({ type: 'error', msg: 'Could not confirm after 5 min. Check tx on explorer before retrying: ' + tx.hash });
          }
        });
        return;
      }

      /* "could not coalesce error" is ethers v6 wrapping an unrecognized
         error from the wallet/RPC. The REAL error is inside e.error or
         e.info.error. Dig it out so the user sees what actually failed. */
      const inner = e?.error?.message || e?.info?.error?.message || e?.error?.data?.message || '';
      const outerMsg = e?.reason || e?.shortMessage || e?.message || 'Unknown error';
      // Combine: show inner error if it exists and is different from outer
      const realMsg = (inner && !outerMsg.includes(inner)) ? inner : outerMsg;

      let msg = 'Scheduling failed: ' + realMsg;
      if (e?.code === 4001 || e?.code === 'ACTION_REJECTED' || inner.includes('rejected') || inner.includes('denied')) msg = 'Transaction cancelled.';
      else if (realMsg.includes('Too early')) msg = 'Release time must be in the future.';
      else if (realMsg.includes('insufficient') || inner.includes('insufficient')) msg = 'Insufficient balance to lock this amount.';
      else if (realMsg.includes('reverted') || inner.includes('revert')) msg = 'Transaction reverted: '+(e?.reason||inner||'Make sure the release time is in the future and your balance covers the amount.');
      else if (realMsg.includes('coalesce')) msg = 'Scheduling failed (wallet error): ' + (inner || 'Open browser console (F12) for details. Likely: insufficient balance, wrong network, or RPC issue.');
      setStatus({ type: 'error', msg });
    }
    setLoading(false);
  }, [signer, address, walletName, newSched, setNewSched, setLoading, setStatus, setTxns, refreshBal]);

  const handleExecute = useCallback(async (id) => {
    const eth = getWalletProvider(walletName);
    if (!eth || !address) { setStatus({ type: 'error', msg: 'Wallet not found. Please reconnect.' }); return; }
    setLoading(true);
    try {
      const accts = await eth.request({ method: 'eth_requestAccounts' });
      const fromAddr = accts[0];
      const iface = new ethers.Interface(SCHED_ABI);
      const data = iface.encodeFunctionData('execute', [id]);
      const gasPrice = await fetchArcGasPrice();
      const txHash = await eth.request({
        method: 'eth_sendTransaction',
        params: [{ from: fromAddr, to: SCHED_ADDR, data: data, gas: '0x30d40', gasPrice: '0x' + gasPrice.toString(16) }]
      });
      const rp = readRpc();
      await Promise.race([
        rp.waitForTransaction(txHash, 1, 30000),
        new Promise((_, r) => setTimeout(() => r(new Error('timeout')), 30000))
      ]).catch(() => {});
      const execData = ls('arc_sched_exec_' + address, {});
      execData[id] = { hash: txHash, ts: Math.floor(Date.now() / 1000) };
      lsSave('arc_sched_exec_' + address, execData);
      setStatus({ type: 'success', msg: 'Payment released successfully!' });
    } catch (e) {
      const cleanErr = err => {
        if (!err) return 'Something went wrong.';
        if (err?.code === 4001 || err?.code === 'ACTION_REJECTED') return 'Transaction cancelled.';
        if (err?.message?.includes('insufficient')) return 'Insufficient balance.';
        if (err?.message?.includes('reverted')) return 'Transaction reverted.';
        if (err?.message?.includes('user rejected')) return 'Transaction cancelled.';
        return err?.message?.slice(0, 100) || 'Transaction failed.';
      };
      setStatus({ type: 'error', msg: cleanErr(e) });
    }
    setLoading(false);
  }, [address, walletName, setLoading, setStatus]);

  const handleCancelSched = useCallback(async (id) => {
    const eth = getWalletProvider(walletName);
    if (!eth || !address) { setStatus({ type: 'error', msg: 'Wallet not found. Please reconnect.' }); return; }
    setLoading(true);
    try {
      // Read payment data from RPC (read-only, no wallet needed)
      const rp = readRpc();
      const schedContract = new ethers.Contract(SCHED_ADDR, SCHED_ABI, rp);
      const payment = await schedContract.getPayment(id);

      // Send cancel via correct wallet
      const accts = await eth.request({ method: 'eth_requestAccounts' });
      const fromAddr = accts[0];
      const iface = new ethers.Interface(SCHED_ABI);
      const data = iface.encodeFunctionData('cancel', [id]);
      const gasPrice = await fetchArcGasPrice();
      const txHash = await eth.request({
        method: 'eth_sendTransaction',
        params: [{ from: fromAddr, to: SCHED_ADDR, data: data, gas: '0x30d40', gasPrice: '0x' + gasPrice.toString(16) }]
      });
      await Promise.race([
        rp.waitForTransaction(txHash, 1, 30000),
        new Promise((_, r) => setTimeout(() => r(new Error('timeout')), 30000))
      ]).catch(() => {});
      setTxns(prev => {
        const updated = prev.map(t =>
          t.type === 'scheduled' &&
          t.status === 'scheduled' &&
          t.recipient === payment.recipient &&
          Math.abs(parseFloat(t.amount) - parseFloat(ethers.formatUnits(payment.amount, 18))) < 0.001
            ? { ...t, status: 'cancelled' }
            : t
        );
        lsSave('arc_txhistory_' + address, updated);
        return updated;
      });
      setStatus({ type: 'success', msg: 'Cancelled. USDC refunded to your wallet.' });
      setTimeout(refreshBal, 4000);
    } catch (e) {
      const cleanErr = err => {
        if (!err) return 'Something went wrong.';
        if (err?.code === 4001 || err?.code === 'ACTION_REJECTED') return 'Transaction cancelled.';
        if (err?.message?.includes('insufficient')) return 'Insufficient balance.';
        if (err?.message?.includes('reverted')) return 'Transaction reverted.';
        return err?.message?.slice(0, 100) || 'Transaction failed.';
      };
      setStatus({ type: 'error', msg: cleanErr(e) });
    }
    setLoading(false);
  }, [address, walletName, setLoading, setStatus, setTxns, refreshBal]);

  return { handleSchedule, handleExecute, handleCancelSched };
}
