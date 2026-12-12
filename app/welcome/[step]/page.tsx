import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { auth } from "@/lib/auth";
import { prisma } from "@/lib/db";
import {
  QUESTION_STEPS,
  WELCOME_STEPS,
  firstName,
  getOnboarding,
  isQuestionStep,
  nextStep,
  progressFor,
  type WelcomeStep,
} from "@/lib/onboarding";
import { SETTING_FEATURED_PERSON, getSetting } from "@/lib/settings";
import { QuestionForm } from "../question-form";
import {
  FinishTourButton,
  NextLink,
  ReportProblemLink,
  SkipForNow,
} from "../welcome-controls";

// The first-login welcome flow: five short screens, one main button each,
// every one skippable. Only for accounts linked to a Person.
export default async function WelcomeStepPage(props: PageProps<"/welcome/[step]">) {
  const { step: rawStep } = await props.params;
  if (!(WELCOME_STEPS as readonly string[]).includes(rawStep)) notFound();
  const step = rawStep as WelcomeStep;

  const session = await auth();
  if (!session?.user?.id) redirect("/login?callbackUrl=/welcome");
  const state = await getOnboarding(session.user.id);
  if (!state) redirect("/");

  const person = await prisma.person.findUniqueOrThrow({
    where: { id: state.person.id },
    include: {
      relationshipsAsA: { include: { personB: { select: { name: true } } } },
      relationshipsAsB: { include: { personA: { select: { name: true } } } },
    },
  });
  const myPage = `/people/${person.slug}`;
  const callName = person.nickname || firstName(person.name);
  const next = nextStep(step);
  const nextHref = next ? `/welcome/${next}` : myPage;
  const progress = progressFor(step);

  let body: React.ReactNode;

  if (step === "hello") {
    body = (
      <>
        <h1 className="text-3xl font-bold tracking-tight">Welcome, {callName}.</h1>
        <p>This is our family&apos;s private site.</p>
        <p>
          It keeps the family&apos;s stories, photos and names in one place, so
          they aren&apos;t lost. Only family members with an invite can see
          anything here.
        </p>
        <NextLink href={nextHref}>Show me around</NextLink>
      </>
    );
  } else if (step === "you") {
    const parents = person.relationshipsAsB.filter((r) => r.type === "PARENT_OF").map((r) => r.personA.name);
    const children = person.relationshipsAsA.filter((r) => r.type === "PARENT_OF").map((r) => r.personB.name);
    const spouses = [
      ...person.relationshipsAsA.filter((r) => r.type === "SPOUSE_OF").map((r) => r.personB.name),
      ...person.relationshipsAsB.filter((r) => r.type === "SPOUSE_OF").map((r) => r.personA.name),
    ];
    body = (
      <>
        <h1 className="text-3xl font-bold tracking-tight">This is you</h1>
        <div className="flex gap-4 rounded-lg border border-border bg-card p-4">
          <Avatar mediaId={person.photoMediaId} name={person.name} />
          <div className="min-w-0 text-base">
            <div className="text-xl font-semibold">{person.name}</div>
            {person.nickname && <div className="text-muted">Known as {person.nickname}</div>}
            {(person.birthDate || person.birthPlace) && (
              <div className="text-muted">
                Born {person.birthDate ? person.birthDate.toLocaleDateString() : ""}
                {person.birthDate && person.birthPlace ? " in " : ""}
                {person.birthPlace ?? ""}
              </div>
            )}
            {person.residence && <div className="text-muted">Lives in {person.residence}</div>}
            {parents.length > 0 && <div className="mt-2">Parents: {parents.join(", ")}</div>}
            {spouses.length > 0 && <div>Married to {spouses.join(", ")}</div>}
            {children.length > 0 && <div>Children: {children.join(", ")}</div>}
          </div>
        </div>
        <p>This is your page. You can add to it anytime.</p>
        <ReportProblemLink pageName={person.name} />
        <NextLink href={nextHref}>Add a few details</NextLink>
      </>
    );
  } else if (isQuestionStep(step)) {
    const n = QUESTION_STEPS.indexOf(step) + 1;
    body = (
      <>
        <p className="text-base text-muted">
          Question {n} of {QUESTION_STEPS.length}. Your answers show on your page straight away.
        </p>
        <QuestionForm
          question={step}
          personId={person.id}
          nextHref={nextHref}
          initial={{
            nickname: person.nickname ?? "",
            birthDate: person.birthDate?.toISOString().slice(0, 10) ?? "",
            birthPlace: person.birthPlace ?? "",
            residence: person.residence ?? "",
            ownWords: person.ownWords ?? "",
            photoMediaId: person.photoMediaId,
          }}
        />
      </>
    );
  } else if (step === "example") {
    const featuredId = await getSetting(SETTING_FEATURED_PERSON);
    const featured = featuredId
      ? await prisma.person.findUnique({
          where: { id: featuredId },
          include: {
            page: { select: { bodyMarkdown: true } },
            mediaTags: {
              where: { media: { kind: "PHOTO" } },
              orderBy: { createdAt: "asc" },
              take: 4,
              select: { mediaId: true },
            },
            _count: { select: { mediaTags: true, albumTags: true } },
          },
        })
      : null;
    // Nothing to show off yet: go straight on.
    if (!featured || featured.id === person.id) redirect(nextHref);

    const excerpt = plainExcerpt(featured.ownWords || featured.page.bodyMarkdown, 220);
    const coverId = featured.photoMediaId ?? featured.mediaTags[0]?.mediaId ?? null;
    const featuredName = featured.nickname || firstName(featured.name);
    body = (
      <>
        <h1 className="text-3xl font-bold tracking-tight">See a finished page</h1>
        <p>This is what a page can look like once stories and photos are added.</p>
        <div className="overflow-hidden rounded-lg border border-border bg-card">
          {coverId && (
            // eslint-disable-next-line @next/next/no-img-element
            <img
              src={`/api/media/${coverId}/thumbnail`}
              alt={featured.name}
              className="h-56 w-full object-cover"
            />
          )}
          <div className="flex flex-col gap-2 p-4 text-base">
            <div className="text-xl font-semibold">
              {featured.name}
              {featured.nickname ? <span className="font-normal text-muted"> ({featured.nickname})</span> : null}
            </div>
            {excerpt && <p className="italic">&ldquo;{excerpt}&rdquo;</p>}
            <p className="text-muted">
              {featured._count.mediaTags} photos
              {featured._count.albumTags > 0 ? ` · ${featured._count.albumTags} albums` : ""}
            </p>
            <Link href={`/people/${featured.slug}`} className="font-medium text-accent hover:underline">
              Visit {featuredName}&apos;s page
            </Link>
          </div>
        </div>
        <NextLink href={nextHref}>Next</NextLink>
      </>
    );
  } else {
    // tour
    const tips = [
      { title: "Family tree", text: "Everyone in the family and how they connect.", href: "/people" },
      { title: "Albums and Gallery", text: "Family photos. You can say who's in each one.", href: "/albums" },
      { title: "Pages", text: "Stories anyone in the family can write and add to.", href: "/pages" },
      { title: "My page", text: "Yours, always in the top menu. Press Edit on it to change anything.", href: myPage },
    ];
    body = (
      <>
        <h1 className="text-3xl font-bold tracking-tight">Finding your way</h1>
        <ul className="flex flex-col gap-3">
          {tips.map((t) => (
            <li key={t.title} className="rounded-lg border border-border bg-card p-4">
              <Link href={t.href} className="text-lg font-semibold hover:underline">
                {t.title}
              </Link>
              <p className="text-base text-muted">{t.text}</p>
            </li>
          ))}
        </ul>
        <p className="text-base">
          Stuck, or spotted a mistake? Use the &ldquo;Ask a question&rdquo; button
          at the bottom of any page.
        </p>
        <FinishTourButton myPage={myPage} />
      </>
    );
  }

  return (
    <main className="mx-auto flex w-full max-w-xl flex-col gap-5 px-4 py-8 text-lg leading-relaxed sm:px-0">
      <div className="flex items-center justify-between text-base text-muted">
        <span>
          Step {progress.step} of {progress.of}
        </span>
        {step !== "tour" && <SkipForNow myPage={myPage} />}
      </div>
      {body}
    </main>
  );
}

function Avatar({ mediaId, name }: { mediaId: string | null; name: string }) {
  if (mediaId) {
    return (
      // eslint-disable-next-line @next/next/no-img-element
      <img
        src={`/api/media/${mediaId}/thumbnail`}
        alt={name}
        className="h-20 w-20 shrink-0 rounded-full object-cover"
      />
    );
  }
  const initials = name
    .split(/\s+/)
    .slice(0, 2)
    .map((w) => w[0])
    .join("")
    .toUpperCase();
  return (
    <div className="flex h-20 w-20 shrink-0 items-center justify-center rounded-full bg-background text-2xl font-semibold text-muted">
      {initials}
    </div>
  );
}

/** First ~n characters of markdown as plain text, cut at a word. */
function plainExcerpt(markdown: string | null, n: number): string {
  if (!markdown) return "";
  const text = markdown
    .replace(/!\[[^\]]*\]\([^)]*\)/g, "")
    .replace(/\[([^\]]*)\]\([^)]*\)/g, "$1")
    .replace(/[#>*_`~-]+/g, " ")
    .replace(/\s+/g, " ")
    .trim();
  if (text.length <= n) return text;
  return text.slice(0, text.lastIndexOf(" ", n)) + "…";
}
