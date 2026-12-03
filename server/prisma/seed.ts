import { PrismaClient } from "@prisma/client";
import bcrypt from "bcrypt";

const prisma = new PrismaClient();

async function main() {
  await prisma.settings.upsert({
    where: { id: 1 },
    update: {},
    create: {
      id: 1,
      openingTime: new Date("1970-01-01T08:00:00Z"),
      closingTime: new Date("1970-01-01T23:00:00Z"),
      slotMinutes: 60,
      timezone: "America/Argentina/Cordoba",
    },
  });

  const passwordHash = await bcrypt.hash("admin12345", 10);
  await prisma.user.upsert({
    where: { email: "admin@padel.test" },
    update: {},
    create: {
      name: "Admin",
      email: "admin@padel.test",
      passwordHash,
      role: "admin",
    },
  });

  for (const [name, priceCents] of [
    ["Cancha 1", 800000],
    ["Cancha 2", 800000],
    ["Cancha 3", 1000000],
  ] as const) {
    await prisma.court.upsert({
      where: { name },
      update: {},
      create: { name, priceCents },
    });
  }

  console.log("Seed completed");
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(() => prisma.$disconnect());