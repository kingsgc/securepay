// lib/EscrowService.ts
import { API_BASE } from './config';
import AsyncStorage from '@react-native-async-storage/async-storage';

// ---------------------------------------------------------------------------
// Types
// ---------------------------------------------------------------------------

export type FeeOption = 'auto_deduct' | 'i_cover' | 'split' | 'pass';

export type FeeSummary = {
  option: string;
  deal_amount: number;
  platform_fee_percent: number;
  platform_fee_amount: number;
  total_paid_by_buyer: number;
  who_pays_fee: string;
  buyer_fee_share: number;
  seller_fee_share: number;
  effective_seller_payout: number;
};

interface UserProfile {
  id: number;
  full_name: string;
  email?: string;
  phone?: string;
  trust_badge: boolean;
  kyc_status?: string;
  kyc_tier?: string;
}

interface Delivery {
  id: number;
  notes: string;
  files: unknown[];
  delivered_at: string;
}

interface Dispute {
  id: number;
  raised_by_user_id: number;
  reason: string;
  status: string;
  verdict: string;
  resolution_notes?: string;
  created_at: string;
}

export interface Deal {
  id: number;
  deal_code: string;
  title: string;
  description: string | null;
  amount: number;
  platform_fee_percent: number;
  platform_fee_amount: number;
  total_amount: number;
  fee_option: FeeOption;
  fee_summary: FeeSummary | null;
  contract_terms: unknown;
  status: string;
  paystack_reference: string | null;
  is_buyer: boolean;
  is_seller: boolean;
  buyer: UserProfile;
  seller: UserProfile;
  deliveries: Delivery[];
  dispute: Dispute | null;
  funded_at: string | null;
  delivered_at: string | null;
  completed_at: string | null;
  created_at: string;
};

interface DealList {
  count: number;
  deals: Deal[];
}

export interface ChatMessage {
  id: number;
  sender_id: number;
  sender_name: string;
  sender_trust_badge?: boolean;
  is_admin?: boolean;
  is_me?: boolean;
  message: string;
  created_at: string;
}

export interface SellerLookup {
  exists: boolean;
  is_self?: boolean;
  user_id?: number;
  full_name?: string;
  email?: string;
  phone?: string;
  trust_badge?: boolean;
  kyc_status?: string;
  kyc_tier?: string;
}

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------

async function fetchWithAuth(url: string, init?: RequestInit): Promise<Response> {
  const token = await AsyncStorage.getItem('authToken');
  const headers = new Headers(init?.headers);
  if (token) headers.set('Authorization', `Bearer ${token}`);
  
  return fetch(url, { ...init, headers });
}

async function apiCall<T>(path: string, method: 'GET' | 'POST', body?: Record<string, unknown>): Promise<T> {
  const res = await fetchWithAuth(`${API_BASE}${path}`, {
    method,
    headers: { 'Content-Type': 'application/json' },
    body: body ? JSON.stringify(body) : undefined,
  });
  const data = await res.json();
  if (!res.ok || !data.success) {
    throw new Error(data.message || `Request failed (${res.status})`);
  }
  return data.data as T;
}

// ---------------------------------------------------------------------------
// EscrowService
// ---------------------------------------------------------------------------

