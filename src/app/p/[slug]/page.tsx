import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { ExternalLink, GitBranch } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { buttonVariants } from "@/components/ui/button";
import { Separator } from "@/components/ui/separator";
import { Skeleton } from "@/components/ui/skeleton";
import { SkeletonText } from "@/components/ui/skeleton-text";
import { SignedInGate } from "@/components/auth/signed-in-gate";
import { BookmarkButton } from "@/components/launchpad/bookmark-button";
import { CommentForm, CommentFormPlaceholder } from "@/components/launchpad/comment-form";
import { DeleteCommentButton } from "@/components/launchpad/delete-comment-button";
import { UpvoteButton } from "@/components/launchpad/upvote-button";
import { ListingToggle } from "@/components/contribute/listing-toggle";
import { getProjectListing, githubRepoOf } from "@/lib/contribute/launchpad";
import { UserAvatar } from "@/components/user-avatar";
import { profilePath } from "@/lib/profiles/handle";
import { getComments, getProjectBySlug, getViewerState } from "@/lib/launchpad/queries";
import { isAdmin } from "@/lib/admin";
import { getCurrentUser } from "@/lib/session";
import { JsonLd } from "@/components/seo/json-ld";
import { notFoundMetadata, pageMetadata } from "@/lib/seo/metadata";
import { breadcrumbs } from "@/lib/seo/schema";

export async function generateMetadata({ params }: PageProps<"/p/[slug]">): Promise<Metadata> {
  const { slug } = await params;
  const project = await getProjectBySlug(slug);
  if (!project) return notFoundMetadata("Project not found");
  const stack = project.techStack.length ? ` Built with ${project.techStack.slice(0, 3).join(", ")}.` : "";
  return pageMetadata({
    title: [`${project.name}: ${project.tagline}`, project.name],
    socialTitle: project.name,
    // A tagline alone is too thin for a search snippet; say what the page is.
    description: `${project.tagline.replace(/[.!?]+$/, "")}. Launched by ${project.maker.name} on the Builder One Stop Launchpad.${stack}`,
    path: `/p/${project.slug}`,
  });
}

export default function ProjectPage({ params }: PageProps<"/p/[slug]">) {
  return (
    <Suspense fallback={<ProjectSkeleton />}>
      <ProjectDetail params={params} />
    </Suspense>
  );
}

const dateFormat = new Intl.DateTimeFormat("en-US", { dateStyle: "medium", timeZone: "UTC" });

