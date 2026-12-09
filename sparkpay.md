# SparkPay - Complete Project Documentation

> Cross-border USDC remittance app on Arc Testnet.
> Live at **sparkpay.live** (alias: sparkpay-app.vercel.app)
> This file is the single source of truth for any AI or developer working on SparkPay.

---

## Table of Contents

1. [Architecture & Stack](#architecture--stack)
2. [Smart Contracts](#smart-contracts)
3. [USDC on Arc Testnet - CRITICAL](#usdc-on-arc-testnet---critical)
4. [Configuration (src/config.js)](#configuration-srcconfigjs)
5. [App Structure (src/App.js)](#app-structure-srcappjs)
6. [Hooks - Business Logic](#hooks---business-logic)
7. [Components](#components)
8. [Local Currency Feature](#local-currency-feature)
9. [Multi-Wallet Support](#multi-wallet-support)
10. [Exchange Rates](#exchange-rates)
11. [Cashback System](#cashback-system)
12. [Scheduled Payments](#scheduled-payments)
13. [Transaction History](#transaction-history)
14. [File Import (MultiSend)](#file-import-multisend)
15. [Deploy Process](#deploy-process)
16. [Bugs Fixed & How](#bugs-fixed--how)
17. [Known Issues & Gotchas](#known-issues--gotchas)
18. [File Map](#file-map)

---

## Architecture & Stack

| Layer | Technology | Details |
|-------|-----------|---------|
| Frontend | React (CRA) | Deployed on Vercel |
| Blockchain | Arc Testnet | Chain ID 5042002, hex 0x4CEF52 |
| Smart Contracts | Solidity | SparkPayRemit + ScheduledPayment |
| Backend DB | Supabase | Invoices, cashback, deleted txns, settings |
| Keeper Service | Railway | Cron every 5 min, executes due scheduled payments |
| Wallet Connect | WalletConnect v2 | @walletconnect/ethereum-provider |
| Explorer | arcscan.app | testnet.arcscan.app for tx history |

### RPCs (in priority order)
1. `arc-testnet.drpc.org` - primary (env var ARC_RPC or fallback2)
2. `rpc.testnet.arc.io` - fallback1 (rate-limits frequently)
3. `5042002.rpc.thirdweb.com` - fallback3

### Key URLs
- App: https://sparkpay.live / https://sparkpay-app.vercel.app
- Explorer: https://testnet.arcscan.app
- Exchange rates API: https://api.exchangerate-api.com/v4/latest/USD

---

## Smart Contracts

### SparkPayRemit
- **Address**: `0xfDBaC6e9C4Eb93BFb60294E8C7D7cdEeAA000219`
- **ABI functions**: `createInvoice`, `payInvoice`, `sendMoney`, `batchSend`, `getPayments`, `getUserInvoices`, `invoices`, `nonces`
- **Used for**: Single send (via raw tx, not contract), batch send (MultiSend), invoices

### ScheduledPayment
- **Address**: `0x79a1C363Afd912212B7581F735a9096fB453F8be`
- **ABI functions**: `schedule`, `execute`, `cancel`, `edit`, `adminEdit`, `topUp`, `getPayment`, `paymentCount`, `getUserPayments`
- **Used for**: Escrow-based scheduled payments, keeper auto-execution

### Admin Address
`0x9e086e6c07d5108ce40d84e9df1ce43caedd2306`

---

## USDC on Arc Testnet - CRITICAL

**USDC on Arc Testnet is the NATIVE currency (like ETH on Ethereum).** It has **18 decimals**.

- Sending USDC = sending native value via `signer.sendTransaction({to, value})` or `msg.value` in contracts
- `ethers.parseUnits(amount, 18)` converts human-readable to wei BigInt
- `ethers.formatUnits(value, 18)` converts wei BigInt back to human-readable
- `fmtUsdc(weiBigInt)` helper in config.js formats to 2-decimal string

### ERC-20 USDC (NOT USED YET)
- Address: `0x3600000000000000000000000000000000000000`
- Has **6 decimals** (Circle's standard)
- Conversion helpers exist: `nativeToErc20(wei18)` and `erc20ToNative(amount6)` in config.js
- These are NOT currently used in any send/invoice/schedule flow

### Amount Storage Convention
- **Human-readable strings** (e.g., `"214.82"`) should be stored in state/data objects
- **Wei BigInts** (e.g., `214820000000000000000n`) should ONLY exist at the moment of sending a transaction
- Convert with `ethers.parseUnits(amountString, 18)` right before `sendTransaction`
- **NEVER** store wei BigInts in state objects like `payDet.amount` - this caused the PayPage conversion bug (see Bugs Fixed section)

---

## Configuration (src/config.js)

~80 lines. Contains ALL constants, ABIs, and helpers.

### Constants
```
ARC_CHAIN_ID = 5042002
ARC_CHAIN_HEX = '0x4CEF52'
REMIT_ADDR = env or '0xfDBaC6e9C4Eb93BFb60294E8C7D7cdEeAA000219'
SCHED_ADDR = '0x79a1C363Afd912212B7581F735a9096fB453F8be'
USDC_ADDR = env or '0x3600000000000000000000000000000000000000'
ADMIN_ADDRESS = '0x9e086e6c07d5108ce40d84e9df1ce43caedd2306'
```

### RPC Setup
```
ARC_RPC = env REACT_APP_ARC_RPC
ARC_RPC_FALLBACK = 'https://rpc.testnet.arc.io'
ARC_RPC_FALLBACK2 = 'https://arc-testnet.drpc.org'
ARC_RPC_FALLBACK3 = 'https://5042002.rpc.thirdweb.com'
```

### Country/Currency Maps
- `COUNTRIES` - 20 top remittance countries (used in dropdowns)
- `ALL_COUNTRIES` - 150+ countries
- `CURRENCY` - country name -> currency code (small set)
- `ALL_CURRENCY` - country name -> currency code (full 150+ set)
- `ALL_CC` - country name -> ISO 2-letter code
- `CC` - country name -> ISO code (small set)

### Key Helper Functions
- `getCurrencyForCountry(country)` - returns currency code from ALL_CURRENCY or CURRENCY maps, or null
- `fmtUsdc(weiBigInt)` - formats wei BigInt to "X.XX" string
- `nativeToErc20(wei18)` / `erc20ToNative(amount6)` - 18<->6 decimal conversion (unused)
- `awaitReceipt(provider, txHash, timeout)` - polls for tx receipt with 120s default timeout, tries multiple RPCs
- `buildChart(txns)` - builds 7-day send chart data for dashboard
- `isValidAddr(addr)` - validates Ethereum address
- `sbFetch(table, method, body, filters)` - Supabase REST helper
- `lsSave(key, val)` / `ls(key, default)` - localStorage helpers

### ABIs
- `REMIT_ABI` - SparkPayRemit contract functions
- `ERC20_ABI` - Standard ERC-20 functions (balanceOf, allowance, approve, transfer, decimals)
- `SCHED_ABI` is in useSchedule.js, NOT in config.js

---

## App Structure (src/App.js)

~336 lines. This is the main file with ALL state, routing, and layout.

### State Management
All state lives in App.js and is passed as props to components. No Redux/Context.

### Hooks Used
```javascript
useWallet     -> { signer, address, balance, walletName, ... }
useInvoices   -> { handleCreateInv, handlePayInv, handlePayInvReview, payDet, ... }
useSend       -> { handleSendReview, handleSend, ... }
useMulti      -> { handleMultiReview, handleMultiSend, ... }
useSchedule   -> { handleSchedule, handleExecute, handleCancelSched }
useContractHistory -> { loadContractHistory }
```

### Routing (tab-based via switch)
```
send      -> SendPage
multi     -> MultiSend
invoice   -> InvoicePage
pay       -> PayPage
contacts  -> ContactsPage
schedule  -> SchedulePage
history   -> HistoryPage
rates     -> RatesPage
fees      -> FeesPage
rewards   -> RewardsPage
receive   -> ReceivePage
settings  -> SettingsPage
about     -> AboutPage
faq       -> FaqPage
faucet    -> Faucet
```

### Navigation
- **Sidebar** (desktop): Transfers (Send, Multi Send, Invoice, Pay Invoice), My Account (History, Receive, Contacts, Rewards), Analytics (Exchange Rates, Fee Compare), Tools (Scheduled, Faucet), More (Settings, About, FAQ)
- **Bottom nav** (mobile): History, Receive, Send (FAB center button), Contacts, Rewards
- **Admin panel**: at `#admin` route, only for ADMIN_ADDRESS

### Landing Page (not connected)
Shows hero section, features grid, connect card, troubleshoot accordion.

### Session Resume
Saves wallet session to localStorage, offers to reconnect on reload.

### Maintenance Mode
Fetched from Supabase `settings` table. Shows maintenance message if enabled.

### Props Passed to Key Components

**MultiSend gets**: `multi, setMulti, loading, handleMultiReview, contacts, rates`

**InvoicePage gets**: `rates={rates}` (plus inv state, contacts, etc.)

**SendPage gets**: `contacts, sendAmt, setSendAmt, sendTo, setSendTo, sendCtry, setSendCtry, convertedVal, sendRate, sendCurrency, showScanner, setShowScanner, handleSendReview, loading`

**PayPage gets**: `payDet, setPayDet, handlePayInv, loading, rates`

**SchedulePage gets**: `newSched, setNewSched, handleSchedule, handleExecute, handleCancelSched, loading, address, provider, signer, rates, balance, contacts`

---

## Hooks - Business Logic

### useWallet.js (src/hooks/useWallet.js)
Wallet connection and management.

**Key functions:**
- `connectBrowser()` - detects wallet type (MetaMask, OKX, Brave, Coinbase, Mises), ensures Arc Testnet chain, caches provider via `setWalletProvider(eth, name)`
- `findProviderByName(name)` - uses EIP-6963 `announceProvider` first, then legacy flag matching, for session resume
- `connectWC()` - WalletConnect via @walletconnect/ethereum-provider
- `refreshBal()` - uses drpc.org RPC to get balance
- `ensureArc()` - switches to Arc Testnet, adds chain if not found (error code 4902)
- `arcStaticNetwork()` - prevents ethers v6 from re-detecting network on every call
- `doDisconnect()` - clears provider cache, revokes permissions, clears state

**Wallet detection order:** OKX -> Brave -> Coinbase -> Mises -> MetaMask (fallback)

### getWalletProvider.js (src/hooks/getWalletProvider.js)
Provider caching for multi-wallet conflict fix.

```javascript
setWalletProvider(provider, name)  // cache at connect time
getWalletProvider(walletName)      // return cached, or fallback to flag matching
clearWalletProvider()              // clear on disconnect
```

**Why it exists:** OKX hijacks `window.ethereum` and fakes `isMetaMask = true`. Without caching, after connecting MetaMask, any subsequent call to `window.ethereum` might go to OKX instead. See Multi-Wallet Support section.

### useSend.js (src/hooks/useSend.js)
Single send logic.

- Uses `getWalletProvider(walletName)` to get correct provider
- Sends via raw `eth_sendTransaction` (NOT through the contract), native USDC
- OKX wallets skip the confirm modal (goes directly to handleSend)
- Awards cashback for amounts >= 5 USDC
- Amount conversion: `ethers.parseUnits(sendAmt, 18)` at send time

### useMulti.js (src/hooks/useMulti.js)
Batch/multi-recipient send logic.

- Uses `remit.batchSend(recipients, amounts, countries, {value: total})` on SparkPayRemit contract
- Gas estimation with **1.3x multiplier**, fallback to 300000
- Shows "Confirm in Your Wallet" prompt during tx

**CRITICAL SAFETY PATTERN** (used in useMulti, useSchedule, useSend):
```
If tx.wait() fails BUT tx was already broadcast:
  -> NEVER declare failure (tx may have already paid recipients)
  -> Fall back to background polling via awaitReceipt()
  -> Only report outcome once we have a real answer
```

- OKX wallets skip confirm modal

### useInvoices.js (src/hooks/useInvoices.js)
Invoice create/pay logic.

**Creating an invoice:**
- `handleCreateInv()` generates random 32-byte hex ID
- Stores in Supabase `invoices` table AND localStorage
- Fields: id, creator (who made it/receives payment), payer (who was asked to pay), amount (human-readable USDC string), description, country, paid (bool)

**Paying an invoice:**
- `handlePayInvReview()` looks up invoice from Supabase, shows confirm modal
- `handlePayInv()` sends native USDC via `signer.sendTransaction({to: inv.creator, value})`
- Updates Supabase invoice as paid

**IMPORTANT - payDet data model:**
```javascript
setPayDet({
  creator: inv.creator,    // who gets paid
  payer: inv.payer,        // who was asked to pay
  amount: inv.amount,      // HUMAN-READABLE STRING, NOT wei BigInt
  description: inv.description,
  country: inv.country
});
```
The `amount` field is a human-readable string like `"214.82"`. It is NOT `ethers.parseUnits(inv.amount, 18)`. This was the root cause of the PayPage conversion bug - see Bugs Fixed section.

### useSchedule.js (src/hooks/useSchedule.js)
Scheduled payment logic.

**Key functions:**
- `handleSchedule()` - locks USDC in escrow contract until release time
  - Validates release time is at least 2 min in the future
  - Sends via raw `eth_sendTransaction` with encoded function data (bypasses ethers v6 BrowserProvider to avoid error 4100)
  - Saves to Supabase `scheduled_payments` table via `/api/schedule-request`
  - Uses the same CRITICAL SAFETY PATTERN as useMulti for tx confirmation
- `handleExecute(id)` - releases payment from escrow
- `handleCancelSched(id)` - cancels and refunds escrowed USDC

**ABI** (defined here, not in config.js):
```
schedule, execute, cancel, edit, adminEdit, topUp, getPayment, paymentCount, getUserPayments
```

**Read-only RPC pattern:**
```javascript
const readRpc = () => {
  const net = ethers.Network.from({ name: 'arc-testnet', chainId: ARC_CHAIN_ID });
  return new ethers.JsonRpcProvider(ARC_RPC_FALLBACK2, net, { staticNetwork: net });
};
```
Uses standalone JsonRpcProvider (not BrowserProvider) to avoid ethers v6 "could not coalesce error" when polling for confirmations.

### useContractHistory.js (src/hooks/useContractHistory.js)
On-chain transaction history from arcscan.app explorer API.

- Fetches both user txns and scheduled contract txns from explorer API
- Merges scheduled payment events (executions, cancellations, refunds, received)
- Batch-fetches real tx hashes from Supabase for executed scheduled payments
- Filters out user-deleted transactions (stored in localStorage `arc_deleted_hashes_`)
- Returns unified tx list with types: `send`, `received`, `scheduled`, `scheduled_received`, `refund`

---

## Components

### Core Transaction Pages

| File | Purpose | Local Currency |
|------|---------|---------------|
| `SendPage.jsx` | Single USDC send | Option A (toggle) |
| `MultiSend.jsx` | Multi-recipient batch send | Option B (side-by-side) |
| `InvoicePage.jsx` | Create invoice requesting payment | Option A (toggle) |
| `PayPage.jsx` | Pay someone else's invoice | Display only (shows conversion) |
| `SchedulePage.jsx` | Schedule future payment with escrow | Option A (toggle) |

### Account & Info Pages

| File | Purpose |
|------|---------|
| `HistoryPage.jsx` | Transaction history with search, filters, delete |
| `ReceivePage.jsx` | QR code and address for receiving |
| `ContactsPage.jsx` | Address book with add/edit/delete |
| `RewardsPage.jsx` | Cashback rewards display and claim |
| `RatesPage.jsx` | Live exchange rates display |
| `FeesPage.jsx` | Fee comparison between services |
| `SettingsPage.jsx` | App settings |
| `AboutPage.jsx` | About SparkPay |
| `FaqPage.jsx` | FAQ page |
| `Faucet.jsx` | Testnet USDC faucet |

### Shared / UI Components

| File | Purpose |
|------|---------|
| `CountrySelect.jsx` | Searchable country dropdown modal (150+ countries) |
| `ConfirmModal.jsx` | Transaction confirmation dialog |
| `Modals.jsx` | Various modal dialogs |
| `OnboardingModal.jsx` | First-time user walkthrough |
| `QRModal.jsx` | QR code display |
| `QRScanner.jsx` | Camera-based QR scanner for addresses |
| `TimePicker.jsx` | Time picker for scheduled payments |
| `KeeperCountdown.jsx` | Shows time until next keeper run |
| `SplashScreen.jsx` | App loading splash |
| `AdminPanel.jsx` | Admin-only panel (at #admin route) |
| `ScheduledPaymentsPanel.jsx` | On-chain scheduled payments list |

### Subdirectories
- `admin/` - Admin panel sub-components
- `scheduled/` - Scheduled payment sub-components

---

## Local Currency Feature

Lets users see/input amounts in their local currency (INR, PHP, NGN, etc.) alongside USDC.

### How It Works
1. User selects a recipient country
2. `getCurrencyForCountry(country)` returns currency code (e.g., "INR")
3. `rates[currencyCode]` gives the USD exchange rate (e.g., 93.5 for INR)
4. Since USDC = 1 USD, the rate is used directly: `localAmount = usdcAmount * rate`

### Two UI Patterns

**Option A - Toggle Button (Send, Schedule, Invoice pages)**
- Toggle button in the Amount label header row switches between USDC and local currency input mode
- State: `inputMode` ('usdc' | 'local'), `localAmt`
- `handleLocalAmtChange(val)`: sets localAmt, computes USDC = val / rate
- `handleUsdcAmtChange(val)`: sets USDC amount, computes localAmt = val * rate
- Country change resets to USDC mode

**Option B - Side-by-Side Inputs (MultiSend page)**
- Two input columns per row: USDC (flex:1) and local currency (flex:1)
- Local currency column only appears when country is selected AND rate exists
- Label shows currency code (e.g., "INR")
- USDC onChange: calculates `localAmt = parseFloat(v) * rate`
- Local onChange: calculates `amount = parseFloat(v) / rate`
- Row data model: `{ addr: '', amount: '', country: '', localAmt: '' }`

### PayPage (Display Only)
- Shows conversion: `parseFloat(payDet.amount) * rate` formatted with locale string
- No input - just displays what the invoice amount equals in local currency

### Important Notes
- Local currency is a **UI conversion helper only** - all transactions are always in USDC
- Works for every wallet - not wallet-type dependent
- File imports (CSV/XLSX/PDF) currently read amounts as USDC only
- Local currency auto-detection from imported files is a future feature

---

## Multi-Wallet Support

### Supported Wallets
MetaMask, OKX, Brave, Coinbase, Mises, WalletConnect, any EIP-6963 compliant wallet.

### The OKX Conflict Problem
When both MetaMask and OKX are installed:
1. OKX hijacks `window.ethereum`
2. OKX sets `window.ethereum.isMetaMask = true` (faking it)
3. After connecting MetaMask, any call to `window.ethereum` might go to OKX
4. Result: transactions sent to wrong wallet, wrong account shown

### The Fix: Provider Caching (getWalletProvider.js)
```javascript
// At connect time: cache the actual provider object
setWalletProvider(eth, name);

// At transaction time: use cached provider, not window.ethereum
const eth = getWalletProvider(walletName);
const txHash = await eth.request({ method: 'eth_sendTransaction', params: [...] });
```

All hooks (useSend, useMulti, useSchedule) use `getWalletProvider(walletName)` instead of `window.ethereum`.

### EIP-6963 Support
`findProviderByName(name)` uses the EIP-6963 `announceProvider` event to discover wallets by their declared identity, before falling back to legacy `window.ethereum` flag matching.

### OKX-Specific Behavior
OKX wallets skip the confirm modal in useSend and useMulti (goes directly to send) because OKX has its own confirmation UI.

---

## Exchange Rates

### Fetching
- Fetched on app mount from `api.exchangerate-api.com/v4/latest/USD`
- Returns object like `{ USD: 1, INR: 93.5, PHP: 56.2, ... }`
- Stored in `rates` state in App.js, passed as prop to components that need it

### Fallback Rates
If API call fails, hardcoded fallback rates are used (defined in App.js):
```javascript
{ INR: 83.5, PHP: 56.2, NGN: 1550, ... }
```

### Usage Pattern
```javascript
const currency = getCurrencyForCountry(country);  // e.g., "INR"
const rate = rates[currency];                       // e.g., 93.5
const localAmount = parseFloat(usdcAmount) * rate;  // e.g., 214.82 * 93.5 = 20085.67
```

---

## Cashback System

- 1% cashback on transactions >= 5 USDC
- Stored in Supabase tables: `cashback_balances`, `cashback_events`, `cashback_claims`
- Awarded in useSend.js after successful send
- Displayed and claimable in RewardsPage
- Desktop-only feature (Rewards in sidebar under My Account)

---

## Scheduled Payments

### Flow
1. User creates scheduled payment: USDC locked in ScheduledPayment contract escrow
2. Railway keeper service runs every 5 minutes
3. Keeper calls `execute(id)` for payments past their release time
4. Recipient receives USDC, payment marked as executed

### Features
- Schedule with date + time picker
- Cancel (refunds USDC to sender)
- Edit (change recipient, amount, release time)
- Top up (add more USDC to existing schedule)
- Admin edit (admin-only)

### Data Flow
- On-chain: ScheduledPayment contract stores escrow
- Off-chain: Supabase `scheduled_payments` table stores metadata
- API endpoint: `/api/schedule-request` for CRUD operations
- Local: localStorage stores tx history entries

---

## Transaction History

### Sources
1. **Arcscan Explorer API** - all on-chain txns for user address
2. **Scheduled contract** - reads paymentCount() and getPayment() for scheduled tx events
3. **Supabase** - real tx hashes for executed scheduled payments
4. **localStorage** - local tx history cache, deleted tx hashes

### Transaction Types
- `send` - outgoing USDC transfer
- `received` - incoming USDC transfer
- `scheduled` - executed scheduled payment (sent)
- `scheduled_received` - received scheduled payment
- `refund` - cancelled scheduled payment refund

### Deleted Transactions
Users can delete txns from their local view. Stored in localStorage `arc_deleted_hashes_{address}` and Supabase.

---

## File Import (MultiSend)

MultiSend supports importing recipients from files.

### Supported Formats
- **CSV** - parsed with built-in JS
- **XLSX** - parsed with `xlsx` library (SheetJS)
- **PDF** - parsed with `pdfjs-dist`

### PDF Parser Logic
1. Flattens all text items from PDF pages
2. Finds 0x addresses via regex (`/0x[a-fA-F0-9]{40}/g`)
3. Extracts amounts from text segments between addresses
4. Detects countries by name matching against ALL_COUNTRIES list

### File Warning System
Shows skipped rows with reasons:
- Invalid address (not valid 0x address)
- Missing amount
- Negative amount
Has "Edit" button that adds the row for manual correction and scrolls to it.

### Current Limitation
Imported amounts are always treated as USDC. Local currency auto-detection from files is not yet implemented.

---

## Deploy Process

Network access is OFF in the cloud container. User deploys from Termux on Android phone.

### Steps
1. Changes are packaged as `sparkpay-deploy.tar.gz` in the cloud container
2. User downloads the tarball to phone
3. In Termux:
```bash
cd ~/sparkpay
tar xzf /path/to/sparkpay-deploy.tar.gz
npx vercel --prod
```

### What Gets Packaged
Typically: `src/` folder with changed files. The tarball preserves directory structure so it extracts correctly over the existing project.

### Service Worker Note
Service worker was causing stale-cache black screen after deploys. Switched to unregister pattern to prevent this.

---

## Bugs Fixed & How

### 1. PayPage INR Conversion Showing Astronomical Number
**Symptom**: PayPage showed `19,999,742,000,000,000,000,000 INR` instead of `~20,085 INR` for a 214.82 USDC invoice.

**Root Cause**: In `useInvoices.js`, `payDet.amount` was being stored as `ethers.parseUnits(inv.amount, 18)` which converts `"214.82"` to `214820000000000000000n` (wei BigInt). When PayPage did `parseFloat(payDet.amount) * rate`, it multiplied the wei BigInt by the exchange rate.

**Fix** (in useInvoices.js `handlePayInvReview`):
```javascript
// BEFORE (wrong):
amount: ethers.parseUnits(inv.amount, 18)

// AFTER (correct):
amount: inv.amount   // keep as human-readable string "214.82"
```
PayPage now correctly does `parseFloat("214.82") * 93.5 = 20,085.67`.

**Also removed**: `fmtUsdc` import from PayPage.jsx since it's no longer needed (was being called on the wei BigInt).

**Rule**: NEVER store wei BigInts in state/data objects. Convert to wei only at the moment of `sendTransaction`.

### 2. PayPage "From" Showing User's Own Address
**Symptom**: PayPage showed "From: 0x9e08..." which was the user's own address (the invoice creator), confusing since the user is the one who created the invoice.

**Root Cause**: Invoice field semantics were misunderstood. `creator` = who made the invoice and receives payment. `payer` = who was asked to pay.

**Fix** (in PayPage.jsx):
```javascript
// BEFORE:
"From: {payDet.creator}"  // showed invoice creator (wrong label)

// AFTER:
"Pay to: {payDet.creator}"        // who receives the money
"Requested from: {payDet.payer}"   // who was asked to pay
```

### 3. MultiSend Local Currency UI - Unprofessional Toggle
**Symptom**: First attempt put a small toggle button inside the amount input field - looked unprofessional and cramped.

**Fix**: Reverted the toggle approach. Implemented Option B (side-by-side inputs):
- USDC input column (flex:1) with label "USDC"
- Local currency input column (flex:1) appears when country selected and rate exists
- Label shows currency code (e.g., "INR")
- Both inputs sync bidirectionally

### 4. Multi-Wallet Conflict (OKX Hijacking MetaMask)
**Symptom**: After connecting MetaMask, transactions would go to OKX wallet instead. OKX hijacks `window.ethereum` and sets `isMetaMask = true`.

**Fix**: Created `getWalletProvider.js` with provider caching:
- `setWalletProvider(provider, name)` caches the actual provider object at connect time
- `getWalletProvider(walletName)` returns the cached provider for transactions
- All hooks use this instead of `window.ethereum`

### 5. Service Worker Stale Cache Black Screen
**Symptom**: After deploying new version, users see black/blank screen due to cached old files.

**Fix**: Switched service worker to unregister pattern so old caches are cleared on reload.

### 6. ethers v6 "Could Not Coalesce Error"
**Symptom**: Various operations failing with cryptic "could not coalesce error" from ethers v6.

**Root Cause**: ethers v6 BrowserProvider re-detects network on every call, and Arc Testnet sometimes returns inconsistent network metadata.

**Fix**: 
- `arcStaticNetwork()` in useWallet.js prevents network re-detection
- Standalone `readRpc()` in useSchedule.js uses JsonRpcProvider with staticNetwork for read-only operations
- Schedule/send operations bypass ethers Signer entirely, using raw `eth_sendTransaction` via wallet provider

---

## Known Issues & Gotchas

1. **RPC Rate Limiting**: `rpc.testnet.arc.io` rate-limits frequently. App uses `arc-testnet.drpc.org` as primary.

2. **ethers v6 staticNetwork**: Must use `staticNetwork` option when creating providers for Arc Testnet to avoid "coalesce" errors.

3. **OKX fakes isMetaMask**: Always use `getWalletProvider()` for transactions, never `window.ethereum` directly.

4. **Transaction safety**: Once a tx hash exists (tx was broadcast), NEVER declare failure. Always fall back to `awaitReceipt()` background polling. User could lose funds if they retry thinking it failed.

5. **Network access in cloud container**: OFF. Cannot install npm packages or fetch URLs from the build environment. All deploys happen from user's Termux.

6. **ERC-20 vs Native USDC**: The 6-decimal ERC-20 USDC at `0x3600...` is NOT used in any current flow. All sends use native 18-decimal USDC.

7. **Invoice amount field**: Must be human-readable string, NOT wei BigInt. See Bug #1.

8. **SCHED_ABI location**: Defined in `useSchedule.js`, NOT in `config.js`. Must import from there.

9. **Gas estimation**: useMulti uses 1.3x multiplier on estimated gas, with 300000 fallback.

10. **Cashback**: Only for single sends >= 5 USDC. Not for batch sends or scheduled payments.

---

## File Map

```
src/
  App.js                          - Main app: all state, routing, layout (336 lines)
  config.js                       - Constants, ABIs, helpers (80 lines)
  icons.js                        - Icon components (line icons, no emoji)
  
  hooks/
    useWallet.js                  - Wallet connect/disconnect/balance
    getWalletProvider.js          - Provider caching for multi-wallet fix
    useSend.js                    - Single send logic
    useMulti.js                   - Batch send logic (batchSend contract call)
    useInvoices.js                - Invoice create/pay
    useSchedule.js                - Scheduled payments (schedule/execute/cancel)
    useContractHistory.js         - On-chain tx history from explorer

  components/
    SendPage.jsx                  - Single send (Option A local currency)
    MultiSend.jsx                 - Multi-recipient send (Option B side-by-side)
    InvoicePage.jsx               - Create invoice (Option A local currency)
    PayPage.jsx                   - Pay invoice (display-only conversion)
    SchedulePage.jsx              - Schedule payment (Option A local currency)
    HistoryPage.jsx               - Transaction history
    ReceivePage.jsx               - QR code / receive address
    ContactsPage.jsx              - Address book
    RewardsPage.jsx               - Cashback rewards
    RatesPage.jsx                 - Exchange rates
    FeesPage.jsx                  - Fee comparison
    SettingsPage.jsx              - Settings
    AboutPage.jsx                 - About page
    FaqPage.jsx                   - FAQ
    Faucet.jsx                    - Testnet faucet
    AdminPanel.jsx                - Admin panel
    CountrySelect.jsx             - Country dropdown (150+ countries)
    ConfirmModal.jsx              - Tx confirmation dialog
    Modals.jsx                    - Various modals
    OnboardingModal.jsx           - First-time user modal
    QRModal.jsx                   - QR display
    QRScanner.jsx                 - Camera QR scanner
    TimePicker.jsx                - Time picker
    KeeperCountdown.jsx           - Keeper timer
    SplashScreen.jsx              - Loading splash
    ScheduledPaymentsPanel.jsx    - On-chain scheduled list
    admin/                        - Admin sub-components
    scheduled/                    - Scheduled payment sub-components
```

---

*Last updated: December 2024*
*This file should be read by any AI assistant before making changes to SparkPay.*
