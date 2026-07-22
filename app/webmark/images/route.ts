// Server-side proxy for the moodboard data.
//
// The upstream endpoint only sends `Access-Control-Allow-Origin:
// https://aidanpkane.com`, so a browser fetch from any other origin (local
// dev, previews, this site's own domain) is blocked by CORS. Fetching from
// the server sidesteps CORS entirely, and the client then requests this
// same-origin route instead.

const UPSTREAM =
  "https://beforreal-4nav9eaoy-aidans-projects-e5f3f09f.vercel.app/get-images";

export async function GET() {
  try {
    const res = await fetch(UPSTREAM, {
      // Re-fetch on each request; the board changes over time.
      cache: "no-store",
    });

    if (!res.ok) {
      return Response.json(
        { error: `Upstream responded ${res.status}` },
        { status: 502 }
      );
    }

    return new Response(res.body, {
      status: 200,
      headers: {
        "content-type": "application/json; charset=utf-8",
        "cache-control": "no-store",
      },
    });
  } catch {
    return Response.json({ error: "Failed to reach upstream" }, { status: 502 });
  }
}
