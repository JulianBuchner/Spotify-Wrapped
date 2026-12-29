-- Settings of a person (hub user): accent colour and language, on all devices.
CREATE TABLE "UserSetting" (
    "user" TEXT NOT NULL,
    "key" TEXT NOT NULL,
    "value" TEXT NOT NULL,

    PRIMARY KEY ("user", "key")
);

-- When the person logged in to Spotify. The login ends 180 days later and Spotify does not say when.
ALTER TABLE "SpotifyAccount" ADD COLUMN "authorizedAt" DATETIME;

-- The login that was there before this column: connected again on 2026-12-28 at about 20:00 (Vienna).
UPDATE "SpotifyAccount" SET "authorizedAt" = '2026-12-28T19:00:00.000+00:00';
