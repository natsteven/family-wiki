import { auth } from "@/lib/auth";
import { getOnboarding } from "@/lib/onboarding";
import { OnboardingBannerView } from "./onboarding-banner-view";

// Reminder shown under the nav while a signed-in user with a linked Person
// hasn't finished the welcome questions. Hidden on the welcome flow itself
// (see the view), after "I'm finished", or for 30 days after closing it.
export async function OnboardingBanner() {
  const session = await auth();
  if (!session?.user?.id) return null;
  const state = await getOnboarding(session.user.id);
  if (!state || state.finished || state.bannerHidden) return null;
  return <OnboardingBannerView remaining={state.unanswered.length} resumeStep={state.unanswered[0]} />;
}
