import type { SupabaseClient } from "@supabase/supabase-js";

export const setIsBroadcaster = async (
	supabase: SupabaseClient,
	user_id: string,
) => {
	const { error } = await supabase
		.from("checkin_user")
		.update({ is_broadcaster: true })
		.eq("user_id", user_id);

	if (error) throw error;
};

export const getBroadcasterUsers = async (
	supabase: SupabaseClient,
	twitch_id: string,
) => {
	const { data, error } = await supabase
		.from("checkin_asset")
		.select(
			`user_id, twitch_id, image_url, audio_url, broadcaster_twitch_id, approval, checkin_user!fk_user_id (username, avatar)`,
		)
		.eq("broadcaster_twitch_id", twitch_id)
		.overrideTypes<
			{
				user_id: string;
				twitch_id: string;
				broadcaster_twitch_id: string;
				image_url: string;
				audio_url: string;
				checkin_user: {
					avatar: string;
					username: string;
				};
				approval: boolean;
			}[],
			{ merge: false }
		>();
	if (error) throw error;

	return data;
};

export const getTwitchRewards = async (supabase: SupabaseClient) => {
	const { data } = await supabase.auth.getSession();
	const twitchUserToken = data.session?.provider_token;

	if (twitchUserToken) {
		const { data, error } = await supabase.functions.invoke(
			"list-rewards",
			{
				body: { twitch_user_token: twitchUserToken },
			},
		);
		if (error) throw error;

		return data.rewards;
	}
};

export const getAvailableChannels = async (supabase: SupabaseClient) => {
	const { data: sessionData } = await supabase.auth.getSession();
	const twitchUserToken = sessionData.session?.provider_token;

	const { data, error } = await supabase.functions.invoke(
		"get-available-channels",
		{
			body: { twitch_user_token: twitchUserToken },
		},
	);

	if (error) throw error;

	return data;
};

export const approveAssets = async (
	supabase: SupabaseClient,
	twitch_id: string,
) => {
	const { error } = await supabase.functions.invoke("approve-assets", {
		body: { twitch_user_id: twitch_id },
	});
	if (error) throw error;
};

export const updateRewardId = async (
	supabase: SupabaseClient,
	reward_id: string,
	user_id: string,
) => {
	const { error } = await supabase
		.from("broadcaster")
		.update({ reward_id })
		.eq("user_id", user_id);

	if (error) throw error;
};

export const subscribeToWebhook = async (
	supabase: SupabaseClient,
	reward_id: string,
) => {
	const { error } = await supabase.functions.invoke("subscribe-events", {
		body: {
			reward_id,
		},
	});

	if (error) throw error;
};

export const getUserAssets = async (
	supabase: SupabaseClient,
	user_id: string,
) => {
	const map = new Map();
	const { data, error } = await supabase
		.from("checkin_asset")
		.select()
		.eq("user_id", user_id);

	if (error) throw error;

	if (data) {
		for (const row of data) {
			const obj = { img: row.image_url, audio: row.audio_url };
			map.set(row.broadcaster_id, obj);
		}
	}
	return map;
};

export const updateAssets = async (
	supabase: SupabaseClient,
	config: {
		user_id: string;
		image_url: string;
		audio_url: string;
		twitch_id: string;
		broadcaster_id: string;
	},
) => {
	const { error } = await supabase.from("checkin_asset").upsert(
		config,
		{ onConflict: "user_id,broadcaster_id" },
	);

if (error) throw error;
};
