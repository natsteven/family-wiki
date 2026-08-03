import "dotenv/config";
import { PrismaClient } from "../app/generated/prisma/client";
import { PrismaBetterSqlite3 } from "@prisma/adapter-better-sqlite3";
import bcrypt from "bcryptjs";

// One-off bulk provisioning: creates a User account for every Person that
// doesn't already have one, linked via Person.userId. All accounts share
// one temporary password (passed as an argument, never hardcoded) since
// imported people have no real email on file yet -- each gets a
// placeholder email derived from their Person id, to be replaced with a
// real address before sending login details.
//
// Usage: npx tsx scripts/create-person-accounts.ts <temporary-password>

const adapter = new PrismaBetterSqlite3({
  url: process.env.DATABASE_URL ?? "file:./data/db.sqlite",
});
const prisma = new PrismaClient({ adapter });

async function main() {
  const tempPassword = process.argv[2];
  if (!tempPassword) {
    throw new Error(
      "Usage: npx tsx scripts/create-person-accounts.ts <temporary-password>",
    );
  }

  const unclaimed = await prisma.person.findMany({
    where: { userId: null },
    orderBy: { name: "asc" },
  });

  if (unclaimed.length === 0) {
    console.log("Every Person already has a linked User account. Nothing to do.");
    return;
  }

  const passwordHash = await bcrypt.hash(tempPassword, 12);

  console.log(`Temporary password for all new accounts: ${tempPassword}\n`);
  console.log(`Creating ${unclaimed.length} account(s)...\n`);

  const created: { name: string; email: string }[] = [];

  for (const person of unclaimed) {
    const email = `person-${person.id.slice(0, 8)}@placeholder.local`;

    await prisma.$transaction(async (tx) => {
      const user = await tx.user.create({
        data: { name: person.name, email, passwordHash, role: "MEMBER" },
      });
      await tx.person.update({
        where: { id: person.id },
        data: { userId: user.id },
      });
    });

    created.push({ name: person.name, email });
    console.log(`  ${person.name.padEnd(30)} -> ${email}`);
  }

  console.log(`\nDone. Created ${created.length} account(s).`);
  console.log(
    "Edit each User's email in the database before sending real invites.",
  );
}

main()
  .catch((err) => {
    console.error(err);
    process.exitCode = 1;
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
