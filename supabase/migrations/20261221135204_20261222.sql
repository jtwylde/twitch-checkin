SET local check_function_bodies = off;

ALTER PUBLICATION "supabase_realtime" DROP TABLE "public"."assets";

DROP POLICY "Enable broadcasters to read viewer data" ON "public"."viewer";

ALTER TABLE "public"."assets"
  DROP CONSTRAINT "assets_broadcaster_id_fkey";

ALTER TABLE "public"."assets"
  DROP CONSTRAINT "assets_user_id_fkey";

ALTER TABLE "public"."assets_approval"
  DROP CONSTRAINT "assets_approval_assets_id_fkey";

ALTER TABLE "public"."assets_approval"
  DROP CONSTRAINT "assets_approval_broadcaster_id_fkey";

ALTER TABLE "public"."assets_approval"
  DROP CONSTRAINT "assets_approval_broadcaster_user_id_fkey";

ALTER TABLE "public"."assets_approval"
  DROP CONSTRAINT "assets_approval_user_id_fkey1";

ALTER TABLE "public"."viewer"
  DROP CONSTRAINT "viewer_user_id_fkey";

DROP TABLE "public"."assets_approval";

DROP TABLE "public"."assets";

DROP FUNCTION "public"."add-approval"();

DROP FUNCTION "public"."update-approval"();

DROP TABLE "public"."broadcaster";

DROP TABLE "public"."viewer";

CREATE TABLE "public"."checkin_asset" (
  "user_id"               uuid    NOT NULL,
  "twitch_id"             text    NOT NULL,
  "broadcaster_twitch_id" text    NOT NULL,
  "image_url"             text    NOT NULL,
  "audio_url"             text    NOT NULL,
  "approval"              boolean NOT NULL DEFAULT false,
  CONSTRAINT "checkin_asset_pkey" PRIMARY KEY (twitch_id, broadcaster_twitch_id)
);

ALTER TABLE "public"."checkin_asset"
  ENABLE ROW LEVEL SECURITY;

CREATE TABLE "public"."checkin_user" (
  "user_id"         uuid    NOT NULL,
  "twitch_id"       text    NOT NULL,
  "username"        text    NOT NULL,
  "avatar"          text    NOT NULL,
  "is_broadcaster"  boolean NOT NULL DEFAULT false,
  "subscription_id" text,
  "reward_id"       text,
  CONSTRAINT "checkin_user_pkey" PRIMARY KEY (user_id),
  CONSTRAINT "checkin_user_twitch_id_key" UNIQUE (twitch_id)
);

ALTER TABLE "public"."checkin_user"
  ENABLE ROW LEVEL SECURITY;

CREATE OR REPLACE FUNCTION public.create_user_data()
  RETURNS TRIGGER
  LANGUAGE plpgsql
  SECURITY DEFINER
  SET search_path TO ''
  AS $function$DECLARE
    avatar TEXT;
    username TEXT;
    twitch_id TEXT;
BEGIN
    avatar := NEW.raw_user_meta_data->>'avatar_url';
    username := NEW.raw_user_meta_data->>'name';
    twitch_id := NEW.raw_user_meta_data->>'provider_id';

    INSERT INTO public.checkin_user (user_id, twitch_id, username, avatar)
    VALUES (NEW.id, twitch_id, username, avatar)
    ON CONFLICT (user_id)
    DO UPDATE SET
        twitch_id = EXCLUDED.twitch_id,
        username = EXCLUDED.username,
        avatar = EXCLUDED.avatar;

    RETURN NEW;
END;$function$;

REVOKE ALL ON FUNCTION "public"."create_user_data"() FROM "anon", "authenticated", "service_role";

CREATE OR REPLACE FUNCTION public.set_approval_false()
  RETURNS TRIGGER
  LANGUAGE plpgsql
  AS $function$BEGIN
    IF auth.role() = 'service_role' THEN
        RETURN NEW;
    END IF;
    NEW.approval = false;
    RETURN NEW;
END;$function$;

REVOKE ALL ON FUNCTION "public"."set_approval_false"() FROM "anon", "authenticated", "service_role";

