ALTER TABLE "public"."broadcaster"
  ADD COLUMN "username" text;

ALTER TABLE "public"."broadcaster"
  ADD CONSTRAINT "broadcaster_twitch_id_key" UNIQUE (twitch_id);

ALTER TABLE "public"."assets"
  ADD CONSTRAINT "assets_broadcaster_id_fkey" FOREIGN KEY (broadcaster_id) REFERENCES public.broadcaster(twitch_id);
