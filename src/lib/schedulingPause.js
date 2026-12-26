// Stops NEW money from going into the payment contract.
// Everything about existing payments keeps working: they are still
// paid, and can be edited, cancelled and refunded.
// The contract itself is not paused on purpose. The server also keeps accepting the record of a
// payment that did reach the contract (an old open tab), because the keeper must find and pay it.
export const SCHEDULING_PAUSED = true;   // management decision, 23 December 2026
export const PAUSED_TEXT = 'New scheduled payments are paused while we upgrade SparkPay. Your existing payments are not affected: they will still be paid, and you can view, change or cancel them below.';
// The amount part of a direct edit (before the release time). The contract can only ADD money here,
// so lowering must be refused: it used to be accepted and silently ignored.
// Returns { add } in USDC, or { error }.
export function editAmount({ typed, shown, current, paused }) {
  if (typed === shown || typed === '') return { add: 0 };
  const diff = Number(typed) - Number(current);
  if (!(Number(typed) > 0) || !Number.isFinite(diff)) return { error: 'Enter a valid amount.' };
  if (diff < 0) return { error: 'The amount cannot be lowered here. You can cancel this payment and get your USDC back.' };
  if (diff > 0 && paused) return { error: 'The amount cannot be increased while new deposits are paused. You can still change the recipient, date and time.' };
  return { add: diff };
}
