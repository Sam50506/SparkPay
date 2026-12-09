import React, { useState, useEffect } from 'react';
import { ALL_CC, sbSelect, sbUpdate, short, getCurrencyForCountry } from '../config';

const PER_PAGE = 5;

export default function PayPage({
  payId, setPayId, payDet, setPayDet,
  handlePayInvReview, loading,
  setConfirmData, setConfirmAction, setShowConfirm, address, rates
}) {
  const [invoices, setInvoices] = useState([]);
  const [invLoading, setInvLoading] = useState(false);
  const [menuOpen, setMenuOpen] = useState(false);
  const [cancelling, setCancelling] = useState({});
  const [cancelConfirm, setCancelConfirm] = useState(null);
  const [page, setPage] = useState(1);
  const [filter, setFilter] = useState('all');
  const [search, setSearch] = useState('');

  const loadInvoices = () => {
    if (!address) return;
    setInvLoading(true);
    Promise.all([
      sbSelect('invoices', 'creator=eq.'+address+'&order=created_at.desc&limit=200').catch(()=>[]),
      sbSelect('invoices', 'paid_by=eq.'+address+'&order=created_at.desc&limit=200').catch(()=>[])
    ]).then(([created, paid]) => {
      const merged = [...(created||[]), ...(paid||[])];
      const unique = merged.filter((v,i,a)=>a.findIndex(x=>x.id===v.id)===i);
      unique.sort((a,b)=>new Date(b.created_at)-new Date(a.created_at));
      setInvoices(unique);
    }).finally(()=>setInvLoading(false));
  };

  useEffect(() => { loadInvoices(); }, [address]);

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

  const confirmCancel = (id, e) => {
    if (e) e.stopPropagation();
    setCancelConfirm(id);
  };

  const doCancel = async (id) => {
    setCancelConfirm(null);
    setCancelling(p => ({ ...p, [id]: true }));
    try {
      await sbUpdate('invoices', 'id=eq.' + id, { cancelled: true });
      setInvoices(prev => prev.map(inv => inv.id === id ? { ...inv, cancelled: true } : inv));
      if (payId === id) { setPayId(''); setPayDet(null); }
    } catch (err) {
      console.error('Cancel failed:', err);
    } finally {
      setCancelling(p => { const n = { ...p }; delete n[id]; return n; });
    }
  };

  const confirmCancelAll = () => {
    setMenuOpen(false);
    setCancelConfirm('__all__');
  };

  const doCancelAll = async () => {
    setCancelConfirm(null);
    const pending = invoices.filter(inv => !inv.paid && !inv.cancelled && inv.creator.toLowerCase() === address.toLowerCase());
    if (pending.length === 0) return;
    setCancelling(Object.fromEntries(pending.map(inv => [inv.id, true])));
    try {
      await sbUpdate('invoices', 'creator=eq.' + address + '&paid=eq.false&cancelled=is.null', { cancelled: true });
      // also update ones where cancelled=false
      await sbUpdate('invoices', 'creator=eq.' + address + '&paid=eq.false&cancelled=eq.false', { cancelled: true }).catch(()=>{});
      setInvoices(prev => prev.map(inv =>
        (!inv.paid && !inv.cancelled && inv.creator.toLowerCase() === address.toLowerCase())
          ? { ...inv, cancelled: true } : inv
      ));
      setPayId(''); setPayDet(null);
    } catch (err) {
      console.error('Cancel all failed:', err);
    } finally {
      setCancelling({});
    }
  };

  // Filtering
  const filtered = invoices.filter(inv => {
    if (filter === 'cancelled' && !inv.cancelled) return false;
    if (filter === 'paid' && !inv.paid) return false;
    if (filter === 'pending' && (inv.paid || inv.cancelled)) return false;
    if (search) {
      const q = search.toLowerCase();
      const matchAddr = inv.payer?.toLowerCase().includes(q) || inv.creator?.toLowerCase().includes(q);
      const matchId = inv.id?.toLowerCase().includes(q);
      const matchUtr = inv.utr?.toLowerCase().includes(q);
      const matchDesc = inv.description?.toLowerCase().includes(q);
      if (!matchAddr && !matchId && !matchUtr && !matchDesc) return false;
    }
    return true;
  });

  const totalPages = Math.max(1, Math.ceil(filtered.length / PER_PAGE));
  const paged = filtered.slice((page - 1) * PER_PAGE, page * PER_PAGE);

  useEffect(() => { setPage(1); }, [filter, search]);

  const pendingCount = invoices.filter(inv => !inv.paid && !inv.cancelled && inv.creator.toLowerCase() === address?.toLowerCase()).length;

  return (
    <>
    <div className="ap-card">
      <div className="ap-card-title">Pay Invoice</div>
      <div className="ap-card-sub">Enter an invoice ID to look it up and pay instantly.</div>
      <div className="ap-label">Invoice ID</div>
      <input className="ap-input" placeholder="0x..." value={payId} onChange={e=>{setPayId(e.target.value);setPayDet(null);}} style={{marginBottom:payDet?12:14}}/>
      {payDet&&(
        <div style={{background:'var(--acd)',border:'1px solid var(--acs)',borderRadius:12,padding:'14px 16px',marginBottom:14}}>
          <div style={{fontSize:11,fontWeight:700,color:'var(--ac2)',letterSpacing:'.08em',textTransform:'uppercase',marginBottom:10}}>Invoice Details</div>
          <div style={{display:'grid',gridTemplateColumns:'1fr 1fr',gap:6,fontSize:14,color:'var(--tx1)'}}>
            <div><span style={{color:'var(--tx2)'}}>Amount:</span> <strong style={{color:'var(--tx1)'}}>{payDet.amount} USDC</strong>{(()=>{const cur=getCurrencyForCountry(payDet.country);const rate=cur&&rates?rates[cur]:null;return rate&&payDet.amount?<span style={{color:'var(--tx3)',fontWeight:400}}> ({(parseFloat(payDet.amount)*rate).toLocaleString('en',{maximumFractionDigits:2})} {cur})</span>:null;})()}</div>
            <div><span style={{color:'var(--tx2)'}}>Country:</span> <span style={{color:'var(--tx1)'}}>{payDet.country?<><span className="ap-cc">{ALL_CC[payDet.country]}</span> {payDet.country}</>:'N/A'}</span></div>
            <div style={{gridColumn:'1/-1'}}><span style={{color:'var(--tx2)'}}>Description:</span> <span style={{color:'var(--tx1)'}}>{payDet.description}</span></div>
            <div style={{gridColumn:'1/-1'}}><span style={{color:'var(--tx2)'}}>Pay to:</span> <span style={{fontFamily:'monospace',fontSize:13,color:'var(--tx1)'}}>{short(payDet.payer)}</span></div>
            <div style={{gridColumn:'1/-1'}}><span style={{color:'var(--tx2)'}}>Created by:</span> <span style={{fontFamily:'monospace',fontSize:13,color:'var(--tx1)'}}>{short(payDet.creator)}</span></div>
          </div>
        </div>
      )}
      <button className="ap-btn ap-btn-primary" onClick={()=>handlePayInvReview(setConfirmData,setConfirmAction,setShowConfirm)} disabled={loading}>{loading?'Looking up...':'Find and Pay Invoice'}</button>
    </div>

    {(invLoading||invoices.length>0)&&<div className="ap-card" style={{marginTop:16}}>
      <div style={{display:'flex',justifyContent:'space-between',alignItems:'flex-start'}}>
        <div>
          <div className="ap-card-title">Invoice History</div>
          <div className="ap-card-sub">Invoices you created or paid</div>
        </div>
        <div style={{position:'relative'}}>
          <button onClick={()=>setMenuOpen(!menuOpen)} style={{background:'none',border:'1px solid var(--b0)',borderRadius:8,padding:'6px 10px',cursor:'pointer',color:'var(--tx2)',fontSize:16,lineHeight:1,display:'flex',alignItems:'center',gap:4}}>
            <svg width="16" height="16" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round"><circle cx="8" cy="3" r="0.5"/><circle cx="8" cy="8" r="0.5"/><circle cx="8" cy="13" r="0.5"/></svg>
          </button>
          {menuOpen&&(
            <>
              <div style={{position:'fixed',top:0,left:0,right:0,bottom:0,zIndex:99}} onClick={()=>setMenuOpen(false)}/>
              <div style={{position:'absolute',right:0,top:'100%',marginTop:4,background:'var(--card)',border:'1px solid var(--b0)',borderRadius:10,boxShadow:'0 4px 16px rgba(0,0,0,.12)',zIndex:100,minWidth:200,overflow:'hidden'}}>
                <button onClick={()=>{setFilter('all');setMenuOpen(false);}} style={{width:'100%',padding:'11px 16px',background:filter==='all'?'var(--acd)':'none',border:'none',cursor:'pointer',fontSize:13,fontWeight:600,color:'var(--tx1)',textAlign:'left',display:'flex',alignItems:'center',gap:8}}>
                  <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><rect x="3" y="3" width="18" height="18" rx="2"/></svg>
                  Show All
                </button>
                <button onClick={()=>{setFilter('paid');setMenuOpen(false);}} style={{width:'100%',padding:'11px 16px',background:filter==='paid'?'var(--acd)':'none',border:'none',cursor:'pointer',fontSize:13,fontWeight:600,color:'var(--cy)',textAlign:'left',display:'flex',alignItems:'center',gap:8}}>
                  <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M22 11.08V12a10 10 0 1 1-5.93-9.14"/><polyline points="22 4 12 14.01 9 11.01"/></svg>
                  Show Paid
                </button>
                <button onClick={()=>{setFilter('cancelled');setMenuOpen(false);}} style={{width:'100%',padding:'11px 16px',background:filter==='cancelled'?'var(--acd)':'none',border:'none',cursor:'pointer',fontSize:13,fontWeight:600,color:'#e74c3c',textAlign:'left',display:'flex',alignItems:'center',gap:8}}>
                  <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><circle cx="12" cy="12" r="10"/><line x1="15" y1="9" x2="9" y2="15"/><line x1="9" y1="9" x2="15" y2="15"/></svg>
                  Show Cancelled
                </button>
                <div style={{borderTop:'1px solid var(--b0)'}}/>
                {pendingCount>0&&(
                  <button onClick={confirmCancelAll} style={{width:'100%',padding:'11px 16px',background:'none',border:'none',cursor:'pointer',fontSize:13,fontWeight:600,color:'#e74c3c',textAlign:'left',display:'flex',alignItems:'center',gap:8}}>
                    <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><line x1="18" y1="6" x2="6" y2="18"/><line x1="6" y1="6" x2="18" y2="18"/></svg>
                    Cancel All Pending ({pendingCount})
                  </button>
                )}
              </div>
            </>
          )}
        </div>
      </div>

      {/* Search bar */}
      <div style={{marginTop:10,marginBottom:6}}>
        <input className="ap-input" placeholder="Search by address, invoice ID, or UTR..." value={search} onChange={e=>setSearch(e.target.value)} style={{marginBottom:0,fontSize:12}}/>
      </div>

      <div className="ap-div"/>
      {invLoading&&<div style={{textAlign:'center',color:'var(--tx3)',padding:'20px 0',fontSize:13}}>Loading...</div>}
      {!invLoading&&paged.length===0&&<div style={{textAlign:'center',color:'var(--tx3)',padding:'20px 0',fontSize:13}}>No invoices found</div>}
      {!invLoading&&paged.map((inv)=>{
        const st = getStatus(inv);
        return (
        <div key={inv.id} style={{display:'flex',justifyContent:'space-between',alignItems:'center',padding:'12px 0',borderBottom:'1px solid var(--b0)',cursor:'pointer',opacity:st==='Cancelled'?0.6:1}} onClick={()=>st!=='Cancelled'&&setPayId(inv.id)}>
          <div style={{minWidth:0,flex:1}}>
            <div style={{fontWeight:600,color:'var(--tx1)',fontSize:14}}>{inv.description||'Invoice'}</div>
            <div style={{fontSize:11,color:'var(--tx3)',marginTop:2,fontFamily:'monospace'}}>{inv.id.slice(0,18)}...</div>
            {inv.utr&&<div style={{fontSize:10,color:'var(--ac)',marginTop:2,fontWeight:600}}>UTR: {inv.utr}</div>}
            <div style={{fontSize:11,color:'var(--tx3)',marginTop:2}}>{inv.creator.toLowerCase()===address.toLowerCase()?'Created by you':'Paid by you'}</div>
          </div>
          <div style={{textAlign:'right',flexShrink:0,marginLeft:12,display:'flex',alignItems:'center',gap:8}}>
            <div>
              <div style={{fontWeight:700,color:'var(--tx1)',fontSize:14}}>{inv.amount} USDC</div>
              <div style={{fontSize:11,padding:'2px 8px',borderRadius:999,marginTop:4,...statusStyle(st),display:'inline-block',fontWeight:600}}>{st}</div>
            </div>
            {st==='Pending' && inv.creator.toLowerCase()===address.toLowerCase() && (
              <button
                onClick={(e) => confirmCancel(inv.id, e)}
                disabled={!!cancelling[inv.id]}
                style={{background:'none',border:'1px solid rgba(231,76,60,.3)',borderRadius:8,padding:'6px 8px',cursor:'pointer',color:'#e74c3c',display:'flex',alignItems:'center',justifyContent:'center',opacity:cancelling[inv.id]?0.4:1}}
                title="Cancel invoice"
              >
                <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><line x1="18" y1="6" x2="6" y2="18"/><line x1="6" y1="6" x2="18" y2="18"/></svg>
              </button>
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
    </div>}

    {/* Cancel Confirmation Popup */}
    {cancelConfirm&&(
      <>
        <div style={{position:'fixed',top:0,left:0,right:0,bottom:0,background:'rgba(0,0,0,.5)',zIndex:200}} onClick={()=>setCancelConfirm(null)}/>
        <div style={{position:'fixed',top:'50%',left:'50%',transform:'translate(-50%,-50%)',background:'var(--card)',border:'1px solid var(--b1)',borderRadius:16,padding:'24px 20px',zIndex:201,width:'min(340px,90vw)',boxShadow:'0 8px 32px rgba(0,0,0,.25)'}}>
          <div style={{fontSize:15,fontWeight:700,color:'var(--tx1)',marginBottom:8}}>
            {cancelConfirm==='__all__'?'Cancel All Pending Invoices?':'Cancel Invoice?'}
          </div>
          <div style={{fontSize:13,color:'var(--tx2)',marginBottom:20,lineHeight:1.6}}>
            {cancelConfirm==='__all__'
              ?`This will mark all ${pendingCount} pending invoice(s) as cancelled. They will remain visible in your history.`
              :'This invoice will be marked as cancelled. It will remain visible in your history but cannot be paid.'}
          </div>
          <div style={{display:'flex',gap:10}}>
            <button onClick={()=>setCancelConfirm(null)} style={{flex:1,padding:'11px 0',borderRadius:10,border:'1px solid var(--b1)',background:'none',color:'var(--tx1)',fontSize:13,fontWeight:600,cursor:'pointer'}}>Keep</button>
            <button onClick={()=>cancelConfirm==='__all__'?doCancelAll():doCancel(cancelConfirm)} style={{flex:1,padding:'11px 0',borderRadius:10,border:'none',background:'#e74c3c',color:'#fff',fontSize:13,fontWeight:600,cursor:'pointer'}}>Cancel Invoice</button>
          </div>
        </div>
      </>
    )}
    </>
  );
}
