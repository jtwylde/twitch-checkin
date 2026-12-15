import { createClient } from "jsr:@supabase/supabase-js@2";
const supabaseAdmin = createClient(Deno.env.get("SUPABASE_URL"), Deno.env.get("SUPABASE_SERVICE_ROLE_KEY"));
const EVENTSUB_SECRET = Deno.env.get("TWITCH_EVENTSUB_SECRET");
const MESSAGE_ID_HEADER = "Twitch-Eventsub-Message-Id";
const MESSAGE_TIMESTAMP_HEADER = "Twitch-Eventsub-Message-Timestamp";
const MESSAGE_SIGNATURE_HEADER = "Twitch-Eventsub-Message-Signature";
const MESSAGE_TYPE_HEADER = "Twitch-Eventsub-Message-Type";
async function computeSignature(messageId, timestamp, rawBody) {
  const key = await crypto.subtle.importKey("raw", new TextEncoder().encode(EVENTSUB_SECRET), {
    name: "HMAC",
    hash: "SHA-256"
  }, false, [
    "sign"
  ]);
  const sigBuffer = await crypto.subtle.sign("HMAC", key, new TextEncoder().encode(messageId + timestamp + rawBody));
  const hex = Array.from(new Uint8Array(sigBuffer)).map((b)=>b.toString(16).padStart(2, "0")).join("");
  return `sha256=${hex}`;
}
Deno.serve(async (req)=>{
  if (req.method !== "POST") {
    return new Response("Method not allowed", {
      status: 405
    });
  }
  const rawBody = await req.text();
  const messageId = req.headers.get(MESSAGE_ID_HEADER) ?? "";
  const timestamp = req.headers.get(MESSAGE_TIMESTAMP_HEADER) ?? "";
  const signature = req.headers.get(MESSAGE_SIGNATURE_HEADER) ?? "";
  const messageType = req.headers.get(MESSAGE_TYPE_HEADER) ?? "";
  const expectedSignature = await computeSignature(messageId, timestamp, rawBody);
  if (expectedSignature !== signature) {
    console.error("Signature mismatch — rejecting request");
    return new Response("Invalid signature", {
      status: 403
    });
  }
  const payload = JSON.parse(rawBody);
  if (messageType === "webhook_callback_verification") {
    console.log("Responding to verification challenge");
    return new Response(payload.challenge, {
      status: 200,
      headers: {
        "Content-Type": "text/plain"
      }
    });
  }
  if (messageType === "revocation") {
    console.log("Subscription revoked:", payload.subscription);
    return new Response(null, {
      status: 204
    });
  }
  if (messageType === "notification") {
    const { subscription, event } = payload;
    if (subscription.type === "channel.channel_points_custom_reward_redemption.add") {
      console.log("Redemption received:", {
        user_name: event.user_name,
        user_id: event.user_id,
        reward_title: event.reward.title,
        user_input: event.user_input,
        redeemed_at: event.redeemed_at
      });
      const { error: insertError } = await supabaseAdmin.from("redemption_event").insert({
        twitch_id: event.user_id,
        broadcaster_id: event.broadcaster_user_id
      });
      if (insertError) {
        console.error("Failed to insert redemption event:", insertError);
      }
    } else {
      console.log("Unhandled event type:", subscription.type);
    }
    return new Response(null, {
      status: 204
    });
  }
  console.warn("Unknown message type:", messageType);
  return new Response("Unknown message type", {
    status: 400
  });
});