async function ProjectDetail({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  // Content comes only from cached data, so <Link prefetch> can load it before the click;
  // the viewer's vote, bookmark and comment form stream in separately.
  const project = await getProjectBySlug(slug);
  if (!project) notFound();

  return (
    <article className="mx-auto w-full max-w-3xl px-4 py-12 sm:px-6 space-y-8">
      <JsonLd
        data={breadcrumbs([
          ["Launchpad", "/launchpad"],
          [project.name, `/p/${project.slug}`],
        ])}
      />
      <header className="flex items-start gap-4">
        <div className="min-w-0 flex-1 space-y-2">
          <h1 className="text-3xl font-semibold tracking-tight">{project.name}</h1>
          <p className="text-lg text-muted-foreground">{project.tagline}</p>
          <div className="flex flex-wrap gap-1.5">
            {project.techStack.map((t) => (
              <Badge key={t} variant="secondary">
                {t}
              </Badge>
            ))}
          </div>
        </div>
        <Suspense fallback={<UpvoteButton size="lg" projectId={project.id} count={project.voteCount} voted={false} signedIn={false} />}>
          <ViewerUpvote projectId={project.id} count={project.voteCount} />
        </Suspense>
      </header>

      <div className="flex flex-wrap gap-2">
        <a
          href={project.websiteUrl}
          target="_blank"
          rel="noopener noreferrer nofollow"
          className={buttonVariants()}
        >
          <ExternalLink /> Visit
        </a>
        {project.repoUrl ? (
          <a
            href={project.repoUrl}
            target="_blank"
            rel="noopener noreferrer nofollow"
            className={buttonVariants({ variant: "outline" })}
          >
            <GitBranch /> Source
          </a>
        ) : null}
        <Suspense fallback={<BookmarkButton projectId={project.id} bookmarked={false} signedIn={false} />}>
          <ViewerBookmark projectId={project.id} />
        </Suspense>
      </div>

      {githubRepoOf(project.repoUrl) ? (
        <Suspense>
          <MakerListing projectId={project.id} makerId={project.maker.id} />
        </Suspense>
      ) : null}

      <p className="whitespace-pre-line leading-7">{project.description}</p>

      <div className="flex items-center gap-3 text-sm text-muted-foreground">
        <Link href={profilePath(project.maker)} aria-hidden tabIndex={-1}>
          <UserAvatar name={project.maker.name} image={project.maker.image} className="size-6" />
        </Link>
        <span>
          Launched by{" "}
          <Link href={profilePath(project.maker)} className="font-medium text-foreground hover:text-brand">
            {project.maker.name}
          </Link>
          {" · "}
          {dateFormat.format(project.launchedAt)}
        </span>
      </div>

      <Separator />

      <section className="space-y-6">
        <h2 className="text-lg font-semibold">Comments ({project.commentCount})</h2>
        <Suspense fallback={<CommentFormPlaceholder />}>
          <ViewerCommentForm projectId={project.id} />
        </Suspense>
        {/* The list itself is cached. Delete buttons need the viewer, so they stream in after. */}
        <Suspense fallback={<Comments projectId={project.id} />}>
          <Comments projectId={project.id} moderated />
        </Suspense>
      </section>
    </article>
  );
}

async function viewerState(projectId: string) {
  const user = await getCurrentUser();
  const state = user ? await getViewerState(user.id, [projectId]) : { voted: [], bookmarked: [] };
  return { signedIn: Boolean(user), voted: state.voted.includes(projectId), bookmarked: state.bookmarked.includes(projectId) };
}

async function ViewerUpvote({ projectId, count }: { projectId: string; count: number }) {
  const v = await viewerState(projectId);
  return <UpvoteButton size="lg" projectId={projectId} count={count} voted={v.voted} signedIn={v.signedIn} />;
}

async function ViewerBookmark({ projectId }: { projectId: string }) {
  const v = await viewerState(projectId);
  return <BookmarkButton projectId={projectId} bookmarked={v.bookmarked} signedIn={v.signedIn} />;
}

/** The maker's switch for listing this repo's good first issues on /contribute. */
async function MakerListing({ projectId, makerId }: { projectId: string; makerId: string }) {
  const user = await getCurrentUser();
  if (user?.id !== makerId) return null;
  const listing = await getProjectListing(projectId);
  return <ListingToggle projectId={projectId} initial={{ listed: Boolean(listing) }} />;
}

async function ViewerCommentForm({ projectId }: { projectId: string }) {
  const user = await getCurrentUser();
  return (
    <SignedInGate
      serverSignedIn={Boolean(user)}
      fallback={<CommentFormPlaceholder signIn />}
    >
      <CommentForm projectId={projectId} />
    </SignedInGate>
  );
}

async function Comments({ projectId, moderated = false }: { projectId: string; moderated?: boolean }) {
  const comments = await getComments(projectId);
  if (comments.length === 0) {
    return <p className="text-sm text-muted-foreground">No comments yet. Start the conversation.</p>;
  }
  const user = moderated ? await getCurrentUser() : null;
  // Admins can remove other people's comments. Skip the Clerk lookup when every comment is the viewer's.
  const admin = user && comments.some((c) => c.author.id !== user.id) ? await isAdmin() : false;
  return (
    <ul className="space-y-5">
      {comments.map((c) => (
        <li key={c.id} className="flex gap-3">
          <Link href={profilePath(c.author)} aria-hidden tabIndex={-1} className="shrink-0">
            <UserAvatar name={c.author.name} image={c.author.image} />
          </Link>
          <div className="min-w-0 flex-1">
            <div className="flex items-baseline justify-between gap-2 text-sm">
              <div>
                <Link href={profilePath(c.author)} className="font-medium hover:text-brand">
                  {c.author.name}
                </Link>{" "}
                <span className="text-muted-foreground">{dateFormat.format(c.createdAt)}</span>
              </div>
              {user && (c.author.id === user.id || admin) ? <DeleteCommentButton commentId={c.id} /> : null}
            </div>
            <p className="mt-0.5 whitespace-pre-line text-sm leading-6">{c.body}</p>
          </div>
        </li>
      ))}
    </ul>
  );
}

/** Mirrors ProjectDetail's layout line for line, so nothing moves when it loads. */
function ProjectSkeleton() {
  return (
    <div className="mx-auto w-full max-w-3xl space-y-8 px-4 py-12 sm:px-6" aria-busy>
      <div className="flex items-start gap-4">
        <div className="min-w-0 flex-1 space-y-2">
          <SkeletonText as="h1" className="text-3xl font-semibold tracking-tight" width="40%" />
          <SkeletonText className="text-lg" width="70%" />
          <div className="flex gap-1.5">
            <Skeleton className="h-5 w-14 rounded-4xl" />
            <Skeleton className="h-5 w-16 rounded-4xl" />
          </div>
        </div>
        <Skeleton className="size-16 rounded-lg" />
      </div>
      <div className="flex gap-2">
        <Skeleton className="h-8 w-20 rounded-lg" />
        <Skeleton className="h-8 w-20 rounded-lg" />
      </div>
      <SkeletonText className="leading-7" lines={3} />
      <div className="flex items-center gap-3">
        <Skeleton className="size-6 rounded-full" />
        <SkeletonText as="span" className="flex-1 text-sm" width="45%" />
      </div>
      <Separator />
      <div className="space-y-6">
        <SkeletonText as="h2" className="text-lg font-semibold" width="8rem" />
        <CommentFormPlaceholder />
      </div>
    </div>
  );
}
