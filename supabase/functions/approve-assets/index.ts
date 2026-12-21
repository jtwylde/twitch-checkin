import { withSupabase } from "npm:@supabase/server@^1";

export default {
	fetch: withSupabase(
		{
			auth: "user",
		},
		async (req: any, ctx: any) => {
			const { data: userData, error } = await ctx.supabase.auth.getUser();

			if (error || !userData.user) {
				return Response.json({
					error: "not authenticated",
					status: 401,
				});
			}

			const { twitch_user_id } = await req.json();

			if (!twitch_user_id) {
				return Response.json({
					error: "missing twitch user id",
					status: 400,
				});
			}

			// ensure broadcaster id is correct
			const { data: twitchIdData, error: twitchIdError } =
				await ctx.supabase
					.from("checkin_user")
					.select("twitch_id")
					.eq("user_id", userData.user.id)
					.single();
					
			if (twitchIdError) {
				console.error(twitchIdError);
				return Response.json({
					error: "error getting users twitch id",
					status: 500,
				});
			}

			const twitchId = twitchIdData.twitch_id;

			// update approval status
			const { error: updateError } =
				await ctx.supabaseAdmin
					.from("checkin_asset")
					.update({ approval: true })
					.eq("twitch_id", twitch_user_id)
					.eq("broadcaster_twitch_id", twitchId);

			if (updateError) {
				console.error(updateError);
				return Response.json({
					error: "error updating approval status",
					status: 500,
				});
			}
			return Response.json({ status: 200 });
		},
	),
};
