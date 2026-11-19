import { createFileRoute, redirect } from "@tanstack/react-router";
import { pageHead, site } from "@/lib/site";
import { referralSignupUrl, validReferralCode } from "@/lib/referrals";

export const Route = createFileRoute("/r/$code")({
  server: {
    handlers: {
      GET: ({ request, params }) => new Response(null, {
        status: 302,
        headers: {
          Location: referralSignupUrl(request.url, params.code),
          "Cache-Control": "no-store",
        },
      }),
    },
  },
  head: () => pageHead("Creator invitation", "Join Tanyora through a creator invitation.", undefined, true),
  beforeLoad: ({ params }) => {
    const ref = validReferralCode(params.code);
    if (typeof window !== "undefined" && (window.location.hostname === "tanyora.com" || window.location.hostname === "www.tanyora.com")) {
      const destination = new URL("/auth", site.webUrl);
      destination.searchParams.set("mode", "signup");
      if (ref) destination.searchParams.set("ref", ref);
      throw redirect({ href: destination.toString() });
    }
    throw redirect({ to: "/auth", search: { mode: "signup", ref } });
  },
});