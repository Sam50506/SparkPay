import React, { useState, useEffect, useRef } from 'react';
import { IC } from '../icons';
import { ls, sbSelect, sbUpdate, getCurrencyForCountry, short } from '../config';
import CountrySelect from './CountrySelect';

export default function InvoicePage({
  invPayer, setInvPayer, invAmt, setInvAmt,
  invDesc, setInvDesc, invCtry, setInvCtry,
  invId, handleCreateInv, loading, setPayId, setTab, contacts, rates, address
}) {
  const [showContactsPicker, setShowContactsPicker] = useState(false);
  const [copiedId, setCopiedId] = useState(false);
  const [contactSearch, setContactSearch] = useState('');
  const [inputMode, setInputMode] = useState('usdc');
  const [localAmt, setLocalAmt] = useState('');
  const contactsPickerRef = useRef(null);

  const invCurrency = getCurrencyForCountry(invCtry);
  const invRate = invCurrency && rates ? rates[invCurrency] : null;

  const handleLocalAmtChange = (val) => {
    setLocalAmt(val);
    if (!val || !invRate) { setInvAmt(''); return; }
    const parsed = parseFloat(val);
    if (isNaN(parsed) || parsed <= 0) { setInvAmt(''); return; }
    const usdc = parsed / invRate;
    setInvAmt(usdc < 0.01 ? usdc.toFixed(6) : usdc.toFixed(2));
  };

  const handleUsdcAmtChange = (val) => {
    setInvAmt(val);
    if (!val || !invRate) { setLocalAmt(''); return; }
    const parsed = parseFloat(val);
    if (isNaN(parsed) || parsed <= 0) { setLocalAmt(''); return; }
    setLocalAmt((parsed * invRate).toFixed(2));
  };

  useEffect(() => {
    if (!showContactsPicker) return;
    const handleClickOutside = (e) => {
      if (contactsPickerRef.current && !contactsPickerRef.current.contains(e.target)) {
        setShowContactsPicker(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, [showContactsPicker]);
  return (
    <div>
      <div className="ap-card">
        <div className="ap-card-title">Create Invoice</div>
        <div className="ap-card-sub">Request USDC payment. Stored on Supabase and payable from any device.</div>
        <div className="ap-label">Client Wallet Address</div>
        <div ref={contactsPickerRef} style={{display:'flex',gap:8,marginBottom:16,position:'relative'}}>
          <input className="ap-input" placeholder="0x..." value={invPayer} onChange={e=>setInvPayer(e.target.value)} style={{marginBottom:0,flex:1}}/>
          <button type="button" onMouseDown={()=>setShowContactsPicker(v=>!v)} className="ap-btn-icon" style={{flexShrink:0,color:"var(--ac)"}} title="Pick from contacts"><svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/><path d="M23 21v-2a4 4 0 0 0-3-3.87"/><path d="M16 3.13a4 4 0 0 1 0 7.75"/></svg></button>
          {showContactsPicker&&<div style={{position:'absolute',top:'110%',right:0,zIndex:20,background:'var(--card)',border:'1px solid var(--b1)',borderRadius:12,width:'min(320px,90vw)',boxShadow:'0 8px 24px rgba(0,0,0,.2)'}}>
            <div style={{padding:'8px 10px',borderBottom:'1px solid var(--b0)'}}>
              <input autoFocus placeholder="Search contacts..." onMouseDown={e=>e.stopPropagation()} onChange={e=>setContactSearch(e.target.value)} value={contactSearch} style={{width:'100%',padding:'6px 10px',borderRadius:8,border:'1px solid var(--b1)',background:'var(--elev)',color:'var(--tx1)',fontSize:12,outline:'none',boxSizing:'border-box'}}/>
            </div>
            <div style={{maxHeight:240,overflowY:'auto'}}>
              {(contacts||[]).filter(c=>!contactSearch||c.name?.toLowerCase().includes(contactSearch.toLowerCase())||c.address?.toLowerCase().includes(contactSearch.toLowerCase())).length===0
                ?<div style={{padding:'12px',fontSize:12,color:'var(--tx3)',textAlign:'center'}}>No contacts found</div>
                :(contacts||[]).filter(c=>!contactSearch||c.name?.toLowerCase().includes(contactSearch.toLowerCase())||c.address?.toLowerCase().includes(contactSearch.toLowerCase())).map(c=>(
                  <div key={c.id} onMouseDown={()=>{setInvPayer(c.address);setShowContactsPicker(false);setContactSearch('');}} style={{padding:'9px 12px',cursor:'pointer',borderBottom:'1px solid var(--b0)',display:'flex',alignItems:'center',gap:8}}>
                    <div style={{width:32,height:32,borderRadius:'50%',background:'var(--acd)',display:'flex',alignItems:'center',justifyContent:'center',flexShrink:0,fontWeight:700,fontSize:13,color:'var(--ac)'}}>{c.name?.[0]?.toUpperCase()||'?'}</div>
                    <div style={{minWidth:0}}><div style={{fontWeight:600,fontSize:13,color:'var(--tx1)'}}>{c.name}</div><div style={{fontSize:11,color:'var(--tx3)',fontFamily:'monospace'}}>{c.address.slice(0,6)}...{c.address.slice(-4)}</div></div>
                  </div>
                ))}
            </div>
          </div>}
        </div>
        <div style={{display:'flex',justifyContent:'space-between',alignItems:'center'}}>
          <div className="ap-label">Amount ({inputMode==='usdc'?'USDC':invCurrency||'USDC'})</div>
          {invCtry && invCurrency && invRate && (
            <button type="button" onClick={()=>setInputMode(m=>m==='usdc'?'local':'usdc')} style={{background:'var(--acd)',border:'none',borderRadius:8,padding:'3px 8px',fontSize:10,fontWeight:600,color:'var(--ac)',cursor:'pointer',display:'flex',alignItems:'center',gap:3,marginBottom:4}}>
              <svg width="10" height="10" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round"><polyline points="17 1 21 5 17 9"/><path d="M3 11V9a4 4 0 0 1 4-4h14"/><polyline points="7 23 3 19 7 15"/><path d="M21 13v2a4 4 0 0 1-4 4H3"/></svg>
              {inputMode==='usdc'?invCurrency:'USDC'}
            </button>
          )}
        </div>
        {inputMode==='usdc' ? (
          <>
            <input className="ap-input" type="number" placeholder="500" value={invAmt} onChange={e=>handleUsdcAmtChange(e.target.value)} style={{marginBottom:0}}/>
            {invRate && invAmt && parseFloat(invAmt)>0 && <div style={{fontSize:11,color:'var(--tx3)',marginTop:3,marginBottom:10}}>= {(parseFloat(invAmt)*invRate).toLocaleString('en',{maximumFractionDigits:2})} {invCurrency}</div>}
            {(!invRate || !invAmt || !(parseFloat(invAmt)>0)) && <div style={{marginBottom:14}}/>}
          </>
        ) : (
          <>
            <input className="ap-input" type="number" placeholder="0.00" value={localAmt} onChange={e=>handleLocalAmtChange(e.target.value)} style={{marginBottom:0}}/>
            {invAmt && parseFloat(invAmt)>0 && <div style={{fontSize:11,color:'var(--tx3)',marginTop:3,marginBottom:10}}>= {invAmt} USDC</div>}
            {(!invAmt || !(parseFloat(invAmt)>0)) && <div style={{marginBottom:14}}/>}
          </>
        )}
        <div className="ap-label">Description</div>
        <input className="ap-input" placeholder="Logo design - May 2026" value={invDesc} onChange={e=>setInvDesc(e.target.value)} style={{marginBottom:14}}/>
        <div className="ap-label">Your Country (Optional)</div>
        <CountrySelect value={invCtry} onChange={v=>{setInvCtry(v);setInputMode('usdc');setLocalAmt('');}}/>
        <button className="ap-btn ap-btn-primary" onClick={handleCreateInv} disabled={loading}>{loading?'Creating...':'Create Invoice'}</button>
        {invId&&(
          <div style={{marginTop:20}}>
            <div style={{fontSize:13,fontWeight:700,color:'var(--cy)',marginBottom:10,display:'flex',alignItems:'center',gap:6}}><IC.Check/> Invoice created successfully</div>
            <div className="ap-code">{invId}</div>
            <div style={{display:'flex',gap:8,marginTop:10,flexWrap:'wrap'}}>
              <button className="ap-btn ap-btn-sec" onClick={()=>{navigator.clipboard?.writeText(invId);setCopiedId(true);setTimeout(()=>setCopiedId(false),2000);}}><IC.Copy/> {copiedId?'Copied!':'Copy ID'}</button>
              <button className="ap-btn ap-btn-sec" onClick={()=>{setPayId(invId);setTab('pay');}}>Pay this Invoice</button>
            </div>
          </div>
        )}
      </div>
      <RecentInvoices address={address} setPayId={setPayId} setTab={setTab} invId={invId}/>
    </div>
  );
}

const RI_PER_PAGE = 5;

function RecentInvoices({ address, setPayId, setTab, invId }) {
  const [invoices, setInvoices] = useState([]);
  const [invLoading, setInvLoading] = useState(false);
  const [cancelling, setCancelling] = useState({});
  const [cancelConfirm, setCancelConfirm] = useState(null);
  const [page, setPage] = useState(1);
  const [search, setSearch] = useState('');

  useEffect(() => {
    if (!address) return;
    setInvLoading(true);
    sbSelect('invoices', 'creator=eq.' + address + '&order=created_at.desc&limit=200')
      .then(rows => setInvoices(rows || []))
      .catch(() => setInvoices([]))
      .finally(() => setInvLoading(false));
  }, [address, invId]);

  const getStatus = (inv) => {
    if (inv.cancelled) return 'Cancelled';
    if (inv.paid) return 'Paid';
    return 'Pending';
  };

  const statusStyle = (s) => {
    if (s === 'Paid') return { background: 'rgba(23,229,176,.1)', color: 'var(--cy)' };
    if (s === 'Cancelled') return { background: 'rgba(231,76,60,.1)', color: '#e74c3c' };
    return { background: 'rgba(59,130,196,.1)', color: 'var(--ac)' };
  };

  const confirmCancel = (id) => { setCancelConfirm(id); };

  const doCancel = async (id) => {
    setCancelConfirm(null);
    setCancelling(p => ({ ...p, [id]: true }));
    try {
      await sbUpdate('invoices', 'id=eq.' + id, { cancelled: true });
      setInvoices(prev => prev.map(inv => inv.id === id ? { ...inv, cancelled: true } : inv));
    } catch (err) {
      console.error('Cancel failed:', err);
    } finally {
      setCancelling(p => { const n = { ...p }; delete n[id]; return n; });
    }
  };

  const filtered = invoices.filter(inv => {
    if (!search) return true;
    const q = search.toLowerCase();
    return inv.payer?.toLowerCase().includes(q) || inv.id?.toLowerCase().includes(q) || inv.utr?.toLowerCase().includes(q) || inv.description?.toLowerCase().includes(q);
  });

  const totalPages = Math.max(1, Math.ceil(filtered.length / RI_PER_PAGE));
  const paged = filtered.slice((page - 1) * RI_PER_PAGE, page * RI_PER_PAGE);

  useEffect(() => { setPage(1); }, [search]);

  if (!address || (invoices.length === 0 && !invLoading)) return null;

  return (
    <div className="ap-card" style={{ marginTop: 16 }}>
      <div className="ap-card-title">Recent Invoices</div>
      <div style={{marginTop:8,marginBottom:6}}>
        <input className="ap-input" placeholder="Search by address, ID, or UTR..." value={search} onChange={e=>setSearch(e.target.value)} style={{marginBottom:0,fontSize:12}}/>
      </div>
      <div className="ap-div" />
      {invLoading && <div style={{ textAlign: 'center', color: 'var(--tx3)', padding: '16px 0', fontSize: 13 }}>Loading...</div>}
      {!invLoading && paged.length === 0 && <div style={{ textAlign: 'center', color: 'var(--tx3)', padding: '16px 0', fontSize: 13 }}>No invoices found</div>}
      {!invLoading && paged.map(inv => {
        const st = getStatus(inv);
        return (
        <div key={inv.id} style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', padding: '11px 0', borderBottom: '1px solid var(--b0)', opacity: st === 'Cancelled' ? 0.6 : 1 }}>
          <div style={{ minWidth: 0, flex: 1 }}>
            <div style={{ fontSize: 13, fontWeight: 600, color: 'var(--tx1)' }}>{inv.amount} USDC{inv.description ? ' - ' + inv.description.slice(0, 30) : ''}</div>
            <div style={{ fontSize: 11, fontFamily: 'monospace', color: 'var(--tx2)', marginTop: 2 }}>{inv.id?.slice(0, 18)}...</div>
            {inv.utr && <div style={{ fontSize: 10, color: 'var(--ac)', marginTop: 2, fontWeight: 600 }}>UTR: {inv.utr}</div>}
            <div style={{ fontSize: 11, color: 'var(--tx3)', marginTop: 2 }}>To: {short(inv.payer)}</div>
          </div>
          <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexShrink: 0 }}>
            <div style={{ fontSize: 11, padding: '2px 8px', borderRadius: 999, ...statusStyle(st), fontWeight: 600 }}>
              {st}
            </div>
            {st === 'Pending' && (
              <>
                <button className="ap-btn ap-btn-sec" style={{ fontSize: 12, padding: '5px 10px' }} onClick={() => { setPayId(inv.id); setTab('pay'); }}>Pay</button>
                <button
                  onClick={() => confirmCancel(inv.id)}
                  disabled={!!cancelling[inv.id]}
                  style={{ background: 'none', border: '1px solid rgba(231,76,60,.3)', borderRadius: 8, padding: '5px 7px', cursor: 'pointer', color: '#e74c3c', display: 'flex', alignItems: 'center', opacity: cancelling[inv.id] ? 0.4 : 1 }}
                  title="Cancel invoice"
                >
                  <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round"><line x1="18" y1="6" x2="6" y2="18"/><line x1="6" y1="6" x2="18" y2="18"/></svg>
                </button>
              </>
            )}
          </div>
        </div>
      );})}

      {/* Pagination */}
      {totalPages>1&&(
        <div style={{display:'flex',justifyContent:'center',alignItems:'center',gap:8,padding:'14px 0 4px'}}>
          <button onClick={()=>setPage(p=>Math.max(1,p-1))} disabled={page===1} style={{background:'none',border:'1px solid var(--b0)',borderRadius:8,padding:'6px 10px',cursor:page===1?'default':'pointer',color:page===1?'var(--tx3)':'var(--tx1)',fontSize:12,fontWeight:600,opacity:page===1?0.4:1}}>Prev</button>
          <span style={{fontSize:12,color:'var(--tx2)',fontWeight:600}}>{page} / {totalPages}</span>
          <button onClick={()=>setPage(p=>Math.min(totalPages,p+1))} disabled={page===totalPages} style={{background:'none',border:'1px solid var(--b0)',borderRadius:8,padding:'6px 10px',cursor:page===totalPages?'default':'pointer',color:page===totalPages?'var(--tx3)':'var(--tx1)',fontSize:12,fontWeight:600,opacity:page===totalPages?0.4:1}}>Next</button>
        </div>
      )}

      {/* Cancel Confirmation Popup */}
      {cancelConfirm&&(
        <>
          <div style={{position:'fixed',top:0,left:0,right:0,bottom:0,background:'rgba(0,0,0,.5)',zIndex:200}} onClick={()=>setCancelConfirm(null)}/>
          <div style={{position:'fixed',top:'50%',left:'50%',transform:'translate(-50%,-50%)',background:'var(--card)',border:'1px solid var(--b1)',borderRadius:16,padding:'24px 20px',zIndex:201,width:'min(340px,90vw)',boxShadow:'0 8px 32px rgba(0,0,0,.25)'}}>
            <div style={{fontSize:15,fontWeight:700,color:'var(--tx1)',marginBottom:8}}>Cancel Invoice?</div>
            <div style={{fontSize:13,color:'var(--tx2)',marginBottom:20,lineHeight:1.6}}>This invoice will be marked as cancelled. It will remain visible in your history but cannot be paid.</div>
            <div style={{display:'flex',gap:10}}>
              <button onClick={()=>setCancelConfirm(null)} style={{flex:1,padding:'11px 0',borderRadius:10,border:'1px solid var(--b1)',background:'none',color:'var(--tx1)',fontSize:13,fontWeight:600,cursor:'pointer'}}>Keep</button>
              <button onClick={()=>doCancel(cancelConfirm)} style={{flex:1,padding:'11px 0',borderRadius:10,border:'none',background:'#e74c3c',color:'#fff',fontSize:13,fontWeight:600,cursor:'pointer'}}>Cancel Invoice</button>
            </div>
          </div>
        </>
      )}
    </div>
  );
}
