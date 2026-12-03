// app/services/api.ts
// Shared API client for SecurePay mobile — Bearer-token auth against the PHP backend.
// Endpoints wired here:
//   POST kyc/verify_identity.php        (actions: bvn | nin | manual)
//   GET/POST notifications/user_notifications.php (list, mark_read, mark_all_read)

import { API_BASE } from './config';

export type ApiResult<T> = {
  success: boolean;
  message: string;
  data: T | null;
};

export type KycTier = 'none' | 'tier_1' | 'tier_2' | 'tier_3';

export type KycStatus = {
  kyc_tier: KycTier;
  kyc_status: string;
  bvn_verified: boolean;
  nin_verified: boolean;
  dob_verified: boolean;
  trust_badge: boolean;
  identity_verification_method: string | null;
  bvn_masked?: string | null;
  nin_masked?: string | null;
  manual_kyc_submitted_at?: string | null;
};

export type AppNotification = {
  id: number;
  type: string;
  title: string;
  message: string;
  link: string | null;
  is_read: boolean;
  created_at: string;
  sent_at: string | null;
};

export type NotificationsPage = {
  notifications: AppNotification[];
  total: number;
  unread: number;
  page: number;
  limit: number;
  has_more: boolean;
};

/** POST JSON with the user's Bearer token. Throws with the server message on failure. */
export async function apiPost<T>(path: string, token: string | null, body: unknown): Promise<T> {
  const res = await fetch(`${API_BASE}${path}`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'Accept': 'application/json',
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
    },
    body: JSON.stringify(body ?? {}),
  });
  
  const text = await res.text();
  let data: ApiResult<T>;
  try {
    data = JSON.parse(text) as ApiResult<T>;
  } catch {
    throw new Error(
      res.ok ? 'Unexpected response format from server.' : `Server error (${res.status}): ${text.slice(0, 100)}`
    );
  }

  if (!res.ok || !data.success) {
    throw new Error(data.message || `Request failed (${res.status})`);
  }
  return data.data as T;
}

/** GET JSON with the user's Bearer token. Throws with the server message on failure. */
export async function apiGet<T>(path: string, token: string | null): Promise<T> {
  const res = await fetch(`${API_BASE}${path}`, {
    method: 'GET',
    headers: {
      'Accept': 'application/json',
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
    },
  });

  const text = await res.text();
  let data: ApiResult<T>;
  try {
    data = JSON.parse(text) as ApiResult<T>;
  } catch {
    throw new Error(
      res.ok ? 'Unexpected response format from server.' : `Server error (${res.status}): ${text.slice(0, 100)}`
    );
  }

  if (!res.ok || !data.success) {
    throw new Error(data.message || `Request failed (${res.status})`);
  }
  return data.data as T;
}

// ---------------------------------------------------------------------------
// KYC — POST /kyc/verify_identity.php
// ---------------------------------------------------------------------------

export const KycService = {
  /** Verify BVN + full name + DOB. Grants tier_1 on success. */
  verifyBvn(
    token: string | null,
    input: { bvn: string; full_name: string; date_of_birth: string },
  ): Promise<{ kyc_tier: KycTier; kyc_status: string; bvn_masked: string; promoted: boolean }> {
    return apiPost('/kyc/verify_identity.php', token, { action: 'bvn', ...input });
  },

  /** Record NIN for confirmation (pending). */
  submitNin(token: string | null, nin: string): Promise<{ kyc_tier: KycTier; nin_masked: string; nin_pending: boolean }> {
    return apiPost('/kyc/verify_identity.php', token, { action: 'nin', nin });
  },

  /** Submit full name + DOB for manual admin review. */
  submitManualKyc(
    token: string | null,
    input: { full_name: string; date_of_birth: string },
  ): Promise<{ kyc_status: string; submitted_at: string }> {
    return apiPost('/kyc/verify_identity.php', token, { action: 'manual', ...input });
  },

  /** Upload KYC document (ID) for manual verification */
  uploadKycDocument(
    token: string | null,
    documentType: string,
    fileUri: string,
    fileName: string,
    mimeType: string,
  ): Promise<{ success: boolean; message: string }> {
    const form = new FormData();
    // @ts-ignore - React Native FormData expects uri and name
    form.append('document_type', documentType);
    // @ts-ignore
    form.append('document_file', {
      uri: fileUri,
      name: fileName,
      type: mimeType,
    } as any);
    return apiPost('/auth/upload_kyc.php', token, form);
  },
};

// ---------------------------------------------------------------------------
// Notifications — GET/POST /notifications/user_notifications.php
// ---------------------------------------------------------------------------

export const NotificationService = {
  list(
    token: string | null,
    params: { page?: number; limit?: number; unread_only?: boolean } = {},
  ): Promise<NotificationsPage> {
    const qs = new URLSearchParams();
    if (params.page) qs.set('page', String(params.page));
    if (params.limit) qs.set('limit', String(params.limit));
    if (params.unread_only) qs.set('unread_only', '1');
    return apiGet(`/notifications/user_notifications.php?${qs.toString()}`, token);
  },

  markRead(token: string | null, notificationId: number): Promise<void> {
    return apiPost('/notifications/user_notifications.php', token, {
      action: 'mark_read',
      notification_id: notificationId,
    });
  },

  markAllRead(token: string | null): Promise<void> {
    return apiPost('/notifications/user_notifications.php', token, { action: 'mark_all_read' });
  },
};

