# SparkPay

Cross-border USDC remittance for Arc Testnet. Send, split, schedule and invoice USDC payments, with escrow, cashback and multi-wallet support, all on-chain.

**Live app:** https://sparkpay.live

![License](https://img.shields.io/badge/license-MIT-2f3542)
![Network](https://img.shields.io/badge/network-Arc%20Testnet-ff5a1f)

## Table of Contents

- [Overview](#overview)
- [Features](#features)
- [Tech Stack](#tech-stack)
- [Project Structure](#project-structure)
- [Smart Contracts](#smart-contracts)
- [Getting Started](#getting-started)
- [Scripts](#scripts)
- [Contributing](#contributing)
- [License](#license)

## Overview

SparkPay is a USDC remittance app built on Arc Testnet, where USDC is the native gas currency. It lets anyone send money across borders instantly, split a payment between several recipients, schedule a future payment that releases on-chain, or request payment through an invoice, all without a bank in between.

## Features

- Instant USDC transfers to any wallet on Arc Testnet
- Multi Send: batch payments to multiple recipients in one transaction
- Scheduled Payments with on-chain escrow, a countdown timer, and the ability to cancel or edit before release
- Invoicing: create an invoice and get paid directly to your wallet
- QR code generation and scanning for quick payments
- Cashback rewards: 1% back on transactions of 5 USDC or more
- Contacts list and full transaction history with CSV export
- Live exchange rates for 150+ countries and a fee comparison against traditional remittance services
- Works with MetaMask, OKX, Coinbase Wallet, Brave Wallet, Rabby, Trust Wallet, WalletConnect and more
- Admin portal secured with passkeys and PIN, with a maintenance mode switch
- Installable as a PWA, with dark and light themes

## Tech Stack

| Layer | Technology |
| --- | --- |
| Frontend | React, ethers.js v6 |
| Smart Contracts | Solidity, OpenZeppelin, Arc Testnet |
| Backend | Vercel serverless functions |
| Database | Managed cloud database |
| Automation | Scheduled on-chain execution via a keeper service |
| Security | Bot protection, WebAuthn passkeys, JWT sessions, request rate limiting |
| Hosting | Vercel |

## Project Structure

```
src/                 React frontend (pages, components, hooks)
contracts/           Solidity contracts and deployment scripts
contracts-hardhat/   Hardhat project for compiling, testing and verifying contracts
keeper/              Keeper service that executes scheduled payments on-chain
api/                 Backend API endpoints (Vercel serverless functions)
web3-functions/      Serverless functions for automated on-chain triggers
scripts/             Build and deployment scripts
tools/               One-off operational and admin scripts
test/                Contract test suite
```

## Smart Contracts

Deployed on Arc Testnet, Chain ID 5042002.

| Contract | Address |
| --- | --- |
| ScheduledPayment | `0xD8668A6b776e8b6aAcaAaad16240Bb57DcD89C57` |
| Remittance | `0x6338e79f2C218E41A78D75E336867549E2c300ee` |

This is testnet infrastructure. USDC on Arc Testnet has no real-world value.

## Getting Started

Requirements: Node.js (version pinned in `.nvmrc`)

```bash
git clone https://github.com/Sam50506/SparkPay.git
cd SparkPay
npm install
npm start
```

The app needs several environment variables (database, Arc RPC endpoints, bot protection) to run fully; see the codebase for the variables it reads.

## Scripts

| Command | What it does |
| --- | --- |
| `npm start` | Runs the app locally in development mode |
| `npm run build` | Builds a production bundle |
| `npm test` | Runs the test suite |

## Contributing

This is an actively developed solo project. Issues and suggestions are welcome; for larger changes, open an issue first to discuss what you'd like to change.

## License

MIT. See [LICENSE](./LICENSE).
