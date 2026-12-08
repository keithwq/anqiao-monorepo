import type { CustomerAIBrief, TenderAIBrief } from "./ai/briefing";
import type { AttachmentMeta } from "./attachments";

export interface TenderListItem {
  id: string;
  title: string;
  url: string;
  noticeType: string;
  sourceName?: string | null;
  region?: string | null;
  publishDate?: string | null;
  purchaser?: string | null;
  winner?: string | null;
  amount?: string | null;
  amountWan?: number | null;
  matchedKeywords: string[];
  matchScore: number;
  matchStars: number;
  hasContact: boolean;
  salesStatus: string;
  salesNotes?: string | null;
  aiBrief: TenderAIBrief | null;
  attachments: AttachmentMeta[];
  attachStatus?: string;
}

export interface TenderDetail extends TenderListItem {
  content?: string | null;
  attachmentText?: string | null;
  customerLinks: Array<{
    id: string;
    relationRole: string;
    customer: { id: string; name: string; role: string; stage: string };
  }>;
  contacts: Array<{
    id: string;
    type: string;
    value: string;
    name?: string | null;
    roleLabel?: string | null;
    source: string;
  }>;
  followups: Array<{
    id: string;
    channel: string;
    content: string;
    createdAt: string;
    author?: { displayName: string } | null;
  }>;
}

export interface CustomerListItem {
  id: string;
  name: string;
  role: "BUYER" | "INTEGRATOR" | "BOTH" | string;
  stage: "DISCOVERED" | "POTENTIAL" | "EXISTING" | "IGNORED" | string;
  source: string;
  region?: string | null;
  regions: string[];
  notes?: string | null;
  watchEnabled: boolean;
  scanStatus: string;
  lastScannedAt?: string | null;
  lastScanMessage?: string | null;
  hasUnreadAlert: boolean;
  aiBrief: CustomerAIBrief | null;
  _count: {
    tenderLinks: number;
    contacts: number;
    followups: number;
  };
  tenderLinks: Array<{
    id: string;
    relationRole: string;
    tender: {
      id: string;
      title: string;
      publishDate?: string | null;
      amount?: string | null;
      matchStars: number;
    };
  }>;
}

export interface CustomerDetail extends Omit<CustomerListItem, "_count" | "tenderLinks"> {
  scanIntervalDays: number;
  aiBriefUpdatedAt?: string | null;
  contacts: Array<{
    id: string;
    type: string;
    value: string;
    name?: string | null;
    roleLabel?: string | null;
    source: string;
    createdAt: string;
  }>;
  followups: Array<{
    id: string;
    channel: string;
    content: string;
    createdAt: string;
    author?: { displayName: string } | null;
  }>;
  tenderLinks: Array<{
    id: string;
    relationRole: string;
    tender: TenderListItem;
  }>;
}
