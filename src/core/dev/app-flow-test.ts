import type { Manager } from '@cashu/coco-core';
import { DEFAULT_MINT_URL } from '../../config';
import { useAppStore } from '../../state/app-store';
import type { Gift } from '../../types/gift';
import { createCocoManager } from '../cashu/coco-factory';
import { NutDropError } from '../cashu/errors';
import { prepareGiftSend } from '../cashu/gift-send';
import { inspectToken } from '../cashu/receive-service';
import { spendable, testSeed, waitForMint, type StepResult } from '../cashu/self-test';
import { sendService } from '../cashu/send-service';
import { walletService } from '../cashu/wallet-service';
import { fundraiserApi } from '../fundraisers/fundraiser-api';
import { fundraiserService } from '../fundraisers/fundraiser-service';
import { claimService } from '../gifts/claim-service';
import { buildGiftUrl, displayGiftAmount, parseGiftUrl } from '../gifts/gift-link-service';
import { unlockToken } from '../gifts/gift-lock';
import { giftService } from '../gifts/gift-service';
import { hasWallet } from '../security/seed';
import { giftRepository } from '../storage/gift-repository';

/**
 * DEV-ONLY on-device test of the APP's real flows, through the same services
 * the screens call, on the user's own singleton wallet:
 *
 *   wallet init → top up → create gift (real send) → share link →
 *   a SEPARATE wallet claims it → sender sees "claimed" →
 *   receive a gift from a separate wallet → take back an unclaimed gift
 *
 * Never prints tokens or seeds.
 */

const GIFT = 21;

/** Receive on a raw Coco wallet, resuming (not restarting) if the network drops mid-execute. */
async function receiveResilient(m: Manager, token: string): Promise<void> {
  const r = await m.ops.receive.prepare({ token });
  try {
    await m.ops.receive.execute(r.id);
    return;
  } catch (err) {
    for (const delayMs of [1500, 4000, 8000]) {
      await new Promise((res) => setTimeout(res, delayMs));
      try {
        const op = await m.ops.receive.refresh(r.id);
        if (op.state === 'finalized') return;
        if (op.state === 'rolled_back') break;
      } catch {
        // still offline
      }
    }
    throw err;
  }
}

