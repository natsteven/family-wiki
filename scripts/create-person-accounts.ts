import "dotenv/config";
import { PrismaClient } from "../app/generated/prisma/client";
import { PrismaBetterSqlite3 } from "@prisma/adapter-better-sqlite3";

// Bulk provisioning: creates a User account for every Person that doesn't
// already have one, linked via Person.userId. Accounts are created with no
// password and a placeholder email derived from the Person id, so they can't
// sign in until an admin makes an invite link for them on /admin/accounts
// and the person sets their own email and password.
//
// Usage: npx tsx scripts/create-person-accounts.ts

const adapter = new PrismaBetterSqlite3({
  url: process.env.DATABASE_URL ?? "file:./data/db.sqlite",
});
const prisma = new PrismaClient({ adapter });

async function main() {
  const unclaimed = await prisma.person.findMany({
    where: { userId: null },
    orderBy: { name: "asc" },
  });

  if (unclaimed.length === 0) {
    console.log("Every Person already has a linked User account. Nothing to do.");
    return;
  }

  console.log(`Creating ${unclaimed.length} account(s)...\n`);

  const created: { name: string; email: string }[] = [];

  for (const person of unclaimed) {
    const email = `person-${person.id.slice(0, 8)}@placeholder.local`;

    await prisma.$transaction(async (tx) => {
      const user = await tx.user.create({
        data: { name: person.name, email, passwordHash: null, role: "MEMBER" },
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
    "Make invite links for them on /admin/accounts.",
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
