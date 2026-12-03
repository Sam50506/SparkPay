import React, { useState, useEffect } from 'react';

const SplashScreen = ({ onDone }) => {
  const [exit, setExit] = useState(false);
  useEffect(() => {
    const t1=setTimeout(()=>setExit(true),1500);
    const t2=setTimeout(()=>onDone(),2000);
    return()=>{clearTimeout(t1);clearTimeout(t2);}
  }, [onDone]);
  return (
    <div className="ap-splash" style={{opacity:exit?0:1}}>
      <style>{`
        @keyframes sp-logoin{0%{opacity:0;transform:translateY(10px)}100%{opacity:1;transform:translateY(0)}}
        @keyframes sp-bolt{from{transform:scale(0.7);opacity:0}to{transform:scale(1);opacity:1}}
        @keyframes sp-sub{from{opacity:0}to{opacity:1}}
        @media(prefers-reduced-motion:reduce){
          .ap-splash *{animation-duration:0.01ms!important;animation-delay:0ms!important;}
        }
      `}</style>

      {/* Logo */}
      <div style={{display:'flex',flexDirection:'column',alignItems:'center',position:'relative',opacity:0,animation:'sp-logoin .5s cubic-bezier(.22,1,.36,1) 0.3s forwards'}}>
        <div style={{display:'flex',alignItems:'center',lineHeight:1}}>
          <span style={{fontFamily:'var(--fd)',fontSize:'clamp(36px,8vw,54px)',fontWeight:800,letterSpacing:'-0.02em',color:'var(--tx1)'}}>Sp</span>
          <span style={{display:'inline-flex',alignItems:'center',margin:'0 2px',position:'relative',top:1,opacity:0,animation:'sp-bolt .4s cubic-bezier(.34,1.56,.64,1) 0.5s forwards'}}>
            <svg viewBox="0 0 30 44" fill="none" style={{width:'clamp(22px,4.5vw,32px)',height:'clamp(33px,7vw,48px)'}}>
              <path d="M20 2L3 24H14L10 42L27 20H16L20 2Z" fill="var(--ac)"/>
            </svg>
          </span>
          <span style={{fontFamily:'var(--fd)',fontSize:'clamp(36px,8vw,54px)',fontWeight:800,letterSpacing:'-0.02em',color:'var(--tx1)'}}>rkPay</span>
        </div>
        <div style={{marginTop:14,fontSize:10,fontWeight:600,letterSpacing:'0.2em',textTransform:'uppercase',color:'var(--tx3)',opacity:0,animation:'sp-sub .4s ease 0.8s forwards'}}>
          Instant Global Payments
        </div>
      </div>

      {/* Progress bar */}
      <div className="ap-splash-bar-wrap">
        <div className="ap-splash-bar"/>
      </div>
      <div className="ap-splash-ver">Testnet &middot; Chain 5042002</div>
    </div>
  );
};

export default SplashScreen;
