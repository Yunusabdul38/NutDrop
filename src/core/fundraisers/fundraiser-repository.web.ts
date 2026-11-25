import type { OwnedFundraiser } from './fundraiser-repository';

export type { OwnedFundraiser };

/** Web has no wallet, so it never owns fundraisers. */
export const fundraiserRepository = {
  async add(_f: OwnedFundraiser) {},
  async list(): Promise<OwnedFundraiser[]> {
    return [];
  },
  async get(_id: string): Promise<OwnedFundraiser | null> {
    return null;
  },
  async addCollected(_id: string, _sats: number) {},
};
