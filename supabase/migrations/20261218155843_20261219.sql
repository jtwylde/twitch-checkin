SET local check_function_bodies = off;

ALTER TABLE "public"."broadcaster"
  DROP CONSTRAINT "broadcaster_user_id_fkey";

CREATE TABLE "public"."assets_approval" (
  "user_id"             uuid    NOT NULL DEFAULT gen_random_uuid(),
  "broadcaster_user_id" uuid    DEFAULT gen_random_uuid(),
  "broadcaster_id"      text,
  "approved"            boolean DEFAULT false,
  "assets_id"           uuid    NOT NULL,
  CONSTRAINT "assets_approval_assets_id_key" UNIQUE (assets_id),
  CONSTRAINT "assets_approval_pkey" PRIMARY KEY (user_id)
);

ALTER TABLE "public"."assets_approval"
  ENABLE ROW LEVEL SECURITY;

CREATE TABLE "public"."viewer" (
  "username" text,
  "avatar"   text,
  "user_id"  uuid NOT NULL DEFAULT auth.uid(),
  CONSTRAINT "viewer_pkey" PRIMARY KEY (user_id)
);

ALTER TABLE "public"."viewer"
  ENABLE ROW LEVEL SECURITY;

ALTER TABLE "public"."assets"
  ADD COLUMN "assets_id" uuid NOT NULL DEFAULT gen_random_uuid();

CREATE OR REPLACE FUNCTION public."add-approval"()
  RETURNS TRIGGER
  LANGUAGE plpgsql
  AS $function$BEGIN
INSERT INTO assets_approval (assets_id, user_id, broadcaster_id, broadcaster_user_id) VALUES (NEW.assets_id, NEW.user_id, NEW.broadcaster_id, (select user_id from broadcaster where broadcaster.twitch_id = NEW.broadcaster_id));
RETURN NEW;
END;$function$;

REVOKE ALL ON FUNCTION "public"."add-approval"() FROM "anon", "authenticated", "service_role";

CREATE OR REPLACE FUNCTION public."update-approval"()
  RETURNS TRIGGER
  LANGUAGE plpgsql
  AS $function$BEGIN

UPDATE assets_approval SET approved = false WHERE user_id = NEW.user_id AND broadcaster_id = NEW.broadcaster_id;
RETURN NEW;
END;$function$;

REVOKE ALL ON FUNCTION "public"."update-approval"() FROM "anon", "authenticated", "service_role";

ALTER TABLE "public"."assets"
  ADD CONSTRAINT "assets_assets_id_key" UNIQUE (assets_id);

ALTER TABLE "public"."assets_approval"
  ADD CONSTRAINT "assets_approval_assets_id_fkey" FOREIGN KEY (assets_id) REFERENCES public.assets(assets_id);

ALTER TABLE "public"."assets_approval"
  ADD CONSTRAINT "assets_approval_broadcaster_id_fkey" FOREIGN KEY (broadcaster_id) REFERENCES public.broadcaster(twitch_id);

ALTER TABLE "public"."assets_approval"
  ADD CONSTRAINT "assets_approval_broadcaster_user_id_fkey" FOREIGN KEY (broadcaster_user_id) REFERENCES public.broadcaster(user_id);

CREATE TRIGGER "add-approval"
  AFTER INSERT ON public.assets
  FOR EACH ROW
  EXECUTE FUNCTION public."add-approval"();

CREATE TRIGGER "update-approval"
  AFTER UPDATE ON public.assets
  FOR EACH ROW
  EXECUTE FUNCTION public."update-approval"();

CREATE POLICY "Enable broadcasters to view their users data" ON "public"."assets_approval"
  FOR SELECT
  TO "authenticated"
  USING ((( SELECT auth.uid() AS uid) = broadcaster_user_id));

CREATE POLICY "Enable insert for users based on user_id" ON "public"."assets_approval"
  FOR INSERT
  TO PUBLIC
  WITH CHECK ((( SELECT auth.uid() AS uid) = user_id));

CREATE POLICY "Enable update for users based on broadcaster_id" ON "public"."assets_approval"
  FOR UPDATE
  TO PUBLIC
  USING ((( SELECT auth.uid() AS uid) = broadcaster_user_id));

CREATE POLICY "Enable users to view their own data only" ON "public"."assets_approval"
  FOR SELECT
  TO "authenticated"
  USING ((( SELECT auth.uid() AS uid) = user_id));

GRANT EXECUTE ON FUNCTION "public"."add-approval"() TO PUBLIC;

REVOKE ALL ON FUNCTION "public"."add-approval"() FROM "postgres";

GRANT EXECUTE ON FUNCTION "public"."add-approval"() TO "postgres";

GRANT EXECUTE ON FUNCTION "public"."update-approval"() TO PUBLIC;

REVOKE ALL ON FUNCTION "public"."update-approval"() FROM "postgres";

GRANT EXECUTE ON FUNCTION "public"."update-approval"() TO "postgres";

REVOKE ALL ON TABLE "public"."assets_approval" FROM "anon";

GRANT MAINTAIN, REFERENCES, TRIGGER, TRUNCATE ON TABLE "public"."assets_approval" TO "anon";

REVOKE ALL ON TABLE "public"."assets_approval" FROM "authenticated";

GRANT MAINTAIN, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE ON TABLE "public"."assets_approval" TO "authenticated";

REVOKE ALL ON TABLE "public"."assets_approval" FROM "postgres";

GRANT DELETE, INSERT, MAINTAIN, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE ON TABLE "public"."assets_approval" TO "postgres";

REVOKE ALL ON TABLE "public"."assets_approval" FROM "service_role";

GRANT MAINTAIN, REFERENCES, TRIGGER, TRUNCATE ON TABLE "public"."assets_approval" TO "service_role";

REVOKE ALL ON TABLE "public"."viewer" FROM "anon";

GRANT MAINTAIN, REFERENCES, TRIGGER, TRUNCATE ON TABLE "public"."viewer" TO "anon";

REVOKE ALL ON TABLE "public"."viewer" FROM "authenticated";

GRANT MAINTAIN, REFERENCES, SELECT, TRIGGER, TRUNCATE ON TABLE "public"."viewer" TO "authenticated";

REVOKE ALL ON TABLE "public"."viewer" FROM "postgres";

GRANT DELETE, INSERT, MAINTAIN, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE ON TABLE "public"."viewer" TO "postgres";

REVOKE ALL ON TABLE "public"."viewer" FROM "service_role";

GRANT MAINTAIN, REFERENCES, TRIGGER, TRUNCATE ON TABLE "public"."viewer" TO "service_role";

ALTER TABLE "public"."assets_approval"
  ADD CONSTRAINT "assets_approval_user_id_fkey1" FOREIGN KEY (user_id) REFERENCES public.viewer(user_id);

ALTER TABLE "public"."viewer"
  ADD CONSTRAINT "viewer_user_id_fkey" FOREIGN KEY (user_id) REFERENCES auth.users(id);

CREATE POLICY "Enable broadcasters to read viewer data" ON "public"."viewer"
  FOR SELECT
  TO "authenticated"
  USING ((EXISTS ( SELECT 1
   FROM public.assets_approval
  WHERE (viewer.user_id = ( SELECT assets_approval_1.user_id
           FROM public.assets_approval assets_approval_1
          WHERE (assets_approval_1.broadcaster_user_id = auth.uid()))))));

CREATE POLICY "Enable users to view their own data only" ON "public"."viewer"
  FOR SELECT
  TO "authenticated"
  USING ((( SELECT auth.uid() AS uid) = user_id));
