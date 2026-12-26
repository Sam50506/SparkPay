import React from 'react';
import './Maintenance.css';

const SUPPORT = 'https://t.me/Sam50506';

export default function Maintenance() {
  return (
    <div className="mt">
      <img className="mt-globe" src="/globe-card.webp" alt=""/>
      <header className="mt-brand"><img src="/sparkpay-logo.jpg" alt="" width="48" height="48"/><span>SparkPay</span></header>
      <main>
        <h1>We&rsquo;re upgrading SparkPay.</h1>
        <p>We&rsquo;re making improvements to SparkPay&rsquo;s security, reliability and overall experience. The platform is temporarily unavailable while we complete these upgrades.</p>
        <p>Thank you for your patience.</p>
        <div className="mt-help">
          <a href={SUPPORT} target="_blank" rel="noreferrer">Contact support</a>
          <span>on Telegram, also for questions about an earlier payment</span>
        </div>
      </main>
      <footer>SparkPay runs on Arc Testnet. Test USDC has no real monetary value.</footer>
    </div>
  );
}
