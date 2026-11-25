import { router } from 'expo-router';
import { DEFAULT_MINT_URL } from '../../config';
import { devSetGiftLinkUrl } from '../../hooks/useGiftLink';
import { useAppStore } from '../../state/app-store';
import { useDraftStore } from '../../state/draft-store';
import { createCocoManager } from '../cashu/coco-factory';
import { prepareGiftSend } from '../cashu/gift-send';
import { spendable, testSeed, waitForMint } from '../cashu/self-test';
import { sendService } from '../cashu/send-service';
import { walletService } from '../cashu/wallet-service';
import { claimService } from '../gifts/claim-service';
import { buildGiftUrl, parseGiftUrl } from '../gifts/gift-link-service';
import { lockToken } from '../gifts/gift-lock';
import { giftService } from '../gifts/gift-service';
import { hasWallet } from '../security/seed';
import { fundraiserService } from '../fundraisers/fundraiser-service';

/**
 * DEV-ONLY visual tour. Walks every screen with real state and logs
 * `[scenario] at <name>` so an external script can screenshot each one.
 * Uses real Cashu operations on the test mint where a screen needs them.
 */

const wait = (ms: number) => new Promise((r) => setTimeout(r, ms));
const mark = async (name: string, settleMs = 2500, holdMs = 1800) => {
  await wait(settleMs);
  console.log(`[scenario] at ${name}`);
  await wait(holdMs); // time for the screenshot
};

