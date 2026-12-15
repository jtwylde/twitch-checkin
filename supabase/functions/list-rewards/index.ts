import { withSupabase } from "npm:@supabase/server@^1";
const TWITCH_CLIENT_ID = Deno.env.get("TWITCH_CLIENT_ID");
export default {
	fetch: withSupabase(
		{
			auth: "user",
		},
		async (
			req: {
				json: () =>
					| PromiseLike<{ twitch_user_token: any }>
					| { twitch_user_token: any };
			},
			ctx: {
				supabase: {
					auth: {
						getUser: () =>
							| PromiseLike<{ data: any; error: any }>
							| { data: any; error: any };
					};
				};
			},
		) => {
			if (!TWITCH_CLIENT_ID) {
				return Response.json(
					{
						error: "Missing Client ID",
					},
					{ status: 500 },
				);
			}
			const { data: userData, error } = await ctx.supabase.auth.getUser();

			if (error || !userData.user) {
				return Response.json(
					{
						error: "Not authenticated",
					},
					{
						status: 401,
					},
				);
			}

			const { twitch_user_token } = await req.json();
			if (!twitch_user_token) {
				return Response.json(
					{
						error: "Missing twitch_user_token",
					},
					{
						status: 400,
					},
				);
			}
			const broadcasterUserId = userData.user.user_metadata.provider_id;
			const res = await fetch(
				`https://api.twitch.tv/helix/channel_points/custom_rewards?broadcaster_id=${broadcasterUserId}`,
				{
					headers: {
						"Client-Id": TWITCH_CLIENT_ID,
						Authorization: `Bearer ${twitch_user_token}`,
					},
				},
			);
			const body = await res.json();
			if (!res.ok) {
				return Response.json(
					{
						error: body,
					},
					{
						status: res.status,
					},
				);
			}

			const rewards = body.data.map((r: { id: any; title: any }) => ({
				id: r.id,
				title: r.title,
			}));
			console.log(body);
			return Response.json({
				rewards,
			});
		},
	),
};
