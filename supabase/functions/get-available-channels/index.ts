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
			ctx: any,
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

			// 1. get list of followed broadcasters
			const twitch_user_id = userData.user.user_metadata.provider_id;
			let total = 0;
			let pagination;
			let followedBroadcasters: string | any[] = [];

			do {
				let url = `https://api.twitch.tv/helix/channels/followed?user_id=${twitch_user_id}&first=100`;
				if (pagination) {
					url = `${url}&after=${pagination}`;
				}
				const res = await fetch(`${url}`, {
					headers: {
						"Client-Id": TWITCH_CLIENT_ID,
						Authorization: `Bearer ${twitch_user_token}`,
					},
				});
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
				followedBroadcasters = [
					...followedBroadcasters,
					...body.data.map(
						(x: { broadcaster_id: string }) => x.broadcaster_id,
					),
				];
				followedBroadcasters.concat(
					body.data.map(
						(x: { broadcaster_id: string }) => x.broadcaster_id,
					),
				);
				total = body.total;
				pagination = body.pagination.cursor;
			} while (followedBroadcasters.length < total);
			// 2. compare to list of valid broadcasters in db
			const { data: broadcasterData, error: broadcasterError } =
				await ctx.supabase
					.from("broadcaster")
					.select("twitch_id,username,avatar");

			if (broadcasterError) {
				return Response.json(
					{
						error: "error getting broadcasters from database",
					},
					{
						status: 500,
					},
				);
			}
			// merge list and return
			const channels = broadcasterData.filter(
				(item: { twitch_id: string }) =>
					followedBroadcasters.includes(item.twitch_id),
			);

			return Response.json(channels);
		},
	),
};
