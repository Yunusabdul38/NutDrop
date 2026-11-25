import { API_URL } from '../../config';
import type { GiftTheme } from '../../types/gift';

export interface PublicFundraiser {
  id: string;
  title: string;
  story: string;
  organizer: string;
  theme: GiftTheme;
  goal: number | null;
  pubkey: string;
  createdAt: number;
  raised: number;
  donors: number;
  recent: { name: string | null; message: string | null; amount: number; at: number }[];
}

export class ApiError extends Error {
  constructor(
    message: string,
    public readonly status: number,
  ) {
    super(message);
    this.name = 'ApiError';
  }
}

export async function apiCall<T>(path: string, init: RequestInit & { ownerSecret?: string } = {}): Promise<T> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 15_000);
  try {
    const headers: Record<string, string> = { 'Content-Type': 'application/json' };
    if (init.ownerSecret) headers['X-Owner-Secret'] = init.ownerSecret;
    const res = await fetch(`${API_URL}${path}`, { ...init, headers, signal: controller.signal });
    const data = (await res.json().catch(() => ({}))) as T & { error?: string };
    if (!res.ok) throw new ApiError(data.error ?? 'Something went wrong. Try again.', res.status);
    return data;
  } catch (err) {
    if (err instanceof ApiError) throw err;
    throw new ApiError('We can’t reach NutDrop right now. Check your connection and try again.', 0);
  } finally {
    clearTimeout(timer);
  }
}

export const fundraiserApi = {
  create(input: {
    title: string;
    story: string;
    organizer: string;
    goal: number | null;
    theme: GiftTheme;
    pubkey: string;
    ownerHash: string;
  }) {
    return apiCall<{ id: string }>('/api/fundraisers', { method: 'POST', body: JSON.stringify(input) });
  },
  get(id: string) {
    return apiCall<PublicFundraiser>(`/api/fundraisers/${encodeURIComponent(id)}`);
  },
  donate(id: string, body: { token: string; amount: number; name?: string; anonymous: boolean; message?: string }) {
    return apiCall<{ ok: true; duplicate?: boolean }>(`/api/fundraisers/${encodeURIComponent(id)}/donations`, {
      method: 'POST',
      body: JSON.stringify(body),
    });
  },
  inbox(id: string, ownerSecret: string) {
    return apiCall<{ donations: { id: string; token: string; amount: number }[] }>(
      `/api/fundraisers/${encodeURIComponent(id)}/inbox`,
      { ownerSecret },
    );
  },
  ack(id: string, ownerSecret: string, ids: string[]) {
    return apiCall<{ ok: true }>(`/api/fundraisers/${encodeURIComponent(id)}/inbox/ack`, {
      method: 'POST',
      body: JSON.stringify({ ids }),
      ownerSecret,
    });
  },
};