export async function runAppFlowTest(report: (r: StepResult) => void): Promise<boolean> {
  const mintUrl = DEFAULT_MINT_URL;
  let other: Manager | null = null;

  const step = async <T>(name: string, fn: () => Promise<T>, describe?: (v: T) => string): Promise<T> => {
    const t = Date.now();
    try {
      const v = await fn();
      report({ step: name, status: 'ok', detail: describe?.(v), ms: Date.now() - t });
      return v;
    } catch (err) {
      const e = err as { name?: string; code?: number; message?: string; kind?: string };
      report({
        step: name,
        status: 'fail',
        detail: `${e.name ?? 'Error'}${e.kind ? `[${e.kind}]` : ''}${e.code ? ` (${e.code})` : ''}: ${(e.message ?? String(err)).slice(0, 200)}`,
        ms: Date.now() - t,
      });
      throw err;
    }
  };
  const expectEq = (label: string, actual: unknown, expected: unknown) => {
    if (actual !== expected) throw new Error(`${label}: expected ${String(expected)}, got ${String(actual)}`);
  };
  const balance = async () => (await walletService.getBalance()).spendable;

  try {
    // 1. Wallet initialization (real app path: SecureStore seed → Coco → mint trust)
    await step(
      'App wallet ready (create if missing)',
      async () => {
        const store = useAppStore.getState();
        if (!(await hasWallet())) await store.createNewWallet();
        else await store.boot();
        const s = useAppStore.getState();
        if (s.status !== 'ready') throw new Error(`store status ${s.status}: ${s.error ?? ''}`);
        return walletService.isMintTrusted(mintUrl);
      },
      (trusted) => `mint trusted: ${trusted}`,
    );

    // 2. Top up through walletService (what the "Add sats" screen calls)
    const start = await balance();
    if (start < 150) {
      await step(
        'Top up 200 sats via app top-up flow',
        async () => {
          const topUp = await walletService.createTopUp(200);
          if (!topUp.invoice.toLowerCase().startsWith('lnbc') && !topUp.invoice.toLowerCase().startsWith('lntb'))
            throw new Error('not a bolt11 invoice');
          await topUp.completed;
          return balance();
        },
        (b) => `balance ${b}`,
      );
    } else {
      report({ step: `App balance ${start} (top-up skipped)`, status: 'info' });
    }

    // 3. Gift creation: confirm-screen path = sendService.prepare → giftService.createGift
    const before = await balance();
    const prepared = await step(
      `Prepare ${GIFT}-sat gift (confirm screen)`,
      () => sendService.prepare(mintUrl, GIFT),
      (p) => `fees: send ${p.sendFee} + claim ${p.recipientFee}, total ${p.totalDeducted}`,
    );
    const created = await step(
      'Confirm → create gift (real Cashu send)',
      () =>
        giftService.createGift(prepared, {
          theme: 'birthday',
          senderName: 'Yunus',
          recipientName: 'Musa',
          message: 'Happy birthday!',
        }),
      ({ gift }) => `gift ${gift.id.slice(0, 6)}…, status ${gift.status}`,
    );
    await step('Gift row persisted as ready', async () => {
      const row = await giftRepository.get(created.gift.id);
      expectEq('status', row?.status, 'ready');
      expectEq('amount', row?.amount, GIFT);
      expectEq('tokenReference', row?.tokenReference, prepared.operationId);
    });
    await step('Sender balance reduced by gift + all fees', async () => {
      expectEq('balance', await balance(), before - prepared.totalDeducted);
    });

    // 4. Sharing
    const shareUrl = await step('Share link (rebuilt from Coco-persisted token)', async () => {
      const url = await giftService.getShareUrl(created.gift);
      if (url.split('#')[0].includes('cashu')) throw new Error('token leaked outside fragment');
      const parsed = parseGiftUrl(url);
      if (!parsed || parsed.giftId !== created.gift.id) throw new Error('share URL does not parse');
      await giftService.markShared(created.gift);
      expectEq('status after share', (await giftRepository.get(created.gift.id))?.status, 'shared');
      return url;
    });

    // 5. A SEPARATE wallet claims the shared gift
    other = await step('Open a separate recipient wallet', async () => {
      const m = await createCocoManager({ dbName: 'selftest-recipient.db', seedGetter: await testSeed('recipient') });
      await m.mint.addMint(mintUrl, { trusted: true });
      return m;
    });
    await step(`Recipient sees ${GIFT} sats and nets exactly ${GIFT}`, async () => {
      const parsed = parseGiftUrl(shareUrl)!;
      expectEq('displayed', displayGiftAmount(inspectToken(parsed.token!).amount, parsed.giftAmount), GIFT);
      const b0 = await spendable(other!);
      await receiveResilient(other!, parsed.token!);
      expectEq('recipient delta', (await spendable(other!)) - b0, GIFT);
    });
    await step('Sender gift shows "claimed" (status check)', async () => {
      const gift = (await giftRepository.get(created.gift.id)) as Gift;
      const status = await giftService.checkGiftStatus(gift);
      expectEq('status', status, 'claimed');
      expectEq('stored', (await giftRepository.get(created.gift.id))?.status, 'claimed');
    });

    // 6. Receive: separate wallet sends a gift, the app claims it (claim screen path)
    const incoming = await step('Separate wallet creates a gift link', async () => {
      if ((await spendable(other!)) < GIFT + 5) {
        const quote = await other!.quotes.mint.create({ mintUrl, amount: 100, method: 'bolt11' });
        const op = await other!.ops.mint.prepare({ quote, amount: 100 });
        await waitForMint(other!, op.id);
      }
      const p = await prepareGiftSend(other!, mintUrl, GIFT);
      const { token } = await other!.ops.send.execute(p.operationId);
      const linkId = `inc${Date.now().toString(36)}`;
      return buildGiftUrl(linkId, {
        token: other!.wallet.encodeToken(token, { removeDleq: true }),
        presentation: { theme: 'thank_you', senderName: 'Aisha', message: 'Thank you!' },
        giftAmount: GIFT,
      });
    });
    await step(`App claims incoming gift (+${GIFT} exactly)`, async () => {
      const link = parseGiftUrl(incoming)!;
      const b0 = await balance();
      const prep = await claimService.prepareClaim(link.token!);
      const res = await claimService.claimGift(link.giftId, prep, link.presentation);
      expectEq('received', res.received, GIFT);
      expectEq('balance delta', (await balance()) - b0, GIFT);
      expectEq('local row', (await claimService.getLocalClaim(link.giftId))?.status, 'claimed');
    });
    await step(
      'Re-opening the same link cannot claim twice',
      async () => {
        const link = parseGiftUrl(incoming)!;
        try {
          const prep = await claimService.prepareClaim(link.token!);
          await claimService.claimGift(link.giftId, prep, link.presentation);
        } catch (err) {
          if (err instanceof NutDropError && err.kind === 'already_spent') return err.message;
          throw err;
        }
        throw new Error('second claim succeeded');
      },
      (m) => m,
    );

    // 6b. Code-locked private gift: wrong answer refused, right answer unlocks, exact amount claimed
    const lockedUrl = await step(
      'Create a locked gift (private, with hint)',
      async () => {
        const p = await sendService.prepare(mintUrl, GIFT);
        const { gift, url } = await giftService.createGift(
          p,
          { theme: 'blessing', senderName: 'Yunus', message: 'For the one who remembers.' },
          { delivery: 'link', lock: { answer: 'Lagos Island', hint: 'Where did we first meet?', mode: 'private' } },
        );
        const link = parseGiftUrl(url)!;
        if (link.token) throw new Error('locked link must not contain the token');
        if (!gift.lock || gift.lock.h !== 'Where did we first meet?') throw new Error('lock not stored with hint');
        const again = parseGiftUrl(await giftService.getShareUrl((await giftRepository.get(gift.id))!))!;
        if (again.lock?.c !== link.lock?.c) throw new Error('share-again link differs');
        return url;
      },
      () => 'link holds ciphertext only; share-again rebuilt from storage',
    );
    await step(
      'Wrong answer is refused (on-device scrypt timing)',
      async () => {
        const t0 = Date.now();
        const tok = await unlockToken(parseGiftUrl(lockedUrl)!.lock!, 'Abuja');
        if (tok !== null) throw new Error('wrong answer unlocked the gift');
        return Date.now() - t0;
      },
      (ms) => `refused in ${ms}ms`,
    );
    await step(
      `Right answer unlocks; separate wallet nets exactly ${GIFT}`,
      async () => {
        const t0 = Date.now();
        const tok = await unlockToken(parseGiftUrl(lockedUrl)!.lock!, '  lagos island ');
        if (!tok) throw new Error('right answer did not unlock');
        const unlockMs = Date.now() - t0;
        const b0 = await spendable(other!);
        await receiveResilient(other!, tok);
        expectEq('recipient delta', (await spendable(other!)) - b0, GIFT);
        return unlockMs;
      },
      (ms) => `unlocked in ${ms}ms, claimed`,
    );

    // 6c. Giveaway: first correct answer wins, second correct answer finds it claimed
    await step(
      'Giveaway: first correct answer wins, second is told it is gone',
      async () => {
        const p = await sendService.prepare(mintUrl, 10);
        const { url, gift: giveaway } = await giftService.createGift(
          p,
          { theme: 'celebration', message: 'First to answer wins!' },
          { delivery: 'giveaway', lock: { answer: 'blue whale', hint: 'Largest animal ever', mode: 'giveaway' } },
        );
        const lock = parseGiftUrl(url)!.lock!;
        if (lock.m !== 'giveaway') throw new Error('mode not giveaway');
        const winnerToken = await unlockToken(lock, 'Blue Whale');
        const latecomerToken = await unlockToken(lock, 'blue whale');
        if (!winnerToken || !latecomerToken) throw new Error('correct answers did not unlock');
        await receiveResilient(other!, winnerToken);
        // The sender sees the giveaway as claimed (used up), with no claimant identity.
        expectEq(
          'giveaway status',
          await giftService.checkGiftStatus((await giftRepository.get(giveaway.id))!),
          'claimed',
        );
        const latecomer = await createCocoManager({
          dbName: 'selftest-latecomer.db',
          seedGetter: await testSeed('latecomer'),
        });
        try {
          await latecomer.mint.addMint(mintUrl, { trusted: true });
          const r = await latecomer.ops.receive.prepare({ token: latecomerToken });
          await latecomer.ops.receive.execute(r.id);
          throw new Error('second winner was paid too');
        } catch (err) {
          if ((err as Error).message === 'second winner was paid too') throw err;
          return 'sender sees it claimed; second claimant rejected';
        } finally {
          await latecomer.dispose().catch(() => {});
        }
      },
      (m) => m,
    );

    // 6d. Fundraiser: app organizes; a separate wallet and the app itself donate (P2PK-locked); app collects
    const fund = await step(
      'Create a fundraiser (server mailbox + seed-derived P2PK key)',
      () =>
        fundraiserService.create({
          title: 'Self-test water well',
          story: 'On-device fundraiser check.',
          organizer: 'NutDrop',
          goal: 1000,
          theme: 'support',
        }),
      (f) => `fundraiser ${f.id.slice(0, 6)}…`,
    );
    await step('Separate wallet donates; it cannot spend its own locked donation', async () => {
      if ((await spendable(other!)) < GIFT + 5) {
        const quote = await other!.quotes.mint.create({ mintUrl, amount: 100, method: 'bolt11' });
        const op = await other!.ops.mint.prepare({ quote, amount: 100 });
        await waitForMint(other!, op.id);
      }
      const p = await prepareGiftSend(other!, mintUrl, GIFT, fund.pubkey);
      const { token } = await other!.ops.send.execute(p.operationId);
      const encoded = other!.wallet.encodeToken(token, { removeDleq: true });
      try {
        const r = await other!.ops.receive.prepare({ token: encoded });
        await other!.ops.receive.execute(r.id);
        throw new Error('donor redeemed a donation locked to the organizer');
      } catch (err) {
        if ((err as Error).message.startsWith('donor redeemed')) throw err;
      }
      await fundraiserApi.donate(fund.id, { token: encoded, amount: GIFT, name: 'Aisha', anonymous: false });
    });
    await step('App donates through the donate screen path', async () => {
      const pub = await fundraiserService.get(fund.id);
      const p = await fundraiserService.prepareDonation(pub, GIFT);
      const res = await fundraiserService.donate(pub, p, { anonymous: true, message: 'Keep going' });
      if (!res.delivered) throw new Error(res.error ?? 'not delivered');
      expectEq('gift status', (await giftRepository.get(res.gift.id))?.status, 'shared');
    });
    await step(`Public page shows ${2 * GIFT} sats from 2 donors (no tokens)`, async () => {
      const pub = await fundraiserService.get(fund.id);
      expectEq('raised', pub.raised, 2 * GIFT);
      expectEq('donors', pub.donors, 2);
      if (JSON.stringify(pub).includes('cashu')) throw new Error('public view leaked a token');
    });
    await step(
      `Organizer collects both donations (+${2 * GIFT} exactly)`,
      async () => {
        const b0 = await balance();
        const res = await fundraiserService.collect(fund.id);
        expectEq('count', res.count, 2);
        expectEq('amount', res.amount, 2 * GIFT);
        expectEq('balance delta', (await balance()) - b0, 2 * GIFT);
        const again = await fundraiserService.collect(fund.id);
        expectEq('second collect', again.count, 0);
        return (await fundraiserService.getOwned(fund.id))?.collected;
      },
      (c) => `collected ${c} sats; inbox empty after ack`,
    );

    // 7. Take back an unclaimed gift
    await step(
      'Take back an unclaimed gift',
      async () => {
        const p = await sendService.prepare(mintUrl, 10);
        const { gift } = await giftService.createGift(p, { theme: 'surprise' });
        const b0 = await balance();
        await giftService.reclaimGift(gift);
        expectEq('status', (await giftRepository.get(gift.id))?.status, 'reclaimed');
        const regained = (await balance()) - b0;
        if (regained < 10) throw new Error(`only regained ${regained}`);
        return regained;
      },
      (r) => `regained ${r} sats (token value minus reclaim fee)`,
    );

    // 8. Cancel before confirming releases the reservation
    await step('Backing out of confirm releases reserved sats', async () => {
      const b0 = await balance();
      const p = await sendService.prepare(mintUrl, 5);
      await sendService.cancel(p.operationId);
      expectEq('balance', await balance(), b0);
    });

    await step(
      'Gift history lists sent + received',
      async () => {
        await useAppStore.getState().refreshGifts();
        const gifts = useAppStore.getState().gifts;
        if (!gifts.some((g) => g.direction === 'sent') || !gifts.some((g) => g.direction === 'received'))
          throw new Error('history missing a direction');
        return gifts.length;
      },
      (n) => `${n} gifts`,
    );

    report({ step: 'APP FLOW: ALL CHECKS PASSED', status: 'ok' });
    return true;
  } catch {
    report({ step: 'App flow stopped at the failure above', status: 'fail' });
    return false;
  } finally {
    await other?.dispose().catch(() => {});
  }
}
