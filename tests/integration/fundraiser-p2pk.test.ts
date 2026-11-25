/**
 * Live: fundraiser donations locked to the fundraiser's key (Cashu P2PK, NUT-11).
 * Donor wallet sends a gift locked to the fundraiser's public key; only the
 * fundraiser wallet can redeem it, and it nets exactly the donated amount.
 *
 * Run: npm run test:integration   (needs network)
 */
import { getTokenMetadata, initializeCoco, MemoryRepositories, type Manager } from '@cashu/coco-core';
import { afterAll, describe, expect, it } from 'vitest';
import { prepareGiftSend } from '../../src/core/cashu/gift-send';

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

describe('fundraiser donations (P2PK, live test mint)', () => {
  const wallets: Manager[] = [];
  afterAll(async () => {
    await Promise.allSettled(wallets.map((w) => w.dispose()));
  });

  it('a key-locked donation can only be redeemed by the fundraiser, for exactly the amount', async () => {
    const organizer = await newWallet();
    const donor = await newWallet();
    const thief = await newWallet();
    wallets.push(organizer, donor, thief);

    // Organizer: a fundraiser key from its own (seed-derived) keyring
    const { publicKeyHex } = await organizer.keyring.generateKeyPair();
    expect(publicKeyHex).toMatch(/^(02|03)?[0-9a-f]{64}$/);

    // Donor: 21-sat donation locked to that key, claim fee covered
    await fund(donor, 100);
    const p = await prepareGiftSend(donor, MINT, 21, publicKeyHex);
    const { token } = await donor.ops.send.execute(p.operationId);
    const encoded = donor.wallet.encodeToken(token);

    // Every proof is P2PK-locked to the organizer's key
    const meta = getTokenMetadata(encoded);
    for (const proof of meta.incompleteProofs) {
      const secret = JSON.parse(proof.secret) as [string, { data: string }];
      expect(secret[0]).toBe('P2PK');
      expect(secret[1].data).toBe(publicKeyHex);
    }

    // A thief who intercepts the token cannot spend it
    await expect(
      (async () => {
        const r = await thief.ops.receive.prepare({ token: encoded });
        await thief.ops.receive.execute(r.id);
      })(),
    ).rejects.toThrow();
    expect(await spendable(thief)).toBe(0);

    // The organizer redeems it (Coco signs with the keyring key) and nets exactly 21
    const r = await organizer.ops.receive.prepare({ token: encoded });
    const done = await organizer.ops.receive.execute(r.id);
    expect(done.state).toBe('finalized');
    expect(await spendable(organizer)).toBe(21);
  }, 180_000);
});
