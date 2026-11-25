/**
 * Real gift links become QR codes, so they must stay small enough to scan easily.
 * Live test mint. Run: npx vitest run tests/integration/link-size.test.ts
 */
import { initializeCoco, MemoryRepositories } from '@cashu/coco-core';
import { expect, it } from 'vitest';
import { prepareGiftSend } from '../../src/core/cashu/gift-send';
import { buildGiftUrl } from '../../src/core/gifts/gift-link-service';
import { lockToken } from '../../src/core/gifts/gift-lock';

const MINT = 'https://testnut.cashu.space';

it('reports link sizes', async () => {
  const seed = crypto.getRandomValues(new Uint8Array(64));
  const coco = await initializeCoco({ repo: new MemoryRepositories(), seedGetter: async () => seed });
  await coco.mint.addMint(MINT, { trusted: true });
  const quote = await coco.quotes.mint.create({ mintUrl: MINT, amount: 200, method: 'bolt11' });
  const op = await coco.ops.mint.prepare({ quote, amount: 200 });
  await coco.ops.mint.execute(op.id).catch(() => {});
  for (let i = 0; i < 30; i++) {
    const b = (await coco.wallet.balances.total({ units: ['sat'], trustedOnly: true })).spendable.toNumber();
    if (b >= 200) break;
    await new Promise((r) => setTimeout(r, 1000));
  }
  const p = await prepareGiftSend(coco, MINT, 21);
  const { token } = await coco.ops.send.execute(p.operationId);
  const enc = coco.wallet.encodeToken(token, { removeDleq: true });
  const dec = token as unknown as { proofs: { id: string; dleq?: unknown; witness?: unknown }[] };
  const pres = {
    theme: 'birthday' as const,
    senderName: 'Yunus',
    recipientName: 'Musa',
    message: 'Happy birthday! Hope this brings a smile.',
  };
  const open = buildGiftUrl('abcdefghijkl', { token: enc, presentation: pres, giftAmount: 21 });
  const lock = await lockToken(enc, 'blue whale', { mode: 'giveaway', hint: 'The largest animal that ever lived' });
  const locked = buildGiftUrl('abcdefghijkl', { lock, presentation: pres, giftAmount: 21 });
  console.info(
    JSON.stringify({
      tokenLen: enc.length,
      prefix: enc.slice(0, 6),
      proofs: dec.proofs.length,
      dleq: dec.proofs.filter((x) => x.dleq).length,
      witness: dec.proofs.filter((x) => x.witness).length,
      keysetIdLen: dec.proofs[0].id.length,
      openUrl: open.length,
      lockedUrl: locked.length,
    }),
  );
  // Keep gift QR codes comfortably scannable (QR version ~20-24 at error level L).
  expect(open.length).toBeLessThan(900);
  expect(locked.length).toBeLessThan(1000);
  await coco.dispose();
}, 120_000);
