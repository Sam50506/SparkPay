import React, { useState } from 'react';
import { sbInsert } from '../config';

export default function NeedHelpPage({ address }) {
  const [utr, setUtr] = useState('');
  const [email, setEmail] = useState('');
  const [message, setMessage] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [submitted, setSubmitted] = useState(false);
  const [error, setError] = useState('');

  const handleSubmit = async () => {
    if (!utr.trim() || !email.trim()) {
      setError('Please fill in UTR and email.');
      return;
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) {
      setError('Please enter a valid email address.');
      return;
    }
    setError('');
    setSubmitting(true);
    try {
      await sbInsert('support_requests', {
        utr: utr.trim(),
        email: email.trim(),
        message: message.trim(),
        wallet: address || null,
        status: 'pending'
      });
      setSubmitted(true);
      setUtr('');
      setEmail('');
      setMessage('');
    } catch (e) {
      setError('Failed to submit. Please try again.');
    } finally {
      setSubmitting(false);
    }
  };

  if (submitted) {
    return (
      <div className="ap-card">
        <div style={{ textAlign: 'center', padding: '20px 0' }}>
          <svg width="48" height="48" viewBox="0 0 24 24" fill="none" stroke="var(--cy)" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" style={{ marginBottom: 16 }}>
            <path d="M22 11.08V12a10 10 0 1 1-5.93-9.14" />
            <polyline points="22 4 12 14.01 9 11.01" />
          </svg>
          <div style={{ fontSize: 16, fontWeight: 700, color: 'var(--tx1)', marginBottom: 8 }}>Request Submitted</div>
          <div style={{ fontSize: 13, color: 'var(--tx2)', lineHeight: 1.6, marginBottom: 20 }}>
            Your support request has been received. Our team will review it and respond to your email shortly.
          </div>
          <button className="ap-btn ap-btn-sec" onClick={() => setSubmitted(false)}>Submit Another Request</button>
        </div>
      </div>
    );
  }

  return (
    <div className="ap-card">
      <div className="ap-card-title">Need Help?</div>
      <div className="ap-card-sub">
        Submit a support request and we will get back to you via email.
      </div>

      <div className="ap-label">UTR (Transaction Reference)</div>
      <input
        className="ap-input"
        placeholder="SPK-7A3F2B"
        value={utr}
        onChange={e => setUtr(e.target.value)}
      />
      <div style={{ fontSize: 11, color: 'var(--tx3)', marginTop: -10, marginBottom: 14, lineHeight: 1.5, padding: '0 2px' }}>
        You can find your UTR in Invoice History or Pay Invoice page. It starts with "SPK-" followed by 6 characters (e.g. SPK-7A3F2B). If you do not have a UTR, enter the invoice ID instead.
      </div>

      <div className="ap-label">Your Email</div>
      <input
        className="ap-input"
        type="email"
        placeholder="you@example.com"
        value={email}
        onChange={e => setEmail(e.target.value)}
      />

      <div className="ap-label">Message (Optional)</div>
      <textarea
        className="ap-input"
        placeholder="Describe your issue..."
        value={message}
        onChange={e => setMessage(e.target.value)}
        rows={3}
        style={{ resize: 'vertical', minHeight: 60 }}
      />

      {error && <div style={{ fontSize: 12, color: '#e74c3c', marginBottom: 12, fontWeight: 600 }}>{error}</div>}

      <button
        className="ap-btn ap-btn-primary"
        onClick={handleSubmit}
        disabled={submitting}
      >
        {submitting ? 'Submitting...' : 'Submit Request'}
      </button>
    </div>
  );
}
