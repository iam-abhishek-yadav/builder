import { clerkMiddleware, createRouteMatcher } from "@clerk/nextjs/server";

// Pages that need a signed-in user. Server Actions still check auth themselves.
// Note: "/launch" must not be a prefix pattern, or it would also match "/launchpad".
const isProtectedRoute = createRouteMatcher(["/launch", "/launch/(.*)", "/bookmarks(.*)", "/studio(.*)", "/settings(.*)", "/me"]);

export default clerkMiddleware(async (auth, req) => {
  if (!isProtectedRoute(req)) return;
  // Server Actions keep Clerk's 401. Everything else redirects to sign-in: auth.protect()
  // answers a signed-out <Link> prefetch or client navigation (no text/html Accept,
  // no Next-Url header) with a 404, which the router caches and shows on click.
  if (req.method !== "GET" && req.method !== "HEAD") {
    await auth.protect();
    return;
  }
  const { userId, redirectToSignIn } = await auth();
  if (!userId) return redirectToSignIn({ returnBackUrl: req.url });
});

export const config = {
  matcher: [
    "/((?!_next|[^?]*\\.(?:html?|css|js(?!on)|jpe?g|webp|png|gif|svg|ttf|woff2?|ico|csv|docx?|xlsx?|zip|webmanifest)).*)",
    "/(api|trpc)(.*)",
  ],
};
