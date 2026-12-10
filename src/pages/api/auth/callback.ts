import type { APIRoute } from "astro";
import { createSupabaseServerClient } from "../../../lib/supabaseServer";

export const prerender = false;

export const GET: APIRoute = async ({ request, cookies, url, redirect }) => {
	const code = url.searchParams.get("code");
	const next = url.searchParams.get("next") ?? "/";

	if (code) {
		const supabase = createSupabaseServerClient(request, cookies);
		await supabase.auth.exchangeCodeForSession(code);
	}

	return redirect(next);
};
