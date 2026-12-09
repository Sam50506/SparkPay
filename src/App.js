/* eslint-disable no-undef */
import './App.css';
import React, { useState, useEffect, useCallback, useRef } from 'react';
import { startRegistration, startAuthentication } from '@simplewebauthn/browser';
import { useWallet } from './hooks/useWallet';
import { useInvoices } from './hooks/useInvoices';
import { useSend } from './hooks/useSend';
import { useMulti } from './hooks/useMulti';
import { useSchedule, SCHED_ABI } from './hooks/useSchedule';
import { useContractHistory } from './hooks/useContractHistory';
import Faucet from './components/Faucet';
import MultiSend from './components/MultiSend';
import TimePicker from './components/TimePicker';
import SplashScreen from './components/SplashScreen';
import CountrySelect from './components/CountrySelect';
import ConfirmModal from './components/ConfirmModal';
import QRModal from './components/QRModal';
import OnboardingModal, { SparkPayLogo } from './components/OnboardingModal';
import { IC } from './icons';
import { NavTooltip, CashbackToast, ResumeModal, WalletPicker } from './components/Modals';

import { AdminPanel } from './components/AdminPanel';
import QRScanner from './components/QRScanner';
import RatesPage from './components/RatesPage';
import RewardsPage from './components/RewardsPage';
import InvoicePage from './components/InvoicePage';
import PayPage from './components/PayPage';
import SchedulePage from './components/SchedulePage';
import SendPage from './components/SendPage';
import HistoryPage from './components/HistoryPage';
import ContactsPage from './components/ContactsPage';
import FeesPage from './components/FeesPage';
import ReceivePage from './components/ReceivePage';
import AboutPage from './components/AboutPage';
import FaqPage from './components/FaqPage';
import NeedHelpPage from './components/NeedHelpPage';
import SettingsPage from './components/SettingsPage';

import Lottie from 'lottie-react';
import arcpayAnimation from './arcpay-animation.json';
import { ethers } from 'ethers';
import { AreaChart, Area, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer } from 'recharts';
import { QRCodeSVG } from 'qrcode.react';
import { Html5Qrcode } from 'html5-qrcode';
import { ARC_CHAIN_ID, DEFAULT_MAINTENANCE, ADMIN_ADDRESS, ARC_RPC_FALLBACK, ARC_RPC_FALLBACK2, ARC_RPC_FALLBACK3, SCHED_ADDR, REMIT_ADDR, USDC_ADDR, SB_URL, SB_KEY, APP_URL } from './config';
import { COUNTRIES, ALL_COUNTRIES, ALL_CURRENCY, ALL_CC, CC, flagEmoji, CURRENCY, getCurrencyForCountry } from './config';
import { REMIT_ABI, ERC20_ABI } from './config';
import { short, sendNotif, fmtUsdc, fmtDate, fmtTime, ls, lsSave, awaitReceipt } from './config';
import { buildChart } from './config';
import { addrColor, isValidAddr } from './config';
import { sbFetch, sbInsert, sbSelect, sbUpdate } from './config';

function AppInner() {
  const isAdminRoute = window.location.hash === '#admin';
  const[maintenanceMode,setMaintenanceMode]=useState(DEFAULT_MAINTENANCE);
  const[maintenanceLoaded,setMaintenanceLoaded]=useState(false);
  useEffect(()=>{
    fetch(SB_URL+'/rest/v1/settings?key=eq.maintenance_mode&select=value',{
      headers:{'apikey':SB_KEY,'Authorization':'Bearer '+SB_KEY}
    }).then(r=>r.json()).then(d=>{
      if(d&&d[0])setMaintenanceMode(d[0].value==='true');
      setMaintenanceLoaded(true);
    }).catch(()=>setMaintenanceLoaded(true));
  },[]);
  const[tab,setTab]=useState('send');const[status,setStatus]=useState(null);const[loading,setLoading]=useState(false);const[mobOpen,setMobOpen]=useState(false);const[dm,setDm]=useState(()=>{const saved=ls('arc_dm');if(saved===null||saved===undefined)return false;return saved===true||saved==='true';});
  const { provider, signer, address, balance, setBalance, walletName, setWalletName, isResumed, setIsResumed, wcProvRef, doDisconnect, refreshBal, connectBrowser, connectWC, findProviderByName } = useWallet({ setStatus });
  const wcInitRef=useRef(null);const[showPicker,setShowPicker]=useState(false);const isPWA=window.matchMedia('(display-mode: standalone)').matches||window.navigator.standalone===true;const[splash,setSplash]=useState(!isPWA);const[showOnboarding,setShowOnboarding]=useState(()=>!ls('arc_onboarded',false));const[faucetLoading,setFaucetLoading]=useState(false);const[showWalletPrompt,setShowWalletPrompt]=useState(false);const[faucetMsg,setFaucetMsg]=useState(null);const[lastClaim,setLastClaim]=useState(0);const[showFaucetFrame,setShowFaucetFrame]=useState(false);useEffect(()=>{if(address)setLastClaim(ls('arc_faucet_last_'+address,0));},[address]);
  const[showResumeModal,setShowResumeModal]=useState(false);const[savedSession,setSavedSession]=useState(null);
  const[showConfirm,setShowConfirm]=useState(false);const[confirmData,setConfirmData]=useState(null);const[confirmAction,setConfirmAction]=useState(null);
  const[showQR,setShowQR]=useState(false);const[rates,setRates]=useState({});
  
  const[payId,setPayId]=useState('');
  const[txns,setTxns]=useState([]);
  const[contractTxns,setContractTxns]=useState([]);
  const[contacts,setContacts]=useState([]);const[contactsLoaded,setContactsLoaded]=useState(false);const[cName,setCName]=useState('');const[cAddr,setCAddr]=useState('');const[cCtry,setCCtry]=useState('');const[editId,setEditId]=useState(null);
  const[scheds,setScheds]=useState(()=>ls('arc_scheds',[]));const[newSched,setNewSched]=useState({addr:'',amount:'',country:'',freq:'weekly',next:'',time:'09:00'});const[editSchedId,setEditSchedId]=useState(null);const[editSchedData,setEditSchedData]=useState(null);
  const[defCtry,setDefCtry]=useState(()=>ls('arc_ctry',''));
  const[cashbackPending,setCashbackPending]=useState(0);const[seenCashback,setSeenCashback]=useState(()=>ls('arc_seen_cashback_'+address,0));const[cashbackHistory,setCashbackHistory]=useState([]);
  useEffect(()=>{
    if(!address)return;
    const fetchCashback=()=>{
      sbSelect('cashback_balances','wallet_address=eq.'+address+'&select=pending_amount').then(rows=>{
        setCashbackPending(rows?.[0]?.pending_amount?parseFloat(rows[0].pending_amount):0);
      }).catch(()=>{});
    };
    fetchCashback();
    const t=setInterval(fetchCashback,15000);
    sbSelect('cashback_events','wallet_address=eq.'+address+'&select=amount,tx_hash,created_at&order=created_at.desc&limit=50').then(rows=>{
      setCashbackHistory((rows||[]).map(r=>({amount:parseFloat(r.amount),txHash:r.tx_hash,ts:new Date(r.created_at).getTime()})));
    }).catch(()=>{});
    return()=>clearInterval(t);
  },[address]);
  const[showCashbackToast,setShowCashbackToast]=useState(false);const[cashbackToastData,setCashbackToastData]=useState(null);const[claimLoading,setClaimLoading]=useState(false);const[claimSubmitted,setClaimSubmitted]=useState(false);const[claimAmt,setClaimAmt]=useState('');const[myClaimsHistory,setMyClaimsHistory]=useState([]);const[claimsLoading,setClaimsLoading]=useState(false);const[manageTxns,setManageTxns]=useState(false);const[rateSearch,setRateSearch]=useState('');const[manageContacts,setManageContacts]=useState(false);const[selectedContacts,setSelectedContacts]=useState([]);const[cSearch,setCSearch]=useState('');const[showAdd,setShowAdd]=useState(false);const[selectedTxns,setSelectedTxns]=useState([]);const[deletedHashes,setDeletedHashes]=useState(()=>new Set([]));const[txSearch,setTxSearch]=useState('');const[txFilter,setTxFilter]=useState('all');const[txPage,setTxPage]=useState(1);const[expandedTx,setExpandedTx]=useState(null);const[showTxns,setShowTxns]=useState(true);const[pendingClaimsCount,setPendingClaimsCount]=useState(0);

  useEffect(()=>{if(address&&contactsLoaded)lsSave('arc_contacts_'+address,contacts);},[contacts,address,contactsLoaded]);
  useEffect(()=>lsSave('arc_scheds',scheds),[scheds]);
  useEffect(()=>{if(address){const cutoff=Math.floor(Date.now()/1000)-(30*24*60*60);const all=ls('arc_txhistory_'+address,[]);const recent=all.filter(t=>!t.timestamp||t.timestamp>cutoff);if(recent.length<all.length){lsSave('arc_txhistory_'+address,recent);setStatus({type:'info',msg:'Transactions older than 30 days have been removed to keep your app running smoothly.'});}setTxns(recent);}},[address]);
  useEffect(()=>{if(address)lsSave('arc_txhistory_'+address,txns);},[txns,address]);
  useEffect(()=>lsSave('arc_dm',dm),[dm]);
  useEffect(()=>lsSave('arc_ctry',defCtry),[defCtry]);
  
  // cashbackHistory now fetched from Supabase, not localStorage
  useEffect(()=>{if(address)lsSave('arc_session',{address,walletType:walletName,ts:Date.now()});},[address,walletName]);
  useEffect(()=>{if(!splash){const s=ls('arc_session',null);if(s&&s.address&&!address&&Date.now()-s.ts<86400000){setSavedSession(s);setShowResumeModal(true);}}},[splash]);// eslint-disable-line
  useEffect(()=>{const p=new URLSearchParams(window.location.search);const pa=p.get('pay');const pamt=p.get('amount');if(pa){setSendTo(pa);if(pamt)setSendAmt(pamt);setTab('send');}const inv=p.get('inv');if(inv){try{const i=JSON.parse(atob(inv));const s=ls('arc_invoices',[]);if(!s.find(x=>x.id===i.id))lsSave('arc_invoices',[i,...s]);setPayId(i.id);setTab('pay');}catch{}}},[]);
  useEffect(()=>{fetch('https://api.exchangerate-api.com/v4/latest/USD').then(r=>r.json()).then(d=>setRates(d.rates||{})).catch(()=>setRates({PKR:279,NGN:1371,INR:96.7,PHP:61.8,BDT:122.8,MXN:17.4,BRL:5.03,IDR:17713,VND:26222,GHS:11.5,KES:129,EGP:53.1,TRY:45.6,ARS:1399,COP:3795,UAH:44.2,ETB:155.9,TZS:2572,UGX:3734,NPR:154.6}));},[]);

  useEffect(()=>{if(signer&&address){refreshBal();setContacts(ls('arc_contacts_'+address,[]));setContactsLoaded(true);setDeletedHashes(new Set(ls('arc_deleted_hashes_'+address,[])));}},[signer,address,refreshBal]);
  useEffect(()=>{if(!signer||!address)return;const t=setInterval(refreshBal,15000);return()=>clearInterval(t);},[signer,address,refreshBal]);

  const getC=()=>({remit:new ethers.Contract(REMIT_ADDR,REMIT_ABI,signer),usdc:new ethers.Contract(USDC_ADDR,ERC20_ABI,signer)});
  const { loadContractHistory } = useContractHistory({ address, provider, setContractTxns });
  const loadDeletedHashes=useCallback(async()=>{
  try{
    const rows=await sbSelect('deleted_txns','wallet_address=eq.'+address+'&select=tx_hash');
    const remote=new Set((rows||[]).map(r=>r.tx_hash));
    const local=new Set(ls('arc_deleted_hashes_'+address,[]));
    const merged=new Set([...remote,...local]);
    lsSave('arc_deleted_hashes_'+address,[...merged]);
    setDeletedHashes(merged);
    return merged;
  }catch(e){return new Set(ls('arc_deleted_hashes_'+address,[]));}
},[address]);

  const awardCashback=useCallback(async(txHash,txAmount)=>{if(!txAmount||parseFloat(txAmount)<5)return;const amt=parseFloat((parseFloat(txAmount)*0.01).toFixed(3));if(amt<=0)return;
    try{
      const r=await fetch('/api/cashback',{method:'POST',headers:{'Content-Type':'application/json','x-internal-secret':process.env.REACT_APP_INTERNAL_SECRET||'sparkpay_internal_2805'},body:JSON.stringify({action:'award',wallet_address:address,amount:amt,tx_hash:txHash})});
      const d=await r.json();
      if(d.success){setCashbackPending(d.newBalance);}
    }catch(e){console.error('Cashback award failed:',e);}
    setCashbackHistory(prev=>[{amount:amt,txHash,ts:Date.now()},...prev.slice(0,49)]);setCashbackToastData({amount:amt.toFixed(3)});setShowCashbackToast(true);
  },[address]);
  const refreshPendingTxns=useCallback(async()=>{
    try{
      const rp=new ethers.JsonRpcProvider(ARC_RPC_FALLBACK2,{name:'Arc Testnet',chainId:ARC_CHAIN_ID});
      const stored=ls('arc_txhistory_'+address,[]);
      const pending=stored.filter(t=>t.status==='pending'||t.status==='submitted');
      if(!pending.length)return;
      const updated=[...stored];
      for(const tx of pending){
        try{
          const r=await rp.getTransactionReceipt(tx.hash);
          if(r&&r.blockNumber){
            const confirmed=r.status===1?'confirmed':'failed';
            const idx=updated.findIndex(t=>t.hash===tx.hash);
            if(idx>=0){updated[idx]={...updated[idx],status:confirmed};if(confirmed==='confirmed')awardCashback(tx.hash,updated[idx].amount);}
          }
        }catch(_){}
      }
      lsSave('arc_txhistory_'+address,updated);
      setTxns(updated);
    }catch(_){}
  },[address]);
  useEffect(()=>{if(tab==='history'&&signer){loadDeletedHashes().then(()=>loadContractHistory());setTxPage(1);setTxSearch('');setTxFilter('all');setExpandedTx(null);}if(signer&&address){(async()=>{try{let sched=null;for(const url of [ARC_RPC_FALLBACK2,ARC_RPC_FALLBACK3,ARC_RPC_FALLBACK]){try{const rp=new ethers.JsonRpcProvider(url,{name:'Arc Testnet',chainId:ARC_CHAIN_ID});await rp.getBlockNumber();sched=new ethers.Contract(SCHED_ADDR,SCHED_ABI,rp);break;}catch(_){}}if(!sched){sched=new ethers.Contract(SCHED_ADDR,SCHED_ABI,signer.provider||provider);}const scheduledTxns=txns.filter(t=>t.type==='scheduled'&&t.status==='scheduled');for(const st of scheduledTxns){const idMatch=st.id&&st.id.includes('_sched')?null:null;}const rawIds=await sched.getUserPayments(address);const ids=[...rawIds].map(x=>Number(x));const entries=await Promise.all(ids.map(async i=>[i,await sched.getPayment(i)]));const onChainMap=Object.fromEntries(entries);setTxns(prev=>{let changed=false;const updated=prev.map(t=>{if(t.type==='scheduled'&&t.status==='scheduled'){const match=Object.entries(onChainMap).find(([id,p])=>p.recipient.toLowerCase()===t.recipient.toLowerCase()&&Math.abs(parseFloat(ethers.formatUnits(p.amount,18))-parseFloat(t.amount))<0.001&&Number(p.releaseTime)===Number(t.releaseTime||t.timestamp));if(match){const[,p]=match;if(p.executed){changed=true;return{...t,status:'confirmed'};}if(p.cancelled){changed=true;return{...t,status:'cancelled'};}}}return t;});if(changed)lsSave('arc_txhistory_'+address,updated);return changed?updated:prev;});}catch(e){console.log('sync error',e);}})();}},[tab,signer,address]);useEffect(()=>{setStatus(null);},[tab]);useEffect(()=>{if(tab==='rewards'&&address){fetchMyClaims();setSeenCashback(cashbackPending);lsSave('arc_seen_cashback_'+address,cashbackPending);}},[tab,address]);useEffect(()=>{if(tab==='settings'&&address&&address.toLowerCase()==='0x9e086e6c07d5108ce40d84e9df1ce43caedd2306'){sbSelect('cashback_claims','status=eq.pending&select=id').then(rows=>setPendingClaimsCount(rows?.length||0)).catch(()=>{});}},[tab,address]);

  const fetchMyClaims=async()=>{if(!address)return;setClaimsLoading(true);try{const rows=await sbSelect('cashback_claims','wallet_address=eq.'+address+'&order=timestamp.desc&limit=10');setMyClaimsHistory(rows||[]);if(rows&&rows.length>0&&rows[0].status==='paid'&&claimSubmitted===true){setClaimSubmitted('paid');setTimeout(()=>setClaimSubmitted(false),5000);}}catch(e){console.error(e);}setClaimsLoading(false);};
  const claimCashback=async(turnstileToken)=>{const amt=parseFloat(claimAmt)||cashbackPending;if(cashbackPending<5||claimLoading||amt<5||amt>cashbackPending)return;if(!turnstileToken){setStatus({type:'error',msg:'Security check failed. Please try again.'});return;}setClaimLoading(true);try{
    const claimRes=await fetch('/api/cashback',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({action:'claim',wallet_address:address,amount:amt,turnstileToken})});
    const claimData=await claimRes.json();
    if(!claimRes.ok)throw new Error(claimData.error||'Claim failed');
    setClaimSubmitted(true);setCashbackPending(claimData.newBalance);
  }catch(e){setStatus({type:'error',msg:'Claim failed: '+e.message});}setClaimLoading(false);};

  const exportCSV=()=>{const rows=[['Type','Hash','Recipient','Amount (USDC)','Country','Date','Status'],...txns.map(t=>['Send',t.hash||'',t.recipient||'',t.amount||'',t.country||'',fmtDate(t.timestamp),t.status||'']),...ls('arc_invoices',[]).map(i=>['Invoice',i.id||'',i.payer||'',i.amount||'',i.country||'',fmtDate(i.ts),i.paid?'Paid':'Unpaid']),...scheds.map(s=>['Scheduled','',s.addr||'',s.amount||'',s.country||'',s.next||'',s.freq||''])];const csv=rows.map(r=>r.map(v=>'"'+String(v).replace(/"/g,'""')+'"').join(',')).join('\n');const blob=new Blob([csv],{type:'text/csv;charset=utf-8;'});const url=URL.createObjectURL(blob);const a=document.createElement('a');a.href=url;a.download='sparkpay-history.csv';a.click();URL.revokeObjectURL(url);};

  const schedHashes=new Set(contractTxns.filter(r=>r.type==='scheduled'||r.type==='refund'||r.type==='scheduled_received').map(r=>r.hash));const allTxns=[...txns.filter(t=>!(t.type==='scheduled'&&contractTxns.some(c=>c.type==='scheduled'&&c.recipient.toLowerCase()===(t.recipient||'').toLowerCase()&&Math.abs(parseFloat(c.amount)-parseFloat(t.amount))<0.01))),...contractTxns.filter(r=>!txns.find(l=>l.hash===r.hash))].filter(t=>!deletedHashes.has(t.hash)).sort((a,b)=>Number(b.sortTime||b.timestamp||0)-Number(a.sortTime||a.timestamp||0));
  const chartData=buildChart(allTxns);const totalSent=allTxns.filter(t=>!t.received&&t.type!=='refund'&&t.status!=='scheduled').reduce((s,t)=>{const n=typeof t.amount==='bigint'||typeof t.amount==='object'?parseFloat(ethers.formatUnits(BigInt(t.amount.toString()),18)):parseFloat(t.amount);const v=isNaN(n)?0:n;return s+(v<0?0:v);},0);
  const hasPendingTx=txns.some(t=>t.status==='pending'||t.status==='submitted');
  const recentRecipients=[...new Set(txns.filter(t=>t.recipient&&!t.hash?.startsWith('0xdemo')).map(t=>t.recipient))].slice(0,5);
  const statusCls=s=>!s?null:({success:'ap-status ap-status-success',error:'ap-status ap-status-error',warning:'ap-status ap-status-warning',info:'ap-status ap-status-info'}[s.type]||'ap-status ap-status-info');
  const cleanErr=e=>{if(!e)return'Something went wrong.';console.error('TX error full:',e);console.error('TX error JSON:',JSON.stringify(e,Object.getOwnPropertyNames(e),2));const inner=e?.error?.message||e?.info?.error?.message||e?.error?.data?.message||'';const m=e?.message||'';console.error('outer:',m,'inner:',inner,'code:',e?.code);if(e?.code===4001||e?.code==='ACTION_REJECTED')return'Transaction cancelled.';if(m.includes('user rejected'))return'Transaction cancelled.';const raw=(inner||m||'Unknown error').slice(0,200);if(raw.includes('insufficient funds'))return'Insufficient funds for this transaction.';if(raw.includes('nonce'))return'Transaction conflict — please try again.';if(raw.includes('gas'))return'Network fee estimation failed — please try again.';if(raw.includes('revert'))return'Transaction would fail — check the amount and recipient.';if(raw.includes('timeout')||raw.includes('Timeout'))return'Network timeout — please try again.';return'Transaction failed. Please try again.';};
  const { invPayer, setInvPayer, invAmt, setInvAmt, invDesc, setInvDesc, invCtry, setInvCtry, invId, setInvId, payDet, setPayDet, handleCreateInv, handlePayInv, handlePayInvReview } = useInvoices({ address, signer, provider, walletName, setStatus, setLoading, setTxns, awardCashback, refreshBal, payId, setPayId, cleanErr, setShowConfirm });
  const { sendTo, setSendTo, sendAmt, setSendAmt, showScanner, setShowScanner, sendCtry, setSendCtry, handleSend, handleSendReview } = useSend({ signer, provider, address, walletName, rates, setStatus, setLoading, setTxns, awardCashback, refreshBal, cleanErr, setConfirmData, setConfirmAction, setShowConfirm });
  const sendCurrency=getCurrencyForCountry(sendCtry);const sendRate=sendCurrency?rates[sendCurrency]:null;const convertedVal=(()=>{if(!sendAmt||!sendCtry||!sendRate)return null;return(parseFloat(sendAmt)*sendRate).toLocaleString('en',{maximumFractionDigits:2});})();
  const { multi, setMulti, handleMulti, handleMultiReview } = useMulti({ signer, address, walletName, setStatus, setLoading, setTxns, awardCashback, refreshBal, cleanErr, setConfirmData, setConfirmAction, setShowConfirm, setShowWalletPrompt, getC });
  const txBadge=st=>({confirmed:'ap-tx-badge ap-tx-confirmed',pending:'ap-tx-badge ap-tx-pending',failed:'ap-tx-badge ap-tx-failed',submitted:'ap-tx-badge ap-tx-submitted'}[st]||'ap-tx-badge ap-tx-pending');

  const isDesktop=window.innerWidth>=769;
  const SIDEBAR_SECTIONS=[
    {title:'Transfers',items:[{id:'send',label:'Send',ICN:IC.SendFab,info:'Transfer USDC to any wallet instantly on Arc Testnet'},{id:'multi',label:'Multi Send',ICN:IC.Multi,info:'Send USDC to multiple recipients in one session'},{id:'invoice',label:'Invoice',ICN:IC.Invoice,info:'Create USDC payment requests stored on Supabase'},{id:'pay',label:'Pay Invoice',ICN:IC.Pay,info:'Look up and pay an invoice using its unique ID'}]},
    ...(isDesktop?[{title:'My Account',items:[{id:'history',label:'History',ICN:IC.History,info:'View all your transactions',dot:hasPendingTx},{id:'receive',label:'Receive',ICN:IC.Receive,info:'Generate QR code or payment link'},{id:'contacts',label:'Contacts',ICN:IC.Contacts,info:'Save wallet addresses for quick access'},{id:'rewards',label:'Rewards',ICN:IC.Rewards,info:'Earn cashback on every confirmed transaction'}]}]:[]),
    {title:'Analytics',items:[{id:'rates',label:'Exchange Rates',ICN:IC.Rates,info:'Live USDC to local currency conversion rates for 150+ countries'},{id:'fees',label:'Fee Compare',ICN:IC.Compare,info:'See how SparkPay compares to banks and other transfer services'}]},
    {title:'Tools',items:[{id:'schedule',label:'Scheduled',ICN:IC.Schedule,info:'Set up recurring payment reminders and pre-fill the Send form'},{id:'faucet',label:'Faucet',ICN:IC.Receive,info:'Claim 20 free testnet USDC every 2 hours via Circle Faucet'}]},
    {title:'More',items:[{id:'help',label:'Need Help',ICN:IC.Help,info:'Submit a support request with your UTR'},{id:'settings',label:'Settings',ICN:IC.Settings,info:'Customize your SparkPay experience'},{id:'about',label:'About SparkPay',ICN:IC.About,info:'Learn more about SparkPay and how it works'},{id:'faq',label:'FAQ',ICN:IC.About,info:'Frequently asked questions about SparkPay'}]},
  ];
  const BOTTOM_TABS=[{id:'history',label:'History',ICN:IC.History},{id:'receive',label:'Receive',ICN:IC.Receive},{id:'send',label:'Send',ICN:IC.SendFab,fab:true},{id:'contacts',label:'Contacts',ICN:IC.Contacts},{id:'rewards',label:'Rewards',ICN:IC.Rewards}];
  const PAGE_TITLES={send:'Send USDC',multi:'Multi Send',invoice:'Invoice',pay:'Pay Invoice',contacts:'Contacts',schedule:'Scheduled',history:'History',rates:'Exchange Rates',fees:'Fee Comparison',rewards:'Rewards',help:'Need Help',settings:'Settings',about:'About SparkPay',faq:'FAQ',receive:'Receive',faucet:'Faucet'};

const { handleSchedule, handleExecute, handleCancelSched } = useSchedule({ signer, address, walletName, newSched, setNewSched, setLoading, setStatus, setTxns, refreshBal });
const batchGroups={};
allTxns.forEach(t=>{if(!t.hash)return;if(!batchGroups[t.hash])batchGroups[t.hash]=[];batchGroups[t.hash].push(t);});
const dedupedTxns=Object.entries(batchGroups).map(([hash,txs])=>txs.length>1?{...txs[0],isBatch:true,batchTxns:txs,amount:txs.reduce((s,t)=>s+parseFloat(t.amount||0),0)}:txs[0]);
const PAGE_SIZE=10;
const filtered=dedupedTxns.filter(t=>{const ms=!txSearch||(t.recipient||'').toLowerCase().includes(txSearch.toLowerCase())||(t.hash||'').toLowerCase().includes(txSearch.toLowerCase());const mf=txFilter==='all'||(txFilter==='confirmed'&&(t.status==='confirmed'||t.status==='scheduled'))||(txFilter==='pending'&&(t.status==='pending'||t.status==='submitted'))||(txFilter==='failed'&&t.status==='failed');return ms&&mf;});
const totalPages=Math.ceil(filtered.length/PAGE_SIZE)||1;

  if(!isAdminRoute&&maintenanceLoaded&&maintenanceMode&&address&&address.toLowerCase()!==ADMIN_ADDRESS){
    return(<div style={{position:'fixed',inset:0,background:'#060609',display:'flex',flexDirection:'column',alignItems:'center',justifyContent:'center',padding:24,textAlign:'center'}}>
      <div style={{width:56,height:56,borderRadius:16,background:'rgba(108,138,255,.1)',display:'flex',alignItems:'center',justifyContent:'center',marginBottom:20}}>
        <svg width="28" height="28" viewBox="0 0 24 24" fill="none" stroke="#6C8AFF" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M14.7 6.3a1 1 0 0 0 0 1.4l1.6 1.6a1 1 0 0 0 1.4 0l3.77-3.77a6 6 0 0 1-7.94 7.94l-6.91 6.91a2.12 2.12 0 0 1-3-3l6.91-6.91a6 6 0 0 1 7.94-7.94l-3.76 3.76z"/></svg>
      </div>
      <div style={{fontSize:20,fontWeight:800,color:'var(--tx1)',marginBottom:8,fontFamily:'var(--fd)'}}>Under Maintenance</div>
      <div style={{fontSize:14,color:'var(--tx2)',maxWidth:320,lineHeight:1.6}}>SparkPay is currently undergoing maintenance. Please check back shortly.</div>
    </div>);
  }
  if(isAdminRoute){
    return(<div className={'ap-root'+(dm?'':' light')}><AdminPanel address={address} signer={signer} maintenanceMode={maintenanceMode} setMaintenanceMode={setMaintenanceMode} dm={dm} setDm={setDm}/>{!address&&<div style={{position:'fixed',bottom:24,left:0,right:0,display:'flex',justifyContent:'center'}}><div className="ap-connect-card" style={{maxWidth:360,width:'calc(100% - 48px)'}}><div style={{fontFamily:'var(--fd)',fontWeight:800,fontSize:16,color:'var(--tx1)',marginBottom:12}}>Connect Wallet</div><button className="ap-btn ap-btn-primary" style={{marginTop:0}} onClick={()=>setShowPicker(true)}>Connect Wallet</button>{showPicker&&<WalletPicker onPick={(type,p,name)=>{setShowPicker(false);if(name)setWalletName(name);connectBrowser(type,p);}} onClose={()=>setShowPicker(false)}/>}</div></div>}</div>);
  }
  return(
    <div className={'ap-root'+(dm?' dark':'')}>

      {splash&&<SplashScreen onDone={()=>setSplash(false)}/>}{!splash&&showOnboarding&&<OnboardingModal onDone={()=>{lsSave('arc_onboarded',true);setShowOnboarding(false);}}/>}
      {showWalletPrompt&&<div style={{position:'fixed',inset:0,zIndex:1000,background:'rgba(0,0,0,0.7)',display:'flex',alignItems:'flex-end',justifyContent:'center',padding:'0 16px 32px'}}><div style={{background:'var(--card)',borderRadius:24,padding:'28px 24px',width:'100%',maxWidth:480,textAlign:'center'}}><div style={{width:56,height:56,borderRadius:16,background:'var(--acd)',display:'flex',alignItems:'center',justifyContent:'center',margin:'0 auto 16px'}}><svg width='24' height='24' viewBox='0 0 24 24' fill='none' stroke='var(--ac)' strokeWidth='2' strokeLinecap='round' strokeLinejoin='round'><rect x='2' y='7' width='20' height='14' rx='2'/><path d='M16 7V5a2 2 0 0 0-2-2h-4a2 2 0 0 0-2 2v2'/><line x1='12' y1='12' x2='12' y2='16'/><line x1='10' y1='14' x2='14' y2='14'/></svg></div><div style={{fontFamily:'var(--fd)',fontWeight:800,fontSize:18,color:'var(--tx1)',marginBottom:8}}>Confirm in Your Wallet</div><div style={{fontSize:14,color:'var(--tx2)',lineHeight:1.6,marginBottom:20}}>Open your wallet extension (if it doesn't open automatically) and confirm the transaction to complete the batch send to all recipients.</div><div style={{fontSize:12,color:'var(--tx3)'}}>Waiting for your confirmation...</div><button onClick={()=>setShowWalletPrompt(false)} style={{marginTop:20,background:'none',border:'1px solid var(--b1)',borderRadius:10,padding:'8px 24px',color:'var(--tx2)',fontSize:13,cursor:'pointer'}}>Cancel</button></div></div>}
        {showFaucetFrame&&<div style={{position:'fixed',inset:0,zIndex:999,background:'#000',display:'flex',flexDirection:'column'}}><div style={{display:'flex',alignItems:'center',justifyContent:'space-between',padding:'12px 16px',background:'#111'}}><span style={{color:'#fff',fontWeight:700}}>Circle Faucet</span><button onClick={()=>setShowFaucetFrame(false)} style={{background:'none',border:'none',color:'#fff',fontSize:20,cursor:'pointer'}}>×</button></div><iframe src={'https://faucet.circle.com/?address='+address+'&blockchain=ARC&token=USDC'} style={{flex:1,border:'none',width:'100%'}} title="Circle Faucet"/></div>}
      {showResumeModal&&savedSession&&<ResumeModal session={savedSession} onResume={async()=>{setShowResumeModal(false);const wt=savedSession.walletType||'';if(wt&&wt!=='WalletConnect'){const matchedProvider=await findProviderByName(wt);if(matchedProvider){connectBrowser(wt,matchedProvider);}else{setStatus({type:'error',msg:'Could not find '+wt+' — please choose your wallet.'});setShowPicker(true);}}else{setShowPicker(true);}}} onNew={()=>setShowResumeModal(false)}/>}
      {showConfirm&&confirmData&&<ConfirmModal data={confirmData} walletName={walletName} onConfirm={()=>{if(confirmAction)confirmAction();}} onCancel={()=>{setShowConfirm(false);setConfirmData(null);setConfirmAction(null);}}/>}
      {showQR&&address&&<QRModal address={address} onClose={()=>setShowQR(false)}/>}
      {showCashbackToast&&cashbackToastData&&<CashbackToast amount={cashbackToastData.amount} rarity={cashbackToastData.rarity} onClose={()=>setShowCashbackToast(false)}/>}

      {!address&&(
        <div style={{minHeight:'100vh',background:'var(--bg)',overflowY:'auto',overflowX:'hidden',position:'relative'}}>
        <div style={{position:'relative',overflow:'hidden'}}>
          <div className="ap-landing-bg" aria-hidden="true"/>

          {/* Nav */}
          <div style={{maxWidth:1320,margin:'0 auto',padding:'20px 40px',display:'flex',alignItems:'center',justifyContent:'space-between',animation:'slideUp .5s ease both',position:'relative',zIndex:1}}>
            <div style={{display:'flex',alignItems:'center',gap:12}}>
              <SparkPayLogo size={42}/>
              <div>
                <span style={{fontFamily:'var(--fd)',fontWeight:800,fontSize:19,color:'var(--tx1)',letterSpacing:'-0.3px'}}>SparkPay</span>
                <div style={{display:'flex',alignItems:'center',gap:5,marginTop:3}}>
                  <span style={{width:6,height:6,borderRadius:'50%',background:'var(--cy)',display:'inline-block'}}/>
                  <span style={{fontSize:10,fontWeight:700,color:'var(--tx3)',letterSpacing:'.08em',textTransform:'uppercase'}}>Arc Testnet</span>
                </div>
              </div>
            </div>
          </div>

          {/* Hero + Connect */}
          <div style={{maxWidth:1320,margin:'0 auto',padding:'56px 40px 80px',display:'flex',alignItems:'center',justifyContent:'space-between',gap:64,flexWrap:'wrap',position:'relative',zIndex:1}}>
            <div style={{flex:'1 1 420px',minWidth:280}}>
              <div style={{display:'inline-flex',alignItems:'center',gap:8,background:'var(--acd)',border:'1px solid var(--acs)',borderRadius:999,padding:'6px 16px 6px 10px',marginBottom:24,animation:'slideUp .4s .1s ease both'}}>
                <svg width="14" height="14" viewBox="0 0 24 24" fill="var(--ac)" stroke="none"><polygon points="13 2 3 14 12 14 11 22 21 10 12 10 13 2"/></svg>
                <span style={{fontSize:12,fontWeight:700,color:'var(--ac)',letterSpacing:'.04em'}}>Cross-border payments, reimagined</span>
              </div>
              <div style={{fontFamily:'var(--fd)',fontSize:'clamp(38px,5.5vw,60px)',fontWeight:800,lineHeight:1.06,letterSpacing:'-2px',marginBottom:24,animation:'slideUp .5s .15s ease both'}}><span style={{color:'var(--tx1)'}}>Send USDC</span><br/><span style={{color:'var(--ac)'}}>GL<span className="ap-earth-globe" role="img" aria-label="O"></span>BALLY.</span></div>
              <div style={{fontSize:17,color:'var(--tx2)',lineHeight:1.75,marginBottom:44,maxWidth:460,animation:'slideUp .5s .2s ease both',fontFamily:'var(--fb)'}}>Send money across 150+ countries instantly with zero fees. No banks, no KYC. Powered by Arc and USDC.</div>
              <div style={{display:'flex',gap:12,flexWrap:'wrap',animation:'slideUp .5s .25s ease both'}}>
                {[
                  {v:'150+',l:'Countries',bg:'#0D6D64',fg:'#fff'},
                  {v:'~0',l:'Fees',bg:'#E8F5F3',fg:'#0D6D64'},
                  {v:'Instant',l:'Settlement',bg:'#E8F5F3',fg:'#0D6D64'},
                  {v:'1%',l:'Cashback',bg:'#0D6D64',fg:'#fff'}
                ].map(s=>(
                  <div key={s.l} style={{background:s.bg,color:s.fg,borderRadius:12,padding:'14px 22px',minWidth:90,textAlign:'center',border:'1px solid rgba(13,109,100,.12)'}}>
                    <div style={{fontFamily:'var(--fd)',fontSize:22,fontWeight:800,letterSpacing:'-0.5px',lineHeight:1.2}}>{s.v}</div>
                    <div style={{fontSize:11,fontWeight:600,marginTop:3,letterSpacing:'.02em',opacity:.85}}>{s.l}</div>
                  </div>
                ))}
              </div>
            </div>
            <div style={{flex:'0 0 380px',minWidth:280,animation:'slideUp .5s .2s ease both'}}>
              <div className="ap-connect-card">
                <div style={{width:56,height:56,borderRadius:16,background:'var(--ac)',display:'flex',alignItems:'center',justifyContent:'center',margin:'0 auto 20px'}}>
                  <svg width="26" height="26" viewBox="0 0 24 24" fill="none" stroke="#fff" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M21 12V7H5a2 2 0 0 1 0-4h14v4"/><path d="M3 5v14a2 2 0 0 0 2 2h16v-5"/><path d="M18 12a2 2 0 0 0 0 4h4v-4z"/></svg>
                </div>
                <div style={{fontFamily:'var(--fd)',fontWeight:800,fontSize:22,color:'var(--tx1)',marginBottom:6,letterSpacing:'-0.3px'}}>Get Started</div>
                <div style={{fontSize:13,color:'var(--tx2)',marginBottom:28,lineHeight:1.65,fontFamily:'var(--fb)'}}>Connect your wallet to start sending USDC across borders instantly.</div>
                <div className="ap-connect-btns">
                  {showPicker?<WalletPicker onPick={(type,p,name)=>{setShowPicker(false);if(name)setWalletName(name);connectBrowser(type,p);}} onClose={()=>setShowPicker(false)}/>:<><button className="ap-btn ap-btn-primary" style={{marginTop:0}} onClick={()=>setShowPicker(true)}>Connect Wallet</button><div className="ap-cdivider">or</div><button className="ap-btn ap-btn-outline-full" onClick={connectWC}><IC.WC/> Connect via WalletConnect</button><ConnectTroubleshoot/></>}
                </div>
              </div>
            </div>
          </div>
        </div>

          {/* Features */}
          <div style={{borderTop:'1px solid var(--b0)',background:'var(--surf)'}}>
            <div style={{maxWidth:1320,margin:'0 auto',padding:'72px 40px'}}>
              <div style={{textAlign:'center',marginBottom:52}}>
                <div style={{fontFamily:'var(--fd)',fontSize:'clamp(22px,3vw,30px)',fontWeight:800,color:'var(--tx1)',marginBottom:10,letterSpacing:'-0.5px'}}>Everything you need to send money globally</div>
                <div style={{fontSize:15,color:'var(--tx2)',fontFamily:'var(--fb)'}}>Five powerful tools. One simple interface.</div>
              </div>
              <div style={{display:'grid',gridTemplateColumns:'repeat(auto-fit,minmax(280px,1fr))',gap:20}}>
                {[
                  {color:'#0D6D64',bg:'#E8F5F3',icon:<svg width="22" height="22" viewBox="0 0 24 24" fill="#0D6D64" stroke="none"><polygon points="22 2 15 22 11 13 2 9 22 2"/></svg>,title:'Instant Send',desc:'Transfer USDC to any wallet across 150+ countries in seconds. Zero fees, no delays.'},
                  {color:'#2563EB',bg:'#EFF6FF',icon:<svg width="22" height="22" viewBox="0 0 24 24" fill="#2563EB" stroke="none"><rect x="3" y="5" width="18" height="2" rx="1"/><rect x="3" y="11" width="18" height="2" rx="1"/><rect x="3" y="17" width="18" height="2" rx="1"/><circle cx="4" cy="6" r="2"/><circle cx="4" cy="12" r="2"/><circle cx="4" cy="18" r="2"/></svg>,title:'Multi Send',desc:'Pay multiple recipients at once. Import via CSV, XLSX, or PDF and send in bulk.'},
                  {color:'#D97706',bg:'#FFFBEB',icon:<svg width="22" height="22" viewBox="0 0 24 24" fill="#D97706" stroke="none"><path d="M19 4h-1V3a1 1 0 0 0-2 0v1H8V3a1 1 0 0 0-2 0v1H5a3 3 0 0 0-3 3v12a3 3 0 0 0 3 3h14a3 3 0 0 0 3-3V7a3 3 0 0 0-3-3zm1 15a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1v-9h16v9zm0-11H4V7a1 1 0 0 1 1-1h14a1 1 0 0 1 1 1v1z"/></svg>,title:'Scheduled Payments',desc:'Lock USDC in smart contract escrow. It releases to the recipient at your chosen time.'},
                  {color:'#7C3AED',bg:'#F5F3FF',icon:<svg width="22" height="22" viewBox="0 0 24 24" fill="#7C3AED" stroke="none"><path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8l-6-6zm-1 2l5 5h-5V4zM8 13h8v2H8v-2zm0 4h8v2H8v-2z"/></svg>,title:'Invoice and Pay',desc:'Create USDC payment requests. Share the invoice ID and get paid from anywhere.'},
                  {color:'#DC2626',bg:'#FEF2F2',icon:<svg width="22" height="22" viewBox="0 0 24 24" fill="#DC2626" stroke="none"><path d="M12 2l3.09 6.26L22 9.27l-5 4.87 1.18 6.88L12 17.77l-6.18 3.25L7 14.14 2 9.27l6.91-1.01L12 2z"/></svg>,title:'1% Cashback',desc:'Earn USDC rewards on every confirmed transaction of 5 USDC or more.'},
                ].map(f=>(
                  <div key={f.title} style={{background:'var(--card)',borderRadius:16,padding:'28px 24px',border:'1px solid var(--b0)',transition:'border-color .2s, transform .2s',cursor:'default'}} onMouseEnter={e=>{e.currentTarget.style.borderColor=f.color;e.currentTarget.style.transform='translateY(-2px)';}} onMouseLeave={e=>{e.currentTarget.style.borderColor='var(--b0)';e.currentTarget.style.transform='translateY(0)';}}>
                    <div style={{width:46,height:46,borderRadius:14,background:f.bg,color:f.color,display:'flex',alignItems:'center',justifyContent:'center',marginBottom:18}}>{f.icon}</div>
                    <div style={{fontFamily:'var(--fd)',fontWeight:700,fontSize:16,color:'var(--tx1)',marginBottom:8,letterSpacing:'-0.2px'}}>{f.title}</div>
                    <div style={{fontSize:13,color:'var(--tx2)',lineHeight:1.7,fontFamily:'var(--fb)'}}>{f.desc}</div>
                  </div>
                ))}
              </div>
            </div>
          </div>

          {/* Footer */}
          <div style={{borderTop:'1px solid var(--b0)',padding:'28px 40px',textAlign:'center'}}>
            <div style={{fontSize:12,color:'var(--tx3)',fontFamily:'var(--fb)'}}>SparkPay on Arc Testnet, Chain 5042002 &nbsp;<a href="https://testnet.arcscan.app" target="_blank" rel="noreferrer" style={{color:'var(--ac)',textDecoration:'none',fontWeight:600}}>Block Explorer</a></div>
          </div>
        </div>
      )}
      {address&&(
        <div className="ap-layout">
          <aside className={'ap-sidebar'+(mobOpen?' mob-open':'')}>
            <div className="ap-logo-area"><img src="/sparkpay-logo.jpg" width="44" height="44" style={{borderRadius:12,objectFit:"contain",background:"none"}}/><div><div className="ap-logo-name">SparkPay</div><div className="ap-logo-tag">Remittance</div></div></div>
            <nav className="ap-nav">
              {SIDEBAR_SECTIONS.map(sec=>(<div key={sec.title}><div className="ap-nav-sec">{sec.title}</div>{sec.items.map(({id,label,ICN,info,dot})=>(<div key={id} className={'ap-nav-item'+(tab===id?' active':'')} onClick={()=>{setTab(id);setMobOpen(false);setStatus(null);}}><ICN/>{label}{dot&&<span style={{width:7,height:7,borderRadius:'50%',background:'var(--re)',display:'inline-block',marginLeft:2,flexShrink:0}}/>}<NavTooltip text={info}/></div>))}</div>))}
            </nav>
            <div className="ap-sidebar-foot">
              <div className="ap-net-badge"><span className="ap-net-dot"/>Arc Testnet<span style={{color:'var(--tx3)',marginLeft:4,fontWeight:500}}>#5042002</span></div>
              <div className="ap-wallet-pill"><div className="ap-wallet-icon"><IC.Wallet/></div><div style={{flex:1,minWidth:0}}><div style={{fontSize:10,color:'var(--tx3)',fontWeight:600,letterSpacing:'.06em',textTransform:'uppercase'}}>{walletName||'Wallet'}</div><div style={{fontSize:12,fontWeight:600,fontFamily:'var(--fd)',color:'var(--tx1)'}}>{short(address)}</div></div><div style={{fontSize:13,fontWeight:700,color:'var(--ac2)',fontFamily:'var(--fd)'}}>${balance}</div></div>
            </div>
          </aside>
          {mobOpen&&<div onClick={()=>setMobOpen(false)} style={{position:'fixed',inset:0,zIndex:99,background:'transparent'}}/>}
          <div className="ap-topbar">
            <div style={{display:'flex',alignItems:'center',gap:12}}><button className="ap-btn-icon mob-show" onClick={()=>setMobOpen(true)} style={{border:'none',background:'var(--elev)'}}><IC.Menu/></button><span style={{fontFamily:'var(--fd)',fontWeight:700,fontSize:16,letterSpacing:'-.2px',color:'var(--tx1)'}}>{PAGE_TITLES[tab]||'SparkPay'}</span></div>
            <div style={{display:'flex',alignItems:'center',gap:8}}><div style={{fontFamily:'var(--fd)',fontWeight:700,fontSize:13,color:'var(--ac2)',background:'var(--acd)',padding:'7px 14px',borderRadius:10,border:'1px solid var(--acs)'}}>${balance}</div><div className="ap-badge ap-badge-blue mob-hide" style={{padding:'7px 14px',fontSize:11,fontFamily:'monospace',borderRadius:10}}>{short(address)}</div><button onClick={refreshBal} title="Refresh Balance" style={{display:"flex",alignItems:"center",justifyContent:"center",width:36,height:36,borderRadius:10,border:"1px solid var(--b1)",background:"var(--card)",cursor:"pointer",fontSize:16,color:"var(--tx2)",flexShrink:0}}>
              <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round"><path d="M23 4v6h-6"/><path d="M1 20v-6h6"/><path d="M3.51 9a9 9 0 0 1 14.85-3.36L23 10M1 14l4.64 4.36A9 9 0 0 0 20.49 15"/></svg>
            </button><button className="ap-btn ap-btn-danger" onClick={doDisconnect}>Disconnect</button></div>
          </div>
          <div className="ap-page"><div className="ap-page-enter">{status&&<div className={statusCls(status)} style={{marginBottom:20}}>{status.msg}</div>}{(()=>{switch(tab){case 'send':return <SendPage contacts={contacts} sendAmt={sendAmt} setSendAmt={setSendAmt} sendTo={sendTo} setSendTo={setSendTo} sendCtry={sendCtry} setSendCtry={setSendCtry} convertedVal={convertedVal} sendRate={sendRate} sendCurrency={sendCurrency} showScanner={showScanner} setShowScanner={setShowScanner} handleSendReview={handleSendReview} loading={loading}/>;case 'multi':return <MultiSend multi={multi} setMulti={setMulti} loading={loading} handleMultiReview={handleMultiReview} contacts={contacts} rates={rates}/>;case 'invoice':return <InvoicePage invPayer={invPayer} setInvPayer={setInvPayer} invAmt={invAmt} setInvAmt={setInvAmt} invDesc={invDesc} setInvDesc={setInvDesc} invCtry={invCtry} setInvCtry={setInvCtry} invId={invId} handleCreateInv={handleCreateInv} loading={loading} setPayId={setPayId} setTab={setTab} contacts={contacts} rates={rates} address={address}/>;case 'pay':return <PayPage payId={payId} setPayId={setPayId} payDet={payDet} setPayDet={setPayDet} handlePayInvReview={handlePayInvReview} loading={loading} setConfirmData={setConfirmData} setConfirmAction={setConfirmAction} setShowConfirm={setShowConfirm} address={address} rates={rates}/>;case 'contacts':return <ContactsPage contacts={contacts} setContacts={setContacts} txns={allTxns} setTab={setTab} setSendTo={setSendTo} setSendCtry={setSendCtry} setStatus={setStatus} cName={cName} setCName={setCName} cAddr={cAddr} setCAddr={setCAddr} cCtry={cCtry} setCCtry={setCCtry} cSearch={cSearch} setCSearch={setCSearch} editId={editId} setEditId={setEditId} showAdd={showAdd} setShowAdd={setShowAdd} manageContacts={manageContacts} setManageContacts={setManageContacts} selectedContacts={selectedContacts} setSelectedContacts={setSelectedContacts}/>;case 'schedule':return <SchedulePage newSched={newSched} setNewSched={setNewSched} handleSchedule={handleSchedule} handleExecute={handleExecute} handleCancelSched={handleCancelSched} loading={loading} address={address} provider={provider} signer={signer} rates={rates} balance={balance} contacts={contacts}/>;case 'history':return <HistoryPage allTxns={allTxns} txns={txns} chartData={chartData} totalSent={totalSent} dedupedTxns={dedupedTxns} filtered={filtered} totalPages={totalPages} txSearch={txSearch} setTxSearch={setTxSearch} txFilter={txFilter} setTxFilter={setTxFilter} txPage={txPage} setTxPage={setTxPage} manageTxns={manageTxns} setManageTxns={setManageTxns} selectedTxns={selectedTxns} setSelectedTxns={setSelectedTxns} expandedTx={expandedTx} setExpandedTx={setExpandedTx} exportCSV={exportCSV} refreshPendingTxns={refreshPendingTxns} loadContractHistory={loadContractHistory} address={address} deletedHashes={deletedHashes} setDeletedHashes={setDeletedHashes} setTxns={setTxns}/>;case 'rates':return <RatesPage rates={rates} rateSearch={rateSearch} setRateSearch={setRateSearch}/>;case 'fees':return <FeesPage/>;case 'rewards':return <RewardsPage cashbackPending={cashbackPending} claimAmt={claimAmt} setClaimAmt={setClaimAmt} claimCashback={claimCashback} claimLoading={claimLoading} claimSubmitted={claimSubmitted} myClaimsHistory={myClaimsHistory} claimsLoading={claimsLoading} fetchMyClaims={fetchMyClaims} cashbackHistory={cashbackHistory}/>;case 'receive':return <ReceivePage address={address} setShowQR={setShowQR}/>;case 'settings':return <SettingsPage dm={dm} setDm={setDm} defCtry={defCtry} setDefCtry={setDefCtry} setSendCtry={setSendCtry} address={address} pendingClaimsCount={pendingClaimsCount} setPendingClaimsCount={setPendingClaimsCount} setContacts={setContacts} setScheds={setScheds} setTxns={setTxns} setCashbackPending={setCashbackPending} setCashbackHistory={setCashbackHistory} setStatus={setStatus}/>;case 'about':return <AboutPage/>;case 'help':return <NeedHelpPage address={address}/>;case 'faq':return <FaqPage/>;case 'faucet':return <Faucet address={address} balance={balance} setBalance={setBalance} faucetLoading={faucetLoading} setFaucetLoading={setFaucetLoading} faucetMsg={faucetMsg} setFaucetMsg={setFaucetMsg} lastClaim={lastClaim} setLastClaim={setLastClaim}/>;default:return <SendPage contacts={contacts} sendAmt={sendAmt} setSendAmt={setSendAmt} sendTo={sendTo} setSendTo={setSendTo} sendCtry={sendCtry} setSendCtry={setSendCtry} convertedVal={convertedVal} sendRate={sendRate} sendCurrency={sendCurrency} showScanner={showScanner} setShowScanner={setShowScanner} handleSendReview={handleSendReview} loading={loading}/>;}})()} <div style={{textAlign:'center',marginTop:28,fontSize:11,color:'var(--tx3)'}}>SparkPay on Arc Testnet, Chain {ARC_CHAIN_ID} &nbsp;<a href="https://testnet.arcscan.app" target="_blank" rel="noreferrer" style={{color:'var(--ac)',textDecoration:'none'}}>Block Explorer</a></div></div></div>
          <nav className="ap-botnav">
            {BOTTOM_TABS.map(({id,label,ICN,fab})=>fab?(<div key={id} className={'ap-bot-fab-wrap'+(tab===id?' active':'')} onClick={()=>setTab(id)}><div className="ap-fab"><ICN/></div><span>{label}</span></div>):(<div key={id} className={'ap-bot-item'+(tab===id?' active':'')} onClick={()=>setTab(id)}><div style={{position:'relative',display:'inline-flex'}}><ICN/>{id==='rewards'&&cashbackPending>seenCashback&&<span className="ap-ndot"/>}</div>{label}</div>))}
          </nav>
        </div>
      )}
    </div>
  );
}

const ConnectTroubleshoot=()=>{const[open,setOpen]=React.useState(false);const[item,setItem]=React.useState(null);const issues=[['My wallet is not showing up in the list.','Make sure your wallet app is installed on this device and you are using a browser that supports wallet connections. On mobile, try opening SparkPay directly inside your wallet app browser.'],['I approved the connection but nothing happened.','Close the wallet popup and try connecting again. Sometimes the connection request times out. If it keeps happening, refresh the page and try once more.'],['It says wrong network or chain.','SparkPay runs on Arc Testnet. Open your wallet, go to network settings, and switch to Arc Testnet. If Arc Testnet is not listed, SparkPay will add it automatically when you connect.'],['WalletConnect QR code is not appearing.','Make sure you are not blocking popups in your browser. Try switching to a different browser or use the direct Connect Wallet button instead.'],['I clicked WalletConnect but nothing happened.','WalletConnect takes a few seconds to load all supported wallets. Wait 6 to 7 seconds and the popup will appear on its own. Do not tap the button again.'],['My wallet connects instantly without asking me to approve.','This happens when your wallet already remembers SparkPay from a previous visit. It is expected behavior, not an error. If you want to see the approval prompt again, open your wallet app, find its Connected Sites (or Approvals) list, and remove SparkPay from there, then connect again.'],['Nothing is working.','Reach out on Telegram and describe what is happening. We will help you get connected.']];return(<div style={{marginTop:16}}><button onClick={()=>setOpen(o=>!o)} style={{background:'none',border:'none',color:'var(--tx2)',fontSize:13.5,fontWeight:600,cursor:'pointer',padding:'4px 0',display:'flex',alignItems:'center',gap:6,width:'100%',justifyContent:'center'}}><span>{open?'Hide':'Having trouble connecting?'}</span><span style={{fontSize:14}}>{open?'−':'+'}</span></button>{open&&<div style={{marginTop:12,borderRadius:12,border:'1px solid var(--b1)',overflow:'hidden'}}>{issues.map(([q,a],i)=>(<div key={i} style={{borderBottom:i<issues.length-1?'1px solid var(--b0)':'none'}}><div onClick={()=>setItem(item===i?null:i)} style={{display:'flex',justifyContent:'space-between',alignItems:'center',padding:'12px 14px',cursor:'pointer'}}><div style={{fontSize:12,fontWeight:600,color:'var(--tx1)',paddingRight:8,textAlign:'left'}}>{q}</div><div style={{fontSize:16,color:'var(--tx3)',flexShrink:0}}>{item===i?'−':'+'}</div></div>{item===i&&<div style={{fontSize:12,color:'var(--tx2)',lineHeight:1.8,padding:'0 14px 12px'}}>{a}{i===issues.length-1&&<a href='https://t.me/Sam50506' target='_blank' rel='noreferrer' style={{display:'block',marginTop:10,color:'var(--ac)',fontWeight:700,textDecoration:'none'}}>Open Telegram</a>}</div>}</div>))}</div>}</div>);};

function App(){return <AppInner/>;}
export default App;