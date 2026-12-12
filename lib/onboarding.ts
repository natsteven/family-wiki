import { prisma } from "@/lib/db";

// The welcome flow (app/welcome/[step]). Screens in order; the five
// questions sit between "you" and "example".
export const QUESTION_STEPS = ["nickname", "born", "home", "memory", "photo"] as const;
export type QuestionStep = (typeof QUESTION_STEPS)[number];

export const WELCOME_STEPS = ["hello", "you", ...QUESTION_STEPS, "example", "tour"] as const;
export type WelcomeStep = (typeof WELCOME_STEPS)[number];

/** "Step n of 5" for the progress line: the questions count as one step. */
export function progressFor(step: WelcomeStep): { step: number; of: number } {
  const of = 5;
  if (step === "hello") return { step: 1, of };
  if (step === "you") return { step: 2, of };
  if (step === "example") return { step: 4, of };
  if (step === "tour") return { step: 5, of };
  return { step: 3, of };
}

export function isQuestionStep(step: string): step is QuestionStep {
  return (QUESTION_STEPS as readonly string[]).includes(step);
}

export function nextStep(step: WelcomeStep): WelcomeStep | null {
  const i = WELCOME_STEPS.indexOf(step);
  return WELCOME_STEPS[i + 1] ?? null;
}

type AnswerFields = {
  nickname: string | null;
  birthDate: Date | null;
  birthPlace: string | null;
  residence: string | null;
  ownWords: string | null;
  photoMediaId: string | null;
};

export function isAnswered(q: QuestionStep, p: AnswerFields): boolean {
  switch (q) {
    case "nickname":
      return !!p.nickname;
    case "born":
      // The date is optional; a birthplace counts as an answer.
      return !!p.birthPlace;
    case "home":
      return !!p.residence;
    case "memory":
      return !!p.ownWords;
    case "photo":
      return !!p.photoMediaId;
  }
}

export function unansweredQuestions(p: AnswerFields): QuestionStep[] {
  return QUESTION_STEPS.filter((q) => !isAnswered(q, p));
}

/**
 * The signed-in user's linked Person and onboarding state, or null when the
 * account has no Person (e.g. a standalone admin account): there's nothing
 * for the welcome questions to fill in then.
 */
export async function getOnboarding(userId: string) {
  const user = await prisma.user.findUnique({
    where: { id: userId },
    select: {
      onboardingFinishedAt: true,
      onboardingDismissedAt: true,
      onboardingBannerHiddenUntil: true,
      person: {
        select: {
          id: true,
          slug: true,
          name: true,
          nickname: true,
          birthDate: true,
          birthPlace: true,
          residence: true,
          ownWords: true,
          photoMediaId: true,
        },
      },
    },
  });
  if (!user?.person) return null;
  const unanswered = unansweredQuestions(user.person);
  return {
    person: user.person,
    unanswered,
    finished: !!user.onboardingFinishedAt || unanswered.length === 0,
    dismissed: !!user.onboardingDismissedAt,
    bannerHidden:
      !!user.onboardingBannerHiddenUntil && user.onboardingBannerHiddenUntil > new Date(),
  };
}

/** Mark onboarding finished once every question has an answer. */
export async function finishIfComplete(userId: string) {
  const state = await getOnboarding(userId);
  if (state && state.unanswered.length === 0) {
    await prisma.user.update({
      where: { id: userId },
      data: { onboardingFinishedAt: new Date() },
    });
  }
}

export function firstName(name: string): string {
  return name.split(/\s+/)[0] ?? name;
}
