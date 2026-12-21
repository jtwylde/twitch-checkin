import type { User } from "@supabase/supabase-js";

export const extractUserData = (user: User) => {
	return {
		username: user.user_metadata.name,
		twitch_id: user.user_metadata.provider_id,
		avatar: user.user_metadata.avatar_url,
		user_id: user.id,
	};
};
