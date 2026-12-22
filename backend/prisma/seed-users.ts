
import 'dotenv/config';

import { hash } from 'argon2';
import { PrismaClient } from '../src/generated/prisma/client.js';
import { PrismaPg } from '@prisma/adapter-pg';

const connectionString = process.env.DATABASE_URL;

if (!connectionString) {
  throw new Error('DATABASE_URL não está definida.');
}

const adapter = new PrismaPg({ connectionString });
const prisma = new PrismaClient({ adapter });

const PASSWORD = 'KiaxiDev@2027!';
const PASSWORD_HASH = await hash(PASSWORD);

async function getRoleId(slug: string) {
  const role = await prisma.role.findUnique({
    where: { slug },
    select: { id: true },
  });

  if (!role) {
    throw new Error(`Role "${slug}" não encontrada. Executa primeiro o seed principal.`);
  }

  return role.id;
}

async function assignRole(userId: string, roleId: string) {
  const existing = await prisma.user_Role.findFirst({
    where: {
      user_id: userId,
      role_id: roleId,
    },
  });

  if (!existing) {
    await prisma.user_Role.create({
      data: {
        user_id: userId,
        role_id: roleId,
      },
    });
  }
}

async function seedStudent() {
  console.log('Seeding student...');

  const roleId = await getRoleId('student');

  const user = await prisma.user.upsert({
    where: { email: 'student@kiaxi.test' },
    update: {
      name: 'Estudante de Desenvolvimento',
      password_hash: PASSWORD_HASH,
      status: 'ACTIVE',
    },
    create: {
      name: 'Estudante de Desenvolvimento',
      email: 'student@kiaxi.test',
      password_hash: PASSWORD_HASH,
      status: 'ACTIVE',
    },
  });

  await prisma.student.upsert({
    where: { user_id: user.id },
    update: {
      student_number: 'ITEL-DEV-0001',
      first_name: 'Estudante',
      last_name: 'Desenvolvimento',
      bi_number: '000000000LA000',
      academic_status: 'ACTIVE',
      verification_status: 'VERIFIED',
    },
    create: {
      user_id: user.id,
      student_number: 'ITEL-DEV-0001',
      first_name: 'Estudante',
      last_name: 'Desenvolvimento',
      bi_number: '000000000LA000',
      academic_status: 'ACTIVE',
      verification_status: 'VERIFIED',
    },
  });

  await assignRole(user.id, roleId);

  console.log('Student created:', user.email);
}

async function seedCompanyUser() {
  console.log('Seeding company user...');

  const roleId = await getRoleId('company_user');

  const user = await prisma.user.upsert({
    where: { email: 'company@kiaxi.test' },
    update: {
      name: 'Representante de Desenvolvimento',
      password_hash: PASSWORD_HASH,
      status: 'ACTIVE',
    },
    create: {
      name: 'Representante de Desenvolvimento',
      email: 'company@kiaxi.test',
      password_hash: PASSWORD_HASH,
      status: 'ACTIVE',
    },
  });

  const company = await prisma.company.upsert({
    where: { slug: 'kiaxi-dev-company' },
    update: {
      name: 'Kiaxi Development Company',
      email: 'company@kiaxi.test',
      approval_status: 'PENDING',
    },
    create: {
      name: 'Kiaxi Development Company',
      slug: 'kiaxi-dev-company',
      nif: '5000000000',
      email: 'company@kiaxi.test',
      approval_status: 'PENDING',
    },
  });

  const membership = await prisma.company_Member.findFirst({
    where: {
      user_id: user.id,
      company_id: company.id,
    },
  });

  if (!membership) {
    await prisma.company_Member.create({
      data: {
        user_id: user.id,
        company_id: company.id,
        membership_role: 'OWNER',
      },
    });
  }

  await assignRole(user.id, roleId);

  console.log('Company user created:', user.email);
}

async function seedAdmin() {
  console.log('Seeding admin...');

  const roleId = await getRoleId('admin');

  const user = await prisma.user.upsert({
    where: { email: 'admin@kiaxi.test' },
    update: {
      name: 'Kiaxi Administrator',
      password_hash: PASSWORD_HASH,
      status: 'ACTIVE',
    },
    create: {
      name: 'Kiaxi Administrator',
      email: 'admin@kiaxi.test',
      password_hash: PASSWORD_HASH,
      status: 'ACTIVE',
    },
  });

  await assignRole(user.id, roleId);

  console.log('Admin created:', user.email);
}

async function seedSuperAdmin() {
  console.log('Seeding super admin...');

  const roleId = await getRoleId('super_admin');

  const user = await prisma.user.upsert({
    where: { email: 'superadmin@kiaxi.test' },
    update: {
      name: 'Kiaxi Super Administrator',
      password_hash: PASSWORD_HASH,
      status: 'ACTIVE',
    },
    create: {
      name: 'Kiaxi Super Administrator',
      email: 'superadmin@kiaxi.test',
      password_hash: PASSWORD_HASH,
      status: 'ACTIVE',
    },
  });

  await assignRole(user.id, roleId);

  console.log('Super admin created:', user.email);
}

async function main() {
  console.log('\n================================');
  console.log('Kiaxi Vagas - Development Users');
  console.log('================================\n');

  await seedStudent();
  await seedCompanyUser();
  await seedAdmin();
  await seedSuperAdmin();

  console.log('\nDevelopment users seeded successfully.');
}

main()
  .catch((error) => {
    console.error('Development users seeding failed:', error);
    process.exitCode = 1;
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
