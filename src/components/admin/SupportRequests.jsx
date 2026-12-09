import React, { useState, useEffect } from 'react';
import { SB_URL, SB_KEY } from '../../config';

export function SupportRequests() {
  const [requests, setRequests] = useState([]);
  const [loading, setLoading] = useState(true);
  const [filter, setFilter] = useState('pending');

  const load = () => {
    setLoading(true);
    const query = filter === 'all' ? 'select=*&order=created_at.desc&limit=50' : 'status=eq.' + filter + '&select=*&order=created_at.desc&limit=50';
    fetch(SB_URL + '/rest/v1/support_requests?' + query, {
      headers: { 'apikey': SB_KEY, 'Authorization': 'Bearer ' + SB_KEY }
    })
      .then(r => r.json())
      .then(d => setRequests(Array.isArray(d) ? d : []))
      .catch(() => setRequests([]))
      .finally(() => setLoading(false));
  };

  useEffect(() => { load(); }, [filter]);

  const markReviewed = async (id) => {
    try {
      await fetch(SB_URL + '/rest/v1/support_requests?id=eq.' + id, {
        method: 'PATCH',
        headers: {
          'apikey': SB_KEY,
          'Authorization': 'Bearer ' + SB_KEY,
          'Content-Type': 'application/json',
          'Prefer': 'return=minimal'
        },
        body: JSON.stringify({ status: 'reviewed' })
      });
      setRequests(prev => prev.map(r => r.id === id ? { ...r, status: 'reviewed' } : r));
    } catch (e) {
      console.error('Mark reviewed failed:', e);
    }
  };

  return (
    <div>
      <div style={{ display: 'flex', gap: 8, marginBottom: 16 }}>
        {['pending', 'reviewed', 'all'].map(f => (
          <button
            key={f}
            onClick={() => setFilter(f)}
            style={{
              padding: '6px 14px', borderRadius: 8, border: '1px solid var(--b1)',
              background: filter === f ? 'var(--acd)' : 'none',
              color: filter === f ? 'var(--ac)' : 'var(--tx2)',
              fontSize: 12, fontWeight: 600, cursor: 'pointer', textTransform: 'capitalize'
            }}
          >
            {f}
          </button>
        ))}
      </div>

      {loading && <div style={{ textAlign: 'center', color: 'var(--tx3)', padding: '20px 0', fontSize: 13 }}>Loading...</div>}

      {!loading && requests.length === 0 && (
        <div style={{ textAlign: 'center', color: 'var(--tx3)', padding: '20px 0', fontSize: 13 }}>No requests found</div>
      )}

      {!loading && requests.map(req => (
        <div key={req.id} style={{
          padding: '14px 16px', borderRadius: 12,
          border: '1px solid var(--b0)', marginBottom: 10,
          background: req.status === 'reviewed' ? 'transparent' : 'var(--elev)'
        }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: 8 }}>
            <div>
              <div style={{ fontSize: 13, fontWeight: 700, color: 'var(--ac)' }}>UTR: {req.utr}</div>
              <div style={{ fontSize: 12, color: 'var(--tx2)', marginTop: 2 }}>{req.email}</div>
            </div>
            <div style={{
              fontSize: 10, padding: '2px 8px', borderRadius: 999, fontWeight: 600,
              background: req.status === 'pending' ? 'rgba(59,130,196,.1)' : 'rgba(23,229,176,.1)',
              color: req.status === 'pending' ? 'var(--ac)' : 'var(--ok)'
            }}>
              {req.status === 'pending' ? 'Pending' : 'Reviewed'}
            </div>
          </div>

          {req.message && (
            <div style={{ fontSize: 12, color: 'var(--tx2)', marginBottom: 8, lineHeight: 1.5 }}>
              {req.message}
            </div>
          )}

          {req.wallet && (
            <div style={{ fontSize: 11, color: 'var(--tx3)', marginBottom: 8, fontFamily: 'monospace' }}>
              Wallet: {req.wallet.slice(0, 10)}...{req.wallet.slice(-6)}
            </div>
          )}

          <div style={{ fontSize: 10, color: 'var(--tx3)', marginBottom: 10 }}>
            {new Date(req.created_at).toLocaleString()}
          </div>

          <div style={{ display: 'flex', gap: 8 }}>
            <a
              href={'mailto:' + req.email + '?subject=SparkPay Support - ' + encodeURIComponent(req.utr) + '&body=' + encodeURIComponent('Hi,\n\nRegarding your support request (UTR: ' + req.utr + '):\n\n')}
              target="_blank"
              rel="noreferrer"
              style={{
                display: 'inline-flex', alignItems: 'center', gap: 6,
                padding: '8px 14px', borderRadius: 10,
                background: 'linear-gradient(180deg,#4A94D6,var(--ac))',
                color: '#fff', fontSize: 12, fontWeight: 600,
                textDecoration: 'none', border: 'none', cursor: 'pointer'
              }}
            >
              <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                <path d="M4 4h16c1.1 0 2 .9 2 2v12c0 1.1-.9 2-2 2H4c-1.1 0-2-.9-2-2V6c0-1.1.9-2 2-2z" />
                <polyline points="22,6 12,13 2,6" />
              </svg>
              Respond
            </a>
            {req.status === 'pending' && (
              <button
                onClick={() => markReviewed(req.id)}
                style={{
                  padding: '8px 14px', borderRadius: 10,
                  border: '1px solid var(--b1)', background: 'none',
                  color: 'var(--tx2)', fontSize: 12, fontWeight: 600, cursor: 'pointer',
                  display: 'inline-flex', alignItems: 'center', gap: 6
                }}
              >
                <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                  <polyline points="20 6 9 17 4 12" />
                </svg>
                Mark Reviewed
              </button>
            )}
          </div>
        </div>
      ))}
    </div>
  );
}
