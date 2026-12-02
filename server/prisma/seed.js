import { PrismaClient } from '@prisma/client';
import bcrypt from 'bcryptjs';
const prisma = new PrismaClient();
const user = await prisma.user.upsert({
  where: { email: 'demo@example.com' }, update: {},
  create: { email: 'demo@example.com', name: 'Demo User', password: await bcrypt.hash('Demo1234!', 10) },
});
if ((await prisma.application.count({ where: { userId: user.id } })) === 0) {
  const rows = [['Google','Software Intern','APPLIED'],['Stripe','Backend Engineer Intern','INTERVIEW'],['Shopify','Frontend Developer','OFFER'],['Meta','Data Analyst Intern','REJECTED'],['Atlassian','Full Stack Intern','APPLIED'],['Canva','Junior Developer','INTERVIEW']];
  for (const [company, role, status] of rows)
    await prisma.application.create({ data: { company, role, status, userId: user.id, notes: { create: [{ text: `Applied via careers page for ${role}.` }] } } });
}
console.log('Seeded demo@example.com / Demo1234!');
await prisma.$disconnect();