export const EscrowService = {
  /** Look up a seller by email or phone before creating a deal. */
  lookupSeller(identifier: string): Promise<SellerLookup> {
    return apiCall<SellerLookup>('/deals/lookup_seller.php', 'POST', {
      seller_identifier: identifier,
    });
  },

  /** Create a new escrow deal. */
  async createDeal(body: {
    seller_identifier: string;
    title: string;
    description?: string;
    amount: number;
    contract_terms?: string[];
    fee_option?: FeeOption;
  }): Promise<Deal> {
    const res = await fetchWithAuth(`${API_BASE}/deals/create.php`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body),
    });
    const data = await res.json();
    if (!res.ok || !data.success) {
      throw new Error(data.message || 'Failed to create deal');
    }
    return data.data.deal as Deal;
  },

  async listDeals(params: {
    role?: 'buyer' | 'seller' | 'all';
    status?: string;
  } = {}): Promise<DealList> {
    const qs = new URLSearchParams();
    if (params.role) qs.set('role', params.role);
    if (params.status) qs.set('status', params.status);
    const url = `${API_BASE}/deals/list.php?${qs.toString()}`;
    const res = await fetchWithAuth(url);
    const data = await res.json();
    if (!res.ok || !data.success) {
      throw new Error(data.message || 'Failed to load deals');
    }
    return data.data as DealList;
  },

  async getDeal(idOrCode: number | string, isId = true): Promise<Deal> {
    const qs = new URLSearchParams();
    if (isId) {
      qs.set('id', String(idOrCode));
    } else {
      qs.set('code', String(idOrCode));
    }
    const url = `${API_BASE}/deals/detail.php?${qs.toString()}`;
    const res = await fetchWithAuth(url);
    const data = await res.json();
    if (!res.ok || !data.success) {
      throw new Error(data.message || 'Failed to load deal');
    }
    return data.data.deal as Deal;
  },

  async fundDeal(dealId: number, paystackReference?: string, payFromWallet?: boolean): Promise<{
    deal_id: number;
    deal_code: string;
    status: string;
    locked_amount: number;
    platform_fee: number;
    paystack_reference: string;
    funded_at: string;
  }> {
    const res = await fetchWithAuth(`${API_BASE}/deals/fund.php`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        deal_id: dealId,
        paystack_reference: paystackReference,
        pay_from_wallet: payFromWallet ? true : undefined,
      }),
    });
    const data = await res.json();
    if (!res.ok || !data.success) {
      throw new Error(data.message || 'Failed to fund deal');
    }
    return data.data as {
      deal_id: number;
      deal_code: string;
      status: string;
      locked_amount: number;
      platform_fee: number;
      paystack_reference: string;
      funded_at: string;
    };
  },

  async deliver(dealId: number, notes: string, files?: string[]): Promise<{
    deal_id: number;
    status: string;
    notes: string;
    delivered_at: string;
  }> {
    const res = await fetchWithAuth(`${API_BASE}/deals/deliver.php`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ deal_id: dealId, notes, files }),
    });
    const data = await res.json();
    if (!res.ok || !data.success) {
      throw new Error(data.message || 'Failed to submit delivery');
    }
    return data.data as {
      deal_id: number;
      status: string;
      notes: string;
      delivered_at: string;
    };
  },

  async release(dealId: number): Promise<{
    deal_id: number;
    status: string;
    seller_payout: number;
    platform_fee: number;
    completed_at: string;
  }> {
    const res = await fetchWithAuth(`${API_BASE}/deals/release.php`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ deal_id: dealId }),
    });
    const data = await res.json();
    if (!res.ok || !data.success) {
      throw new Error(data.message || 'Failed to release funds');
    }
    return data.data as {
      deal_id: number;
      status: string;
      seller_payout: number;
      platform_fee: number;
      completed_at: string;
    };
  },

  async dispute(dealId: number, reason: string): Promise<{
    deal_id: number;
    status: string;
    reason: string;
    created_at: string;
  }> {
    const res = await fetchWithAuth(`${API_BASE}/deals/dispute.php`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ deal_id: dealId, reason }),
    });
    const data = await res.json();
    if (!res.ok || !data.success) {
      throw new Error(data.message || 'Failed to raise dispute');
    }
    return data.data as {
      deal_id: number;
      status: string;
      reason: string;
      created_at: string;
    };
  },

  /** List chat messages for a deal. */
  async listChat(dealId: number): Promise<ChatMessage[]> {
    const url = `${API_BASE}/chat/list.php?deal_id=${dealId}`;
    const res = await fetchWithAuth(url);
    const data = await res.json();
    if (!res.ok || !data.success) {
      return [];
    }
    return (data.data?.messages ?? []) as ChatMessage[];
  },

  /** Send a chat message in a deal. */
  async sendChat(dealId: number, message: string): Promise<void> {
    const res = await fetchWithAuth(`${API_BASE}/chat/send.php`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ deal_id: dealId, message }),
    });
    const data = await res.json();
    if (!res.ok || !data.success) {
      throw new Error(data.message || 'Failed to send message');
    }
  },
};
