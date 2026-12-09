import { useState } from 'react';
import { ethers } from 'ethers';
import { ls, lsSave, awaitReceipt, sendNotif, short, CURRENCY, getCurrencyForCountry, fetchArcGasPrice } from '../config';
import { getWalletProvider } from './getWalletProvider';

export function useSend({ signer, provider, address, walletName, rates, setStatus, setLoading, setTxns, awardCashback, refreshBal, cleanErr, setConfirmData, setConfirmAction, setShowConfirm }) {
  const[sendTo,setSendTo]=useState('');
  const[sendAmt,setSendAmt]=useState('');
  const[showScanner,setShowScanner]=useState(false);
  const[sendCtry,setSendCtry]=useState(()=>ls('arc_ctry',''));

  const handleSend=async()=>{setShowConfirm(false);const eth=getWalletProvider(walletName);if(!eth||!address){setStatus({type:'error',msg:'Please reconnect your wallet to send transactions'});return;}if(!sendTo||!sendAmt)return;const amt=parseFloat(sendAmt);if(isNaN(amt)||amt<=0)return;setLoading(true);setStatus({type:'info',msg:'Sending USDC...'});try{const value=ethers.parseUnits(sendAmt,18);const accts=await eth.request({method:'eth_requestAccounts'});const fromAddr=accts[0];const toAddr=ethers.getAddress(sendTo.trim().toLowerCase());const hexVal='0x'+value.toString(16);const gasPrice=await fetchArcGasPrice();const txHash=await eth.request({method:'eth_sendTransaction',params:[{from:fromAddr,to:toAddr,value:hexVal,gas:'0x5208',gasPrice:'0x'+gasPrice.toString(16)}]});const tx={hash:txHash};const rec={id:tx.hash+'_'+sendTo,hash:tx.hash,recipient:sendTo,amount:amt,country:sendCtry,timestamp:Math.floor(Date.now()/1000),status:'pending'};setTxns(prev=>{const u=[rec,...prev.slice(0,499)];lsSave('arc_txhistory_'+address,u);return u;});setStatus({type:'success',msg:'Sent '+sendAmt+' USDC to '+short(sendTo)});setSendTo('');setSendAmt('');awaitReceipt(provider,tx.hash).then(receipt=>{const confirmed=receipt==null?'pending':receipt.status===1?'confirmed':'failed';if(confirmed==='confirmed'){if(amt>=5){awardCashback(tx.hash,amt);}sendNotif('Transaction Confirmed','Your USDC transfer was confirmed on Arc Testnet.');}setTxns(prev=>{const u=prev.map(t=>t.hash===tx.hash?{...t,status:confirmed}:t);lsSave('arc_txhistory_'+address,u);return u;});});setTimeout(refreshBal,6000);}catch(e){setStatus({type:'error',msg:cleanErr(e)});}finally{setLoading(false);}};

  const handleSendReview=()=>{if(!sendTo||!sendAmt){setStatus({type:'error',msg:'Please fill all required fields'});return;}if(!ethers.isAddress(sendTo)&&!/^0x[0-9a-fA-F]{40}$/.test(sendTo)){setStatus({type:'error',msg:'Invalid recipient address'});return;}const amt=parseFloat(sendAmt);if(isNaN(amt)||amt<=0){setStatus({type:'error',msg:'Invalid amount'});return;}const cur=getCurrencyForCountry(sendCtry);const rows=[{k:'You Send',v:sendAmt+' USDC'},{k:'Recipient',v:short(sendTo)}];if(sendCtry&&cur&&rates[cur])rows.push({k:'They Receive',v:'~'+(amt*rates[cur]).toLocaleString('en',{maximumFractionDigits:2})+' '+cur,highlight:true});rows.push({k:'Estimated Fee',v:'~0.0005 USDC',highlight:true},{k:'Network',v:'Arc Testnet'});if(walletName?.toLowerCase().includes('okx')){handleSend();}else{setConfirmData({rows,confirmLabel:'Send to Wallet'});setConfirmAction(()=>handleSend);setShowConfirm(true);}};

  return { sendTo, setSendTo, sendAmt, setSendAmt, showScanner, setShowScanner, sendCtry, setSendCtry, handleSend, handleSendReview };
}
