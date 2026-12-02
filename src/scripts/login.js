import { supabase } from "../lib/supabase";

const btn = document.querySelector('.twitch-login');

btn?.addEventListener('click', async () => {
  const { error } = await supabase.auth.signInWithOAuth({
    provider: 'twitch',
    options: {
      redirectTo: `${window.location.origin}/config`
    }
  });

  if (error) {
    console.error('Login failed:', error.message);
  }
});

const adminBtn = document.querySelector('.twitch-login-admin');

adminBtn?.addEventListener('click', async () => {
  const { error } = await supabase.auth.signInWithOAuth({
    provider: 'twitch',
    options: {
        scopes: "user:bot channel:bot",
        redirectTo: `${window.location.origin}/config`
    }
  });

  if (error) {
    console.error('Login failed:', error.message);
  }
});
