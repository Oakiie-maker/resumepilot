import { createAdminClient } from "@/lib/supabase-admin";
import { createClient } from "@supabase/supabase-js";

// This is the route that genuinely could not exist inside the artifact -
// see product doc Section 12/13. It:
//   1. Verifies the requesting user is who they say they are (via their own
//      session token, not trusting the client's word for it)
//   2. Re-checks consent server-side against the database (never trusts a
//      client-side flag alone - a user revoking consent must reliably stop
//      future contributions, per Section 8)
//   3. Extracts only structured signals (titles, skills, keyword frequency)
//   4. Writes to aggregation_signals using the service_role key, a table
//      with no foreign key to identity and no RLS grant to anon/authenticated

function extractSignals({ experience, skills, jobDescription, tailorResult }) {
  const titleTokens = (experience || [])
    .map((e) => (e.title || "").trim().toLowerCase())
    .filter(Boolean);

  const skillTokens = (skills || "")
    .split(",")
    .map((s) => s.trim().toLowerCase())
    .filter(Boolean);

  const matchedSkillTokens = (tailorResult?.matchedSkills || []).map((s) => s.toLowerCase());
  const missingKeywordTokens = (tailorResult?.missingKeywords || []).map((s) => s.toLowerCase());

  const jdWordFreq = {};
  (jobDescription || "")
    .toLowerCase()
    .split(/[^a-z0-9+.#]+/)
    .filter((w) => w.length > 3)
    .forEach((w) => {
      jdWordFreq[w] = (jdWordFreq[w] || 0) + 1;
    });
  const topJdTerms = Object.entries(jdWordFreq)
    .sort((a, b) => b[1] - a[1])
    .slice(0, 10)
    .map(([term]) => term);

  return { titleTokens, skillTokens, matchedSkillTokens, missingKeywordTokens, topJdTerms };
}

export async function POST(request) {
  try {
    const authHeader = request.headers.get("authorization") || "";
    const token = authHeader.replace("Bearer ", "");
    if (!token) {
      return Response.json({ error: "Missing auth token." }, { status: 401 });
    }

    // Verify the token against Supabase auth using the anon client + token,
    // so we know the request really comes from an authenticated session.
    const supabaseAuth = createClient(
      process.env.NEXT_PUBLIC_SUPABASE_URL,
      process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY
    );
    const { data: userData, error: userError } = await supabaseAuth.auth.getUser(token);
    if (userError || !userData?.user) {
      return Response.json({ error: "Invalid session." }, { status: 401 });
    }
    const userId = userData.user.id;

    const admin = createAdminClient();

    // Server-side consent re-check - this is the enforcement point described
    // in product doc Section 13 ("checked at the extraction step, not just
    // at the UI level"). A client could lie about consent; the database
    // can't.
    const { data: profile, error: profileError } = await admin
      .from("profiles")
      .select("data_consent")
      .eq("id", userId)
      .single();

    if (profileError || !profile) {
      return Response.json({ error: "Profile not found." }, { status: 404 });
    }

    if (!profile.data_consent) {
      // Not an error - this is the expected, correct outcome for a user who
      // opted out. Return success with skipped: true so the frontend doesn't
      // treat this as a failure.
      return Response.json({ skipped: true, reason: "User has not consented to data contribution." });
    }

    const { experience, skills, jobDescription, tailorResult } = await request.json();
    const signals = extractSignals({ experience, skills, jobDescription, tailorResult });

    const { error: insertError } = await admin.from("aggregation_signals").insert({
      title_tokens: signals.titleTokens,
      skill_tokens: signals.skillTokens,
      matched_skill_tokens: signals.matchedSkillTokens,
      missing_keyword_tokens: signals.missingKeywordTokens,
      top_jd_terms: signals.topJdTerms,
    });

    if (insertError) {
      console.error("Aggregation insert error:", insertError);
      return Response.json({ error: "Could not record anonymized signals." }, { status: 500 });
    }

    return Response.json({ skipped: false, extracted: signals });
  } catch (err) {
    console.error("Extraction route error:", err);
    return Response.json({ error: "Something went wrong." }, { status: 500 });
  }
}
