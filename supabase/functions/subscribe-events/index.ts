import { withSupabase } from "npm:@supabase/server@^1";
const TWITCH_CLIENT_ID = Deno.env.get("TWITCH_CLIENT_ID");
const TWITCH_CLIENT_SECRET = Deno.env.get("TWITCH_CLIENT_SECRET");
const EVENTSUB_SECRET = Deno.env.get("TWITCH_EVENTSUB_SECRET");
const CALLBACK_URL = Deno.env.get("TWITCH_WEBHOOK_CALLBACK_URL");
let cachedAppToken: { expiresAt: any; token: any } | null = null;
async function getAppAccessToken() {
	if (cachedAppToken && cachedAppToken.expiresAt > Date.now()) {
		return cachedAppToken.token;
	}

	if (!(TWITCH_CLIENT_ID && TWITCH_CLIENT_SECRET)) {
		return Response.json(
			{
				error: "Server misconfigured",
			},
			{ status: 500 },
		);
	}

	const res = await fetch("https://id.twitch.tv/oauth2/token", {
		method: "POST",
		headers: {
			"Content-Type": "application/x-www-form-urlencoded",
		},
		body: new URLSearchParams({
			client_id: TWITCH_CLIENT_ID,
			client_secret: TWITCH_CLIENT_SECRET,
			grant_type: "client_credentials",
		}),
	});
	const data = await res.json();
	if (!res.ok) {
		throw new Error(
			`Failed to get app access token: ${JSON.stringify(data)}`,
		);
	}
	cachedAppToken = {
		token: data.access_token,
		expiresAt: Date.now() + (data.expires_in - 60) * 1000,
	};
	return cachedAppToken.token;
}
function buildSubscription(broadcasterId: string, rewardId: string) {
	return {
		type: "channel.channel_points_custom_reward_redemption.add",
		version: "1",
		condition: {
			broadcaster_user_id: broadcasterId,
      reward_id: rewardId
		},
	};
}
async function createSubscription(
	appToken: any,
	sub: { type: any; version: any; condition: any },
) {
	if (!TWITCH_CLIENT_ID) {
		return Response.json(
			{
				error: "Server misconfigured",
			},
			{ status: 500 },
		);
	}
	const res = await fetch(
		"https://api.twitch.tv/helix/eventsub/subscriptions",
		{
			method: "POST",
			headers: {
				"Client-Id": TWITCH_CLIENT_ID,
				Authorization: `Bearer ${appToken}`,
				"Content-Type": "application/json",
			},
			body: JSON.stringify({
				type: sub.type,
				version: sub.version,
				condition: sub.condition,
				transport: {
					method: "webhook",
					callback: CALLBACK_URL,
					secret: EVENTSUB_SECRET,
				},
			}),
		},
	);
	const body = await res.json();
	if (res.status === 409) {
		return {
			type: sub.type,
			status: "already_subscribed",
		};
	}
	if (!res.ok) {
		return {
			type: sub.type,
			status: "error",
			http_status: res.status,
			body,
		};
	}
	return {
		type: sub.type,
		status: "created",
		body,
	};
}

async function getSubscriptionId(ctx: any) {
	const { data, error } = await ctx.supabase
		.from("broadcaster")
		.select("user_id, subscription_id")
		.single();

	if (error) {
		console.error(
			"Error getting subscription from broadcaster table ",
			error,
		);
		// should retunr a 500
	}
	const id = data.subscription_id;

	return id;
}

async function updateSubscriptionId(
	ctx: any,
	userId: string,
	subscriptionId: string,
) {
	// update the broadcaster table
	const { data, error } = await ctx.supabase
		.from("broadcaster")
		.update({ subscription_id: subscriptionId })
		.eq("user_id", userId);

	if (error) {
		console.error(
			"Error updating subscription for broadcaster table ",
			error,
		);
    return false;
		// should retunr a 500
	}
  return true;
}

async function deleteTwitchSubscription(appToken: string, subscriptionId: string) {
	if (!TWITCH_CLIENT_ID) {
		return Response.json(
			{
				error: "Server misconfigured",
			},
			{ status: 500 },
		);
	}

	const res = await fetch(
		`https://api.twitch.tv/helix/eventsub/subscriptions?id=${subscriptionId}`,
		{
			method: "DELETE",
			headers: {
				"Client-Id": TWITCH_CLIENT_ID,
				Authorization: `Bearer ${appToken}`,
				"Content-Type": "application/json",
			},
		},
	);
	if (res.status === 404) {
		return {
			status: "subscription_not_found",
		};
	}
	if (!res.ok) {
		return {
			status: "error",
			http_status: res.status,
		};
	}
	return {
		status: "deleted",
	};
}

export default {
	fetch: withSupabase(
		{
			auth: "user",
		},
		async (req, ctx) => {
			const { data: userData, error: userError } =
				await ctx.supabase.auth.getUser();
			if (userError || !userData.user) {
				return Response.json(
					{
						error: "Not authenticated",
					},
					{
						status: 401,
					},
				);
			}
			const broadcasterUserId = userData.user.user_metadata.provider_id;
			if (!broadcasterUserId) {
				return Response.json(
					{
						error: "No Twitch provider_id on this account",
					},
					{
						status: 400,
					},
				);
			}
			try {
        const { rewardId } = await req.json();

        console.log(rewardId);

				const appToken = await getAppAccessToken();
				const result = await createSubscription(
					appToken,
					buildSubscription(broadcasterUserId, rewardId),
				);
        const oldSubscriptionId = await getSubscriptionId(ctx);
				const newSubscriptionId = result.body.data[0].id;

        // update with new one
        const updateResult = await updateSubscriptionId(ctx, userData.user.id, newSubscriptionId)
        if (updateResult) {
          if (oldSubscriptionId) {
            deleteTwitchSubscription(appToken, oldSubscriptionId)
          }
        }
				return Response.json({
					result,
				});
			} catch (err) {
				console.error(err);
				return Response.json(
					{
						error: String(err),
					},
					{
						status: 500,
					},
				);
			}
		},
	),
};
