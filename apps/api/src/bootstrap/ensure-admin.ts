import { PrismaClient, Role } from '@prisma/client';
import * as bcrypt from 'bcryptjs';

export async function ensureDefaultAdmin(prisma = new PrismaClient()) {
  const username = process.env.ADMIN_USERNAME || 'admin';
  const password = process.env.ADMIN_PASSWORD || 'admin123';
  const name     = process.env.ADMIN_NAME || 'Administrador';

  const existing = await prisma.user.findUnique({ where: { username } });
  if (existing) return existing;

  const passwordHash = await bcrypt.hash(password, 10);

  const admin = await prisma.user.create({
    data: {
      username,
      passwordHash,     // <-- campo correcto del schema
      role: Role.ADMIN,
      name,
      isActive: true,   // <-- campo correcto del schema
    },
  });

  // eslint-disable-next-line no-console
  console.log(`[seed] Admin creado: ${username} (role=ADMIN)`);
  return admin;
}
