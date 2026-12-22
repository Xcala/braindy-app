import type { Timestamp } from 'firebase/firestore';
import type { BlockItem, ProposalView } from './blocks/blocks';
import type { Levels } from './blocks/levels';
import type { SectorKey } from './cases/types';

export type ProposalStatus = 'draft' | 'sent' | 'won' | 'lost';
/** Who the proposal is for: a new client, a current one (more work), or one we are getting back. */
export type ProposalAudience = 'new' | 'current' | 'returning';
/** A business group (several brands) or one company. */
export type ProposalScope = 'company' | 'group';
/** What is sold: Build/ReBuild (a project in Neuro phases), BOS (NickMark runs the brand monthly), or both. */
export type ProposalProduct = 'build' | 'bos' | 'both';
export type OptionKey = 'launch' | 'transform' | 'continuity';

export interface Proposal {
  id: string;
  title: string;
  status: ProposalStatus;
  audience?: ProposalAudience;
  scope?: ProposalScope;
  product?: ProposalProduct;
  archived?: boolean;
  lang: 'en' | 'es';
  prospect: { name?: string; company?: string; email?: string; phone?: string };
  validUntil?: string;
  preparedOn?: string;
  fromA?: { today?: string; insights?: string };
  toB?: { target?: string; changes?: string };
  options?: Partial<Record<OptionKey | 'aiAgents', { price?: string; amount?: number | null; monthly?: number | null }>>;
  currency?: string;
  recommended?: OptionKey;
  lostReason?: string;
  notes?: string;
  /** The brand in Braindy this proposal is for (current or returning client). */
  brandId?: string | null;
  convertedBrandId?: string;
  acceptance?: { name: string; role?: string; email?: string; option?: string; at?: Timestamp };
  lastActivity?: { type: string; at?: Timestamp; channel?: string; to?: string; name?: string };
  createdAt?: Timestamp;
  /** Client's sector: picks the success cases. */
  sector?: SectorKey;
  /** Success cases shown, in order. */
  caseIds?: string[];
  /** Case ids whose logos run in the strip at the close of the 3D proposal. */
  logoIds?: string[];
  /** Sections of the page / slides of the deck, in order, each on or off. */
  blocks?: BlockItem[];
  /** The three Nico levels at this client's price (new proposals). */
  levels?: Levels;
  /** The free block: something only this client gets. */
  custom?: { title?: string; body?: string };
  /** How the link opens: auto = slides on a computer, page on a phone. */
  view?: ProposalView;
}

export interface Send {
  id: string;
  channel: 'link' | 'whatsapp' | 'email';
  to?: string;
  token: string;
  opens: number;
  seconds: number;
  maxSection: number;
  createdAt?: Timestamp;
  firstOpenAt?: Timestamp | null;
  lastOpenAt?: Timestamp | null;
}

export interface SendEvent {
  id: string;
  type: 'open' | 'accepted';
  at?: Timestamp;
  seconds?: number;
  maxSection?: number;
  device?: string;
  name?: string;
}

export const STATUS_CHIP: Record<ProposalStatus, string> = { draft: 'c-draft', sent: 'c-sent', won: 'c-won', lost: 'c-lost' };

/** Public page sections, in order, for "read up to …" in tracking. */
export const SECTION_KEYS = ['cover', 'proof', 'fromAtoB', 'braintrust', 'days', 'options', 'talk'] as const;
