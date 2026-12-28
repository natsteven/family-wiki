import { NextResponse } from "next/server";
import { getViewer, mediaWhere } from "@/lib/access";
import { prisma } from "@/lib/db";
import { finishIfComplete, isQuestionStep } from "@/lib/onboarding";
import { applyPersonChanges, type PersonChanges } from "@/lib/person-edits";

const MAX_SHORT = 200;
const MAX_LONG = 10_000;

function short(value: unknown): string | null | undefined {
  if (value === undefined) return undefined;
  if (value === null) return null;
  if (typeof value !== "string" || value.length > MAX_SHORT) return undefined;
  return value;
}

// Save one welcome-flow answer onto the signed-in user's OWN linked Person.
// The Person is looked up from the session, never taken from the request,
// so this can't write to anyone else's record. Answers go live at once and
// every change is logged in PersonEdit.
export async function POST(request: Request) {
  const viewer = await getViewer();
  if (!viewer) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const person = await prisma.person.findUnique({
    where: { userId: viewer.userId },
    select: { id: true },
  });
  if (!person) {
    return NextResponse.json(
      { error: "Your account isn't linked to a page yet." },
      { status: 400 },
    );
  }

  const body = await request.json().catch(() => null);
  const question = body?.question;
  if (typeof question !== "string" || !isQuestionStep(question)) {
    return NextResponse.json({ error: "Unknown question" }, { status: 400 });
  }

  const changes: PersonChanges = {};
  const bad = () => NextResponse.json({ error: "That answer is too long or not valid." }, { status: 400 });

  switch (question) {
    case "nickname": {
      const v = short(body.nickname);
      if (v === undefined) return bad();
      changes.nickname = v;
      break;
    }
    case "born": {
      const place = short(body.birthPlace);
      if (place === undefined) return bad();
      changes.birthPlace = place;
      // The date is optional; when given it must be a real YYYY-MM-DD date.
      if (body.birthDate !== undefined) {
        if (body.birthDate === null || body.birthDate === "") {
          changes.birthDate = null;
        } else if (
          typeof body.birthDate === "string" &&
          /^\d{4}-\d{2}-\d{2}$/.test(body.birthDate) &&
          !Number.isNaN(new Date(body.birthDate).getTime()) &&
          new Date(body.birthDate) <= new Date()
        ) {
          changes.birthDate = body.birthDate;
        } else {
          return NextResponse.json({ error: "That birth date doesn't look right." }, { status: 400 });
        }
      }
      break;
    }
    case "home": {
      const v = short(body.residence);
      if (v === undefined) return bad();
      changes.residence = v;
      break;
    }
    case "memory": {
      if (typeof body.ownWords !== "string" || body.ownWords.length > MAX_LONG) return bad();
      changes.ownWords = body.ownWords;
      break;
    }
    case "photo": {
      // The photo is uploaded through /api/media/upload first; this just
      // sets it as the page photo. Only a PHOTO tagged with this person.
      if (typeof body.mediaId !== "string") return bad();
      const media = await prisma.media.findFirst({
        where: {
          AND: [
            { id: body.mediaId, kind: "PHOTO", tags: { some: { personId: person.id } } },
            mediaWhere(viewer),
          ],
        },
        select: { id: true, personPhotoOf: { select: { id: true } } },
      });
      if (!media || (media.personPhotoOf && media.personPhotoOf.id !== person.id)) {
        return NextResponse.json({ error: "That photo can't be used." }, { status: 400 });
      }
      changes.photoMediaId = media.id;
      break;
    }
  }

  const changed = await applyPersonChanges(person.id, changes, viewer.userId, "welcome");
  await finishIfComplete(viewer.userId);

  return NextResponse.json({ ok: true, changed });
}
