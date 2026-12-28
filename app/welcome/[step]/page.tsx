import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { auth } from "@/lib/auth";
import { prisma } from "@/lib/db";
import {
  QUESTION_STEPS,
  WELCOME_STEPS,
  firstName,
  getOnboarding,
  isAnswered,
  isQuestionStep,
  nextStep,
  progressFor,
  type WelcomeStep,
} from "@/lib/onboarding";
import { QuestionForm } from "../question-form";
import {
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
  const nextHref = next ? `/welcome/${next}` : "/";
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
        <p>
          It&apos;s everyone&apos;s to add to. Anyone with a login can edit any
          page, so if you know a story, a date, or who&apos;s in a photo, you can
          put it in yourself. Every change is kept, so nothing is lost by trying.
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
          alreadyAnswered={isAnswered(step, person)}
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
  } else {
    // tour
    const tips = [
      { title: "Family tree", text: "Everyone in the family and how they connect.", href: "/people" },
      { title: "Albums and Gallery", text: "Family photos. You can say who's in each one, and choose who sees the ones you add.", href: "/albums" },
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
        <div className="rounded-lg border border-accent bg-accent-soft p-4 text-base">
          <p className="font-semibold">Anyone in the family can edit</p>
          <p className="mt-1">
            Every page has an Edit button. Add a story, fix a date, say
            who&apos;s in a photo. It takes about 30 seconds to learn.
          </p>
        </div>
        <p className="text-base">
          Stuck, or spotted a mistake? Use the &ldquo;Ask a question&rdquo; button
          at the bottom of any page.
        </p>
        <NextLink href={`${myPage}?tour=edit`}>Show me how to edit my page</NextLink>
        <Link
          href="/"
          className="inline-flex min-h-12 items-center justify-center px-2 text-base text-muted underline-offset-4 hover:underline sm:justify-start"
        >
          Skip, go to the home page
        </Link>
      </>
    );
  }

  return (
    <main className="mx-auto flex w-full max-w-xl flex-col gap-5 px-4 py-8 text-lg leading-relaxed sm:px-0">
      <div className="flex items-center justify-between text-base text-muted">
        <span>
          Step {progress.step} of {progress.of}
        </span>
        {step !== "tour" && <SkipForNow />}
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
