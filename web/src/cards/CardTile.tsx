import type { SavedCard } from './api';

const LOOK: Record<string, { bg: string; label: string }> = {
  visa: { bg: 'linear-gradient(135deg,#1a1f71,#2b4bd1)', label: 'VISA' },
  mastercard: { bg: 'linear-gradient(135deg,#1c1c1c,#3a3a3a)', label: 'Mastercard' },
  amex: { bg: 'linear-gradient(135deg,#0b6e8a,#2fa7c9)', label: 'AMEX' },
  discover: { bg: 'linear-gradient(135deg,#7a3e00,#e0701b)', label: 'Discover' },
};
export const brandLabel = (b: string) => LOOK[b]?.label ?? b.charAt(0).toUpperCase() + b.slice(1);

/** A saved card drawn like a wallet card: network, •••• last 4, expiry. */
export function CardTile({ card, tag }: { card: SavedCard; tag?: string }) {
  const look = LOOK[card.brand] ?? { bg: 'linear-gradient(135deg,#2a2f3a,#4a5163)', label: brandLabel(card.brand) };
  return (
    <div className="card-tile" style={{ background: look.bg }} aria-label={`${look.label} •••• ${card.last4}`}>
      <div className="row between items-center"><span className="card-chip" aria-hidden="true" />{tag && <span className="card-tag">{tag}</span>}</div>
      <span className="card-num">•••• •••• •••• {card.last4}</span>
      <div className="row between items-end">
        <span className="col"><span className="card-cap">{card.name ?? ''}</span><span className="card-exp">{String(card.expMonth).padStart(2, '0')}/{String(card.expYear).slice(-2)}</span></span>
        <span className="card-brand">{look.label}</span>
      </div>
    </div>
  );
}
