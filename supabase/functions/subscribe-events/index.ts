import { withSupabase } from "npm:@supabase/server@^1";
const TWITCH_CLIENT_ID = Deno.env.get("TWITCH_CLIENT_ID");
const TWITCH_CLIENT_SECRET = Deno.env.get("TWITCH_CLIENT_SECRET");
const EVENTSUB_SECRET = Deno.env.get("TWITCH_EVENTSUB_SECRET");
const CALLBACK_URL = Deno.env.get("TWITCH_WEBHOOK_CALLBACK_URL");
let cachedAppToken = null;
async function getAppAccessToken() {
  if (cachedAppToken && cachedAppToken.expiresAt > Date.now()) {
    return cachedAppToken.token;
  }
  const res = await fetch("https://id.twitch.tv/oauth2/token", {
    method: "POST",
    headers: {
      "Content-Type": "application/x-www-form-urlencoded"
    },
    body: new URLSearchParams({
      client_id: TWITCH_CLIENT_ID,
      client_secret: TWITCH_CLIENT_SECRET,
      grant_type: "client_credentials"
    })
  });
  const data = await res.json();
  if (!res.ok) {
    throw new Error(`Failed to get app access token: ${JSON.stringify(data)}`);
  }
  cachedAppToken = {
    token: data.access_token,
    expiresAt: Date.now() + (data.expires_in - 60) * 1000
  };
  return cachedAppToken.token;
}
function buildSubscriptions(broadcasterId) {
  return [
    {
      type: "channel.channel_points_custom_reward_redemption.add",
      version: "1",
      condition: {
        broadcaster_user_id: broadcasterId
      }
    }
  ];
}
async function createSubscription(appToken, sub) {
  const res = await fetch("https://api.twitch.tv/helix/eventsub/subscriptions", {
    method: "POST",
    headers: {
      "Client-Id": TWITCH_CLIENT_ID,
      "Authorization": `Bearer ${appToken}`,
      "Content-Type": "application/json"
    },
    body: JSON.stringify({
      type: sub.type,
      version: sub.version,
      condition: sub.condition,
      transport: {
        method: "webhook",
        callback: CALLBACK_URL,
        secret: EVENTSUB_SECRET
      }
    })
  });
  const body = await res.json();
  if (res.status === 409) {
    return {
      type: sub.type,
      status: "already_subscribed"
    };
  }
  if (!res.ok) {
    return {
      type: sub.type,
      status: "error",
      http_status: res.status,
      body
    };
  }
  return {
    type: sub.type,
    status: "created",
    body
  };
}
export default {
  fetch: withSupabase({
    auth: "user"
  }, async (_req, ctx)=>{
    const { data: userData, error: userError } = await ctx.supabase.auth.getUser();
    if (userError || !userData.user) {
      return Response.json({
        error: "Not authenticated"
      }, {
        status: 401
      });
    }
    const broadcasterUserId = userData.user.user_metadata.provider_id;
    if (!broadcasterUserId) {
      return Response.json({
        error: "No Twitch provider_id on this account"
      }, {
        status: 400
      });
    }
    try {
      const appToken = await getAppAccessToken();
      const subs = buildSubscriptions(broadcasterUserId);
      const results = await Promise.all(subs.map((s)=>createSubscription(appToken, s)));
      return Response.json({
        results
      });
    } catch (err) {
      return Response.json({
        error: String(err)
      }, {
        status: 500
      });
    }
  })
};