// ---------------------------------------------------------------------------
// Profile & Security — /auth/*
// ---------------------------------------------------------------------------

export type DealStats = {
  total_deals: number;
  active_deals: number;
  completed_deals: number;
  disputed_deals: number;
};

export type UserProfile = {
  id: number;
  full_name: string;
  email?: string;
  phone?: string;
  wallet_balance?: number | string;
  pin_enabled?: boolean;
  trust_badge?: boolean;
  kyc_tier?: 'none' | 'tier_1' | 'tier_2' | 'tier_3';
  kyc_status?: string;
  bvn_verified?: boolean;
  nin_verified?: boolean;
  escrow_amount?: number | string;

};

export const ProfileService = {
  /** Full profile + deal statistics for the signed-in user. */
  fetch(token: string | null): Promise<{ profile: UserProfile; stats: DealStats }> {
    return apiGet('/auth/profile.php', token);
  },
};

export const AuthSecurityService = {
  /** Change password */
  changePassword(
    token: string | null,
    input: { current_password: string; new_password: string; confirm_password: string }
  ): Promise<{ token: string; token_expiry: string }> {
    return apiPost('/auth/change_password.php', token, input);
  },

  /** Check transaction PIN status */
  getPinStatus(token: string | null): Promise<{ pin_enabled: boolean; has_pin: boolean }> {
    return apiGet('/auth/transaction_pin.php', token);
  },

  /** Set or update transaction PIN */
  setPin(
    token: string | null,
    input: { pin: string; current_pin?: string; action?: 'set' | 'verify' }
  ): Promise<{ pin_enabled: boolean; has_pin: boolean }> {
    return apiPost('/auth/transaction_pin.php', token, { action: 'set', ...input });
  },

  /** Update editable profile details (full_name, phone) */
  updateProfile(
    token: string | null,
    input: { full_name?: string; phone?: string }
  ): Promise<UserProfile> {
    return apiPost('/auth/update_profile.php', token, input);
  },
};

// ---------------------------------------------------------------------------
// Wallet — /wallet/* (balance, deposit, virtual accounts, withdrawals)
// ---------------------------------------------------------------------------

export type WithdrawalSettings = {
  min_withdrawal_amount: number;
  max_withdrawal_amount: number;
  withdrawal_fee: number;
  withdrawal_margin: number;
};

export type Bank = { code: string; name: string; slug?: string };

export type WithdrawalResult = {
  withdrawal: {
    id: number;
    reference: string;
    amount: number;
    fee: number;
    margin: number;
    net_amount: number;
    bank_name: string;
    account_number: string;
    account_name: string;
    status: string;
    remaining_balance: number;
    created_at: string;
  };
};

export type VirtualAccount = {
  bank_name: string;
  account_number: string;
  account_name: string;
  currency: string;
  status: string;
  customer_code?: string;
  created_at?: string;
};

export const WalletService = {
  /** Withdrawal fee/min/max settings */
  // Added top‑up method
  add(token: string | null, amount: number): Promise<{ wallet_balance: number }> {
    return apiPost('/wallet/add.php', token, { amount });
  },

  /** Get wallet settings (withdrawal limits, fees, etc.) */
  settings(token: string | null): Promise<WithdrawalSettings> {
    return apiGet('/wallet/settings.php', token);
  },

  /** List of supported banks (Paystack) for the bank selector. */
  banks(token: string | null): Promise<{ banks: Bank[] }> {
    return apiGet('/wallet/banks.php', token);
  },

  /** Resolve an account name for account_number + bank_code. */
  resolveAccount(
    token: string | null,
    input: { account_number: string; bank_code: string },
  ): Promise<{ account_name: string }> {
    return apiPost('/wallet/resolve_account.php', token, input);
  },

  /** Submit a withdrawal request (PIN enforced server-side when enabled). */
  withdraw(
    token: string | null,
    input: {
      amount: number;
      bank_name: string;
      bank_code: string;
      account_number: string;
      account_name: string;
      pin?: string;
    },
  ): Promise<WithdrawalResult> {
    return apiPost('/wallet/withdraw.php', token, input);
  },
};

export const DepositService = {
  /** Initialize Paystack card / online topup checkout */
  initialize(
    token: string | null,
    input: { amount: number; callback_url?: string }
  ): Promise<{ reference: string; amount: number; checkout_url: string; access_code: string }> {
    return apiPost('/wallet/deposit.php', token, { action: 'initialize', ...input });
  },

  /** Confirm Paystack deposit */
  confirm(
    token: string | null,
    reference: string
  ): Promise<{ reference: string; amount: number; status: string; wallet_balance: number }> {
    return apiPost('/wallet/deposit.php', token, { action: 'confirm', reference });
  },

  /** Get or generate dedicated virtual NUBAN account */
  getVirtualAccount(token: string | null): Promise<{ virtual_account: VirtualAccount }> {
    return apiGet('/wallet/virtual_account.php', token);
  },
};
