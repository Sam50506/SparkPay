import React from 'react';
import { IC } from '../icons';
import { CASHBACK_PAUSED_TEXT } from '../lib/cashbackPause';

export default function RewardsPage({
  cashbackPending,
  myClaimsHistory, claimsLoading, fetchMyClaims,
  cashbackHistory
}) {
  const pct = Math.min((cashbackPending / 5) * 100, 100);
  return (
    <div>
      <div className="ap-card">
        <div className="ap-card-title">Cashback Rewards</div>
        <div className="ap-card-sub">Your balance and your earlier claims.</div>
        <div style={{display:'flex',alignItems:'flex-start',justifyContent:'space-between',marginBottom:4}}>
          <div style={{fontSize:32,fontWeight:800,fontFamily:'var(--fd)',color:'var(--tx1)'}}>{parseFloat(cashbackPending).toFixed(3)}</div>
          {cashbackPending>0&&<div style={{fontSize:13,color:'var(--tx3)',marginBottom:6}}>USDC pending</div>}
        </div>
        <div className="ap-rew-bar"><div className="ap-rew-fill" style={{width:pct+'%'}}/></div>
        <div style={{fontSize:12,color:'var(--tx3)',marginBottom:20}}>{parseFloat(cashbackPending).toFixed(3)} / 5.000 USDC to claim</div>
        <div role="status" style={{background:'var(--elev)',borderRadius:12,padding:'12px 16px',fontSize:13,color:'var(--tx2)',lineHeight:1.6}}>{CASHBACK_PAUSED_TEXT}</div>
      </div>
      {myClaimsHistory.length>0&&(
        <div className="ap-card" style={{marginTop:16}}>
          <div style={{display:'flex',justifyContent:'space-between',alignItems:'center',marginBottom:4}}>
            <div className="ap-card-title">Claim Requests</div>
            <button className="ap-btn ap-btn-sec" style={{fontSize:11,padding:'5px 10px',marginTop:0}} onClick={fetchMyClaims}>
              {claimsLoading?'Loading...':'Refresh'}
            </button>
          </div>
          <div className="ap-div"/>
          {myClaimsHistory.map((claim,i)=>{
            const statusColor=claim.status==='paid'?'var(--cy)':claim.status==='failed'||claim.status==='rejected'?'var(--re)':claim.status==='pending'?'#f59e0b':'var(--ac)';
            const isDone=claim.status==='paid'||claim.status==='rejected'||claim.status==='failed';
            return (
            <div key={i} style={{display:'flex',gap:12,padding:'14px 4px',borderLeft:'3px solid '+statusColor,paddingLeft:14,marginBottom:8,background:'var(--elev)',borderRadius:10}}>
              <div style={{width:34,height:34,borderRadius:10,background:statusColor+'1a',display:'flex',alignItems:'center',justifyContent:'center',color:statusColor,flexShrink:0}}>
                {isDone?(claim.status==='paid'?<IC.Check/>:<IC.Close/>):<div style={{width:8,height:8,borderRadius:'50%',background:statusColor}}/>}
              </div>
              <div style={{flex:1,minWidth:0}}>
                <div style={{display:'flex',justifyContent:'space-between',alignItems:'baseline',gap:8}}>
                  <div style={{fontWeight:700,color:'var(--tx1)',fontSize:15}}>{parseFloat(claim.amount).toFixed(3)} USDC</div>
                  <span style={{fontSize:11,fontWeight:700,color:statusColor,textTransform:'capitalize',flexShrink:0}}>{claim.status}</span>
                </div>
                <div style={{fontSize:11,color:'var(--tx3)',marginTop:1}}>{new Date(claim.timestamp).toLocaleDateString('en',{month:'short',day:'numeric',hour:'2-digit',minute:'2-digit'})}</div>
                {claim.status==='rejected'&&claim.rejection_reason&&<div style={{fontSize:12,color:'var(--tx2)',marginTop:6,fontStyle:'italic'}}>"{claim.rejection_reason}"</div>}
                {claim.tx_hash&&<a href={'https://testnet.arcscan.app/tx/'+claim.tx_hash} target="_blank" rel="noreferrer" style={{fontSize:11,color:'var(--ac)',marginTop:6,display:'inline-block'}}>View Transaction →</a>}
              </div>
            </div>
          )})}
        </div>
      )}
      {cashbackHistory.length>0&&(
        <div className="ap-card">
          <div className="ap-card-title">Cashback History</div>
          <div className="ap-card-sub">Cashback earned per confirmed transaction.</div>
          <div className="ap-div"/>
          {cashbackHistory.slice(0,10).map((item,i)=>(
            <div key={i} className="ap-reward-item">
              <div style={{display:'flex',alignItems:'center',gap:10}}>
                <div style={{width:32,height:32,borderRadius:10,background:'var(--acd)',display:'flex',alignItems:'center',justifyContent:'center',color:'var(--ac)',flexShrink:0}}>
                  <IC.Gift/>
                </div>
                <div>
                  <div style={{fontSize:13,fontWeight:600,color:'var(--tx1)'}}>+{parseFloat(item.amount).toFixed(3)} USDC</div>
                  <div style={{fontSize:11,color:'var(--tx3)',marginTop:1}}>{new Date(item.ts).toLocaleDateString('en',{month:'short',day:'numeric',hour:'2-digit',minute:'2-digit'})}</div>
                </div>
              </div>
              {item.txHash&&<a href={'https://testnet.arcscan.app/tx/'+item.txHash} target="_blank" rel="noreferrer" style={{fontSize:11,color:'var(--ac)'}}>View Tx</a>}
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
