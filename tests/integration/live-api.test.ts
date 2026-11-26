/**
 * Opt-in smoke test of a DEPLOYED NutDrop API with real test ecash:
 *   NUTDROP_LIVE_API=https://nutdrop.vercel.app npx vitest run tests/integration/live-api.test.ts
 * Creates one unlisted "Deployment check" fundraiser, donates a P2PK-locked token from a
 * separate wallet, then collects it as the organiser through the owner-only inbox.
 */
import { createHash, randomBytes } from 'node:crypto';
import { initializeCoco, MemoryRepositories, type Manager } from '@cashu/coco-core';
import { afterAll, describe, expect, it } from 'vitest';
import { prepareGiftSend } from '../../src/core/cashu/gift-send';

const API = process.env.NUTDROP_LIVE_API?.replace(/\/+$/, '');

const MINT = process.env.EXPO_PUBLIC_DEFAULT_MINT_URL ?? 'https://testnut.cashu.space';

async function newWallet(): Promise<Manager> {
  const seed = crypto.getRandomValues(new Uint8Array(64));
  const coco = await initializeCoco({ repo: new MemoryRepositories(), seedGetter: async () => seed });
  await coco.mint.addMint(MINT, { trusted: true });
  return coco;
}

async function fund(coco: Manager, amount: number) {
  const quote = await coco.quotes.mint.create({ mintUrl: MINT, amount, method: 'bolt11' });
  const op = await coco.ops.mint.prepare({ quote, amount });
  await new Promise<void>((resolve, reject) => {
    let offOk: () => void = () => {};
    let offFail: () => void = () => {};
    offOk = coco.on('mint-op:finalized', ({ operationId }) => {
      if (operationId !== op.id) return;
      offOk();
      offFail();
      resolve();
    });
    offFail = coco.on('mint-op:failed', ({ operationId, operation }) => {
      if (operationId !== op.id) return;
      offOk();
      offFail();
      reject(new Error(operation.error ?? 'mint failed'));
    });
    coco.ops.mint.execute(op.id).catch(() => {});
  });
}

const spendable = async (coco: Manager) =>
  (await coco.wallet.balances.total({ units: ['sat'], trustedOnly: true })).spendable.toNumber();

async function api<T>(
  path: string,
  init: RequestInit & { secret?: string } = {},
): Promise<{ status: number; json: T }> {
  const headers: Record<string, string> = { 'Content-Type': 'application/json' };
  if (init.secret) headers['X-Owner-Secret'] = init.secret;
  const res = await fetch(`${API}${path}`, { ...init, headers });
  return { status: res.status, json: (await res.json()) as T };
}

describe.skipIf(!API)('deployed API (live)', () => {
  const wallets: Manager[] = [];
  afterAll(async () => {
    await Promise.allSettled(wallets.map((w) => w.dispose()));
  });

  it('health, create, donate (P2PK), public view, owner inbox, collect, ack', async () => {
    const health = await api<{ ok: boolean; email: boolean }>('/api/health');
    expect(health.json.ok).toBe(true);

    const organizer = await newWallet();
    const donor = await newWallet();
    wallets.push(organizer, donor);
    const { publicKeyHex } = await organizer.keyring.generateKeyPair();
    const secret = randomBytes(32).toString('base64url');
    const created = await api<{ id: string }>('/api/fundraisers', {
      method: 'POST',
      body: JSON.stringify({
        title: 'Deployment check',
        story: 'Automated check of the deployed API.',
        organizer: 'NutDrop',
        goal: 100,
        theme: 'support',
        pubkey: publicKeyHex,
        ownerHash: createHash('sha256').update(secret).digest('hex'),
      }),
    });
    expect(created.status).toBe(201);
    const id = created.json.id;

    await fund(donor, 64);
    const prepared = await prepareGiftSend(donor, MINT, 21, publicKeyHex);
    const { token } = await donor.ops.send.execute(prepared.operationId);
    const encoded = donor.wallet.encodeToken(token, { removeDleq: true });
    const donated = await api(`/api/fundraisers/${id}/donations`, {
      method: 'POST',
      body: JSON.stringify({ token: encoded, amount: 21, name: 'Checker', anonymous: false, message: 'hello' }),
    });
    expect(donated.status).toBe(201);

    const view = await api<{ raised: number; donors: number }>(`/api/fundraisers/${id}`);
    expect(view.json).toMatchObject({ raised: 21, donors: 1 });
    expect(JSON.stringify(view.json)).not.toContain('cashu');

    expect((await api(`/api/fundraisers/${id}/inbox`)).status).toBe(403);
    const inbox = await api<{ donations: { id: string; token: string }[] }>(`/api/fundraisers/${id}/inbox`, { secret });
    expect(inbox.json.donations).toHaveLength(1);

    const before = await spendable(organizer);
    const r = await organizer.ops.receive.prepare({ token: inbox.json.donations[0].token });
    await organizer.ops.receive.execute(r.id);
    expect((await spendable(organizer)) - before).toBe(21);

    await api(`/api/fundraisers/${id}/inbox/ack`, {
      method: 'POST',
      secret,
      body: JSON.stringify({ ids: [inbox.json.donations[0].id] }),
    });
    const after = await api<{ donations: unknown[] }>(`/api/fundraisers/${id}/inbox`, { secret });
    expect(after.json.donations).toHaveLength(0);
  }, 180_000);
});
