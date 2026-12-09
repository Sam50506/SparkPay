/**
 * Wallet provider registry.
 * When the user connects, we cache the exact provider object they picked.
 * All transaction hooks use getWalletProvider() to get it back — this avoids
 * the problem where window.ethereum points to OKX instead of MetaMask
 * (or vice versa) when both wallets are installed.
 */

let _cachedProvider = null;
let _cachedName = '';

/** Call this once at connect time with the actual provider object. */
export function setWalletProvider(provider, walletName) {
  _cachedProvider = provider;
  _cachedName = walletName || '';
}

/** Returns the provider for the connected wallet. */
export function getWalletProvider(walletName) {
  // If we have a cached provider from connect time, use it
  if (_cachedProvider) return _cachedProvider;

  // Fallback: try to find the right one by name
  const wn = (walletName || '').toLowerCase();
  const eth = window.ethereum;

  // Check providers array
  if (eth?.providers?.length) {
    for (const p of eth.providers) {
      if (wn.includes('metamask') && p.isMetaMask && !p.isBraveWallet && !p.isOkxWallet) return p;
      if (wn.includes('okx') && (p.isOkxWallet || p.isOKExWallet)) return p;
      if (wn.includes('coinbase') && p.isCoinbaseWallet) return p;
      if (wn.includes('brave') && p.isBraveWallet) return p;
    }
  }

  // Dedicated OKX global — always check this BEFORE window.ethereum for OKX
  if (wn.includes('okx') && window.okxwallet) return window.okxwallet;

  // For MetaMask: only use window.ethereum if it's actually MetaMask and NOT OKX
  if (wn.includes('metamask') && eth?.isMetaMask && !eth?.isOkxWallet && !eth?.isOKExWallet) return eth;

  return eth || null;
}

/** Clear cached provider on disconnect. */
export function clearWalletProvider() {
  _cachedProvider = null;
  _cachedName = '';
}