ALTER TABLE "public"."checkin_asset"
  ADD CONSTRAINT "fk_user_id" FOREIGN KEY (user_id) REFERENCES public.checkin_user(user_id) ON DELETE CASCADE;

ALTER TABLE "public"."checkin_asset"
  ADD CONSTRAINT "broadcaster_twitch_id" FOREIGN KEY (broadcaster_twitch_id) REFERENCES public.checkin_user(twitch_id) ON DELETE CASCADE;

ALTER TABLE "public"."checkin_asset"
  ADD CONSTRAINT "fk_twitch_id" FOREIGN KEY (twitch_id) REFERENCES public.checkin_user(twitch_id) ON DELETE CASCADE;

ALTER TABLE "public"."checkin_user"
  ADD CONSTRAINT "fk_user_id" FOREIGN KEY (user_id) REFERENCES auth.users(id) ON DELETE CASCADE;

CREATE TRIGGER user_to_checkin_user
  AFTER INSERT OR UPDATE ON auth.users
  FOR EACH ROW
  EXECUTE FUNCTION public.create_user_data();

CREATE TRIGGER unapprove_assets
  BEFORE UPDATE ON public.checkin_asset
  FOR EACH ROW
  EXECUTE FUNCTION public.set_approval_false();

CREATE POLICY "Enable read access for all users" ON "public"."checkin_asset"
  FOR SELECT
  TO PUBLIC
  USING (true);

CREATE POLICY "Users can insert their own records" ON "public"."checkin_user"
  FOR INSERT
  TO "authenticated"
  WITH CHECK ((auth.uid() = user_id));

CREATE POLICY "Users can update their own records" ON "public"."checkin_user"
  FOR UPDATE
  TO "authenticated"
  USING ((auth.uid() = user_id))
  WITH CHECK ((auth.uid() = user_id));

CREATE POLICY "Users can view their own records" ON "public"."checkin_user"
  FOR SELECT
  TO "authenticated"
  USING ((auth.uid() = user_id));

GRANT EXECUTE ON FUNCTION "public"."create_user_data"() TO PUBLIC;

REVOKE ALL ON FUNCTION "public"."create_user_data"() FROM "postgres";

GRANT EXECUTE ON FUNCTION "public"."create_user_data"() TO "postgres";

GRANT EXECUTE ON FUNCTION "public"."set_approval_false"() TO PUBLIC;

REVOKE ALL ON FUNCTION "public"."set_approval_false"() FROM "postgres";

GRANT EXECUTE ON FUNCTION "public"."set_approval_false"() TO "postgres";

REVOKE ALL ON TABLE "public"."checkin_asset" FROM "anon";

GRANT MAINTAIN, REFERENCES, SELECT, TRIGGER, TRUNCATE ON TABLE "public"."checkin_asset" TO "anon";

REVOKE ALL ON TABLE "public"."checkin_asset" FROM "authenticated";

GRANT INSERT, MAINTAIN, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE ON TABLE "public"."checkin_asset" TO "authenticated";

REVOKE ALL ON TABLE "public"."checkin_asset" FROM "postgres";

GRANT DELETE, INSERT, MAINTAIN, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE ON TABLE "public"."checkin_asset" TO "postgres";

REVOKE ALL ON TABLE "public"."checkin_asset" FROM "service_role";

GRANT MAINTAIN, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE ON TABLE "public"."checkin_asset" TO "service_role";

REVOKE ALL ON TABLE "public"."checkin_user" FROM "anon";

GRANT MAINTAIN, REFERENCES, TRIGGER, TRUNCATE ON TABLE "public"."checkin_user" TO "anon";

REVOKE ALL ON TABLE "public"."checkin_user" FROM "authenticated";

GRANT INSERT, MAINTAIN, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE ON TABLE "public"."checkin_user" TO "authenticated";

REVOKE ALL ON TABLE "public"."checkin_user" FROM "postgres";

GRANT DELETE, INSERT, MAINTAIN, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE ON TABLE "public"."checkin_user" TO "postgres";

REVOKE ALL ON TABLE "public"."checkin_user" FROM "service_role";

GRANT MAINTAIN, REFERENCES, TRIGGER, TRUNCATE ON TABLE "public"."checkin_user" TO "service_role";