export async function runUiTour(): Promise<void> {
  try {
    const store = useAppStore.getState();
    if (!(await hasWallet())) await store.createNewWallet();
    else await store.boot();
    if ((await walletService.getBalance()).spendable < 400) {
      const t = await walletService.createTopUp(600);
      await t.completed;
    }
    await useAppStore.getState().refreshBalance();

    router.replace('/home');
    await mark('home');

    // ---- Send flow
    useDraftStore.getState().reset();
    useDraftStore.getState().set({ amount: 21 });
    router.push('/send/amount');
    await mark('send-amount');
    useDraftStore.getState().set({ amount: 21, theme: 'birthday' });
    router.push('/send/design');
    await mark('send-design');
    useDraftStore.getState().set({
      recipientName: 'Musa',
      senderName: 'Yunus',
      message: 'Happy birthday! Hope this brings a smile to your face.',
    });
    router.push('/send/personalize');
    await mark('send-personalize');
    useDraftStore.getState().set({
      delivery: 'giveaway',
      lockHint: 'The largest animal that ever lived',
      lockAnswer: 'blue whale',
    });
    router.push('/send/delivery');
    await mark('send-delivery');
    useDraftStore.getState().set({ delivery: 'link', lockAnswer: '', lockHint: '' });
    router.push('/send/preview');
    await mark('send-preview');
    router.push('/send/confirm');
    await mark('send-confirm', 5000); // prepare() runs on mount

    // Leaving confirm releases the reservation; then create the gift for real.
    router.back();
    await wait(1500);
    const d = useDraftStore.getState();
    const prepared = await sendService.prepare(DEFAULT_MINT_URL, d.amount);
    const { gift, url } = await giftService.createGift(prepared, {
      theme: d.theme,
      senderName: d.senderName,
      recipientName: d.recipientName,
      message: d.message,
    });
    useDraftStore.getState().set({ result: { giftId: gift.id, url } });
    await useAppStore.getState().refreshGifts();
    router.push('/send/success');
    await mark('send-success-confetti', 700);
    await mark('send-success', 500);

    router.dismissTo('/gifts');
    await mark('gifts');
    router.push(`/sent/${gift.id}`);
    await mark('sent-detail');
    router.back();
    await wait(800);
    router.navigate('/settings');
    await mark('settings');

    // ---- Giveaway: real locked gift, success screen shows the QR first
    {
      const pg = await sendService.prepare(DEFAULT_MINT_URL, 21);
      const created = await giftService.createGift(
        pg,
        { theme: 'celebration', senderName: 'Yunus', message: 'First to crack it wins!' },
        {
          delivery: 'giveaway',
          lock: { answer: 'blue whale', hint: 'The largest animal that ever lived', mode: 'giveaway' },
        },
      );
      useDraftStore.getState().reset();
      useDraftStore.getState().set({
        amount: 21,
        theme: 'celebration',
        delivery: 'giveaway',
        lockEnabled: true,
        lockHint: 'The largest animal that ever lived',
        result: { giftId: created.gift.id, url: created.url },
      });
      router.push('/send/success');
      await mark('giveaway-success', 2500);
      router.dismissTo('/home');
      await wait(800);
    }

    // ---- Fundraisers: tab, public page, donate, organizer view
    {
      let fund = (await fundraiserService.listOwned()).find((f) => f.title === 'Clean water for Kano');
      if (!fund) {
        fund = await fundraiserService.create({
          title: 'Clean water for Kano',
          story: 'A borehole for a primary school of 400 children. Every sat goes straight to the well.',
          organizer: 'Yunus',
          goal: 2100,
          theme: 'support',
        });
        // A few supporters so the page looks alive (real locked donations).
        const pub = await fundraiserService.get(fund.id);
        for (const d of [
          { name: 'Aisha', message: 'For the kids!', amount: 42 },
          { name: undefined, message: 'Water is life.', amount: 21 },
          { name: 'Musa', message: undefined, amount: 21 },
        ]) {
          const prepared = await fundraiserService.prepareDonation(pub, d.amount);
          await fundraiserService.donate(pub, prepared, { name: d.name, anonymous: !d.name, message: d.message });
        }
      }
      router.navigate('/fundraisers');
      await mark('fundraisers-tab');
      router.push(`/fund/${fund.id}`);
      await mark('fund-public', 3500);
      router.push(`/fund/${fund.id}/donate`);
      await mark('fund-donate', 3000);
      router.back();
      await wait(800);
      router.back();
      await wait(800);
      router.push(`/fundraiser/${fund.id}`);
      await mark('fund-manage', 4000);
      router.back();
      await wait(800);
    }

    // ---- Claim flow: a SEPARATE wallet sends us a gift
    const other = await createCocoManager({ dbName: 'selftest-sender.db', seedGetter: await testSeed('sender') });
    try {
      await other.mint.addMint(DEFAULT_MINT_URL, { trusted: true });
      if ((await spendable(other)) < 40) {
        const quote = await other.quotes.mint.create({ mintUrl: DEFAULT_MINT_URL, amount: 100, method: 'bolt11' });
        const op = await other.ops.mint.prepare({ quote, amount: 100 });
        await waitForMint(other, op.id);
      }
      const p = await prepareGiftSend(other, DEFAULT_MINT_URL, 21);
      const { token } = await other.ops.send.execute(p.operationId);
      const linkId = `tour${Date.now().toString(36)}`;
      const incoming = buildGiftUrl(linkId, {
        token: other.wallet.encodeToken(token, { removeDleq: true }),
        presentation: {
          theme: 'celebration',
          senderName: 'Aisha',
          recipientName: 'Yunus',
          message: 'Congratulations! You earned this.',
        },
        giftAmount: 21,
      });
      devSetGiftLinkUrl(incoming);
      router.push(`/gift/${linkId}`);
      await mark('claim-closed');
      // Open the envelope automatically and capture the animation mid-flight.
      // 5x slow motion: seal 0.5-1.4s, flap 1-3.3s, card 3-6s after the open starts.
      router.setParams({ devSlowMo: '5', devAutoOpen: '100' });
      await mark('envelope-seal', 900, 0);
      await mark('envelope-flap', 1600, 0);
      await mark('envelope-card', 2000, 0);
      await mark('claim-revealed', 3500);
      router.setParams({ devPhase: 'choose' });
      await mark('claim-choose');
      router.setParams({ devPhase: 'external' });
      await mark('claim-external');
      router.setParams({ devPhase: 'trust' });
      await mark('claim-trust');
      // Real claim through the same service the Claim button uses, then show success.
      const link = parseGiftUrl(incoming)!;
      const prep = await claimService.prepareClaim(link.token!);
      const res = await claimService.claimGift(link.giftId, prep, link.presentation);
      console.log(`[scenario] claimed +${res.received} sats`);
      router.setParams({ devPhase: 'success' });
      await mark('claim-success');

      // A code-locked gift from the same separate wallet
      const p2 = await prepareGiftSend(other, DEFAULT_MINT_URL, 21);
      const { token: t2 } = await other.ops.send.execute(p2.operationId);
      const lock = await lockToken(other.wallet.encodeToken(t2, { removeDleq: true }), 'lagos island', {
        mode: 'private',
        hint: 'Where did we first meet?',
      });
      const lockedId = `lock${Date.now().toString(36)}`;
      devSetGiftLinkUrl(
        buildGiftUrl(lockedId, {
          lock,
          presentation: { theme: 'blessing', senderName: 'Aisha', recipientName: 'Yunus', message: 'For you.' },
          giftAmount: 21,
        }),
      );
      router.push(`/gift/${lockedId}`);
      await mark('claim-locked-closed');
      router.setParams({ devPhase: 'locked' });
      await mark('claim-locked');
    } finally {
      devSetGiftLinkUrl(null);
      await other.dispose().catch(() => {});
    }

    router.push('/topup');
    await mark('topup');
    router.back();
    await wait(800);
    router.push('/backup?onboarding=1');
    await mark('backup');
    router.back();
    await wait(800);
    router.push('/welcome');
    await mark('welcome');
    router.replace('/home');
    await mark('home-after');
    console.log('[scenario] done');
  } catch (err) {
    console.log(`[scenario] failed ${(err as Error).name}: ${(err as Error).message?.slice(0, 200)}`);
    console.log('[scenario] done');
  }
}
