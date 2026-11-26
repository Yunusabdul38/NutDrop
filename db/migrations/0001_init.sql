-- NutDrop server schema: fundraisers, their donation mailbox, and shared rate limits.

CREATE TABLE fundraisers (
  id          text PRIMARY KEY,
  title       text NOT NULL,
  story       text NOT NULL DEFAULT '',
  organizer   text NOT NULL DEFAULT '',
  theme       text NOT NULL,
  goal        bigint,
  pubkey      text NOT NULL,            -- organiser's P2PK public key (donations are locked to it)
  owner_hash  text NOT NULL,            -- sha256 of the owner secret; the secret itself never leaves the phone
  created_at  bigint NOT NULL
);

CREATE TABLE donations (
  id             text PRIMARY KEY,
  fundraiser_id  text NOT NULL REFERENCES fundraisers(id) ON DELETE CASCADE,
  token          text,                  -- P2PK-locked token; NULL once the organiser collected it
  token_hash     text NOT NULL,
  amount         bigint NOT NULL,
  name           text NOT NULL DEFAULT '',
  message        text NOT NULL DEFAULT '',
  at             bigint NOT NULL,
  collected      boolean NOT NULL DEFAULT false,
  UNIQUE (fundraiser_id, token_hash)
);
CREATE INDEX donations_fundraiser_at ON donations (fundraiser_id, at);

-- Rate limits shared by every serverless instance (in-memory counters are per instance).
CREATE TABLE rate_hits (
  key  text NOT NULL,
  at   bigint NOT NULL
);
CREATE INDEX rate_hits_key_at ON rate_hits (key, at);
