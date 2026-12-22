import 'dotenv/config';

import { PrismaClient } from '../src/generated/prisma/client.js';
import { PrismaPg } from '@prisma/adapter-pg';

const connectionString = process.env.DATABASE_URL;

if (!connectionString) {
  throw new Error('DATABASE_URL não está definida.');
}

const adapter = new PrismaPg({ connectionString });
const prisma = new PrismaClient({ adapter });

// --------------------------------------------------
// ROLES
// --------------------------------------------------

const roles = [
  {
    name: 'Student',
    slug: 'student',
    description: 'Estudante que consulta oportunidades e submete candidaturas.',
  },
  {
    name: 'Company User',
    slug: 'company_user',
    description: 'Representante de uma ou mais empresas.',
  },
  {
    name: 'Administrator',
    slug: 'admin',
    description: 'Administrador responsável pela gestão da plataforma.',
  },
  {
    name: 'Super Administrator',
    slug: 'super_admin',
    description: 'Responsável pelo controlo administrativo global.',
  },
];

// --------------------------------------------------
// PERMISSIONS
// --------------------------------------------------

const permissions = [
  // USERS
  {
    name: 'users.read',
    description: 'Consultar utilizadores.',
    module: 'users',
  },
  {
    name: 'users.update',
    description: 'Actualizar dados dos utilizadores.',
    module: 'users',
  },
  {
    name: 'users.suspend',
    description: 'Suspender contas de utilizadores.',
    module: 'users',
  },
  {
    name: 'users.activate',
    description: 'Activar contas de utilizadores.',
    module: 'users',
  },
  {
    name: 'users.delete',
    description: 'Eliminar contas de utilizadores.',
    module: 'users',
  },

  // STUDENTS
  {
    name: 'students.read',
    description: 'Consultar perfis académicos.',
    module: 'students',
  },
  {
    name: 'students.update',
    description: 'Actualizar perfis académicos.',
    module: 'students',
  },
  {
    name: 'students.verify',
    description: 'Verificar dados académicos.',
    module: 'students',
  },
  {
    name: 'students.reject',
    description: 'Rejeitar a verificação académica.',
    module: 'students',
  },

  // COMPANIES
  {
    name: 'companies.read',
    description: 'Consultar empresas.',
    module: 'companies',
  },
  {
    name: 'companies.update',
    description: 'Actualizar dados empresariais.',
    module: 'companies',
  },
  {
    name: 'companies.approve',
    description: 'Aprovar empresas.',
    module: 'companies',
  },
  {
    name: 'companies.reject',
    description: 'Rejeitar empresas.',
    module: 'companies',
  },
  {
    name: 'companies.suspend',
    description: 'Suspender empresas.',
    module: 'companies',
  },

  // VACANCIES
  {
    name: 'vacancies.read',
    description: 'Consultar vagas.',
    module: 'vacancies',
  },
  {
    name: 'vacancies.create',
    description: 'Criar vagas.',
    module: 'vacancies',
  },
  {
    name: 'vacancies.update',
    description: 'Actualizar vagas.',
    module: 'vacancies',
  },
  {
    name: 'vacancies.publish',
    description: 'Publicar vagas.',
    module: 'vacancies',
  },
  {
    name: 'vacancies.close',
    description: 'Encerrar vagas.',
    module: 'vacancies',
  },
  {
    name: 'vacancies.archive',
    description: 'Arquivar vagas.',
    module: 'vacancies',
  },
  {
    name: 'vacancies.delete',
    description: 'Eliminar vagas.',
    module: 'vacancies',
  },

  // APPLICATIONS
  {
    name: 'applications.read',
    description: 'Consultar candidaturas.',
    module: 'applications',
  },
  {
    name: 'applications.create',
    description: 'Submeter candidaturas.',
    module: 'applications',
  },
  {
    name: 'applications.withdraw',
    description: 'Retirar candidaturas.',
    module: 'applications',
  },
  {
    name: 'applications.evaluate',
    description: 'Avaliar candidaturas.',
    module: 'applications',
  },
  {
    name: 'applications.update_status',
    description: 'Actualizar estados de candidaturas.',
    module: 'applications',
  },

  // ROLES AND PERMISSIONS
  {
    name: 'roles.read',
    description: 'Consultar roles.',
    module: 'roles',
  },
  {
    name: 'roles.manage',
    description: 'Gerir roles.',
    module: 'roles',
  },
  {
    name: 'permissions.read',
    description: 'Consultar permissões.',
    module: 'permissions',
  },
  {
    name: 'permissions.manage',
    description: 'Gerir permissões.',
    module: 'permissions',
  },

  // REPORTS
  {
    name: 'reports.read',
    description: 'Consultar denúncias.',
    module: 'reports',
  },
  {
    name: 'reports.manage',
    description: 'Gerir denúncias.',
    module: 'reports',
  },

  // ACTIVITY LOGS
  {
    name: 'activity_logs.read',
    description: 'Consultar registos de actividade.',
    module: 'activity_logs',
  },

  // SETTINGS
  {
    name: 'settings.read',
    description: 'Consultar configurações.',
    module: 'settings',
  },
  {
    name: 'settings.update',
    description: 'Actualizar configurações.',
    module: 'settings',
  },
];

// --------------------------------------------------
// ROLE PERMISSIONS
// --------------------------------------------------

const rolePermissions: Record<string, string[]> = {
  student: ['vacancies.read', 'applications.create', 'applications.withdraw'],

  company_user: [
    'vacancies.read',
    'vacancies.create',
    'vacancies.update',
    'vacancies.publish',
    'vacancies.close',
    'applications.read',
    'applications.evaluate',
    'applications.update_status',
  ],

  admin: [
    'users.read',
    'users.update',
    'users.suspend',
    'users.activate',

    'students.read',
    'students.update',
    'students.verify',
    'students.reject',

    'companies.read',
    'companies.update',
    'companies.approve',
    'companies.reject',
    'companies.suspend',

    'vacancies.read',
    'vacancies.update',
    'vacancies.publish',
    'vacancies.close',
    'vacancies.archive',
    'vacancies.delete',

    'applications.read',
    'applications.evaluate',
    'applications.update_status',

    'reports.read',
    'reports.manage',
    'activity_logs.read',
    'settings.read',
  ],

  super_admin: permissions.map((permission) => permission.name),
};

// --------------------------------------------------
// SECTORS
// --------------------------------------------------

const sectors = [
  {
    name: 'Tecnologia da Informação',
    slug: 'tecnologia-informacao',
    description:
      'Desenvolvimento de software, sistemas e serviços tecnológicos.',
  },
  {
    name: 'Telecomunicações',
    slug: 'telecomunicacoes',
    description: 'Serviços e infraestruturas de comunicação.',
  },
  {
    name: 'Educação',
    slug: 'educacao',
    description: 'Ensino, formação e investigação.',
  },
  {
    name: 'Saúde',
    slug: 'saude',
    description: 'Serviços e instituições de saúde.',
  },
  {
    name: 'Engenharia',
    slug: 'engenharia',
    description: 'Serviços de engenharia e projectos técnicos.',
  },
  {
    name: 'Construção Civil',
    slug: 'construcao-civil',
    description: 'Construção, obras e infraestruturas.',
  },
  {
    name: 'Finanças e Banca',
    slug: 'financas-banca',
    description: 'Serviços financeiros, bancários e contabilidade.',
  },
  {
    name: 'Comércio',
    slug: 'comercio',
    description: 'Comércio e distribuição de produtos.',
  },
  {
    name: 'Transportes e Logística',
    slug: 'transportes-logistica',
    description: 'Transporte, distribuição e gestão logística.',
  },
  {
    name: 'Energia',
    slug: 'energia',
    description: 'Produção, distribuição e serviços energéticos.',
  },
  {
    name: 'Agricultura',
    slug: 'agricultura',
    description: 'Produção agrícola e actividades relacionadas.',
  },
  {
    name: 'Hotelaria e Turismo',
    slug: 'hotelaria-turismo',
    description: 'Turismo, alojamento e restauração.',
  },
  {
    name: 'Comunicação e Marketing',
    slug: 'comunicacao-marketing',
    description: 'Publicidade, comunicação e marketing.',
  },
  {
    name: 'Administração Pública',
    slug: 'administracao-publica',
    description: 'Instituições e serviços públicos.',
  },
  {
    name: 'Indústria',
    slug: 'industria',
    description: 'Produção e transformação industrial.',
  },
];

// --------------------------------------------------
// PROVINCES
// --------------------------------------------------

const provinces = [
  { name: 'Bengo', code: 'BGO' },
  { name: 'Benguela', code: 'BGU' },
  { name: 'Bié', code: 'BIE' },
  { name: 'Cabinda', code: 'CAB' },
  { name: 'Cuando', code: 'CDO' },
  { name: 'Cubango', code: 'CUB' },
  { name: 'Cuanza Norte', code: 'CNO' },
  { name: 'Cuanza Sul', code: 'CSU' },
  { name: 'Cunene', code: 'CNN' },
  { name: 'Huambo', code: 'HUA' },
  { name: 'Huíla', code: 'HUI' },
  { name: 'Icolo e Bengo', code: 'IBE' },
  { name: 'Luanda', code: 'LUA' },
  { name: 'Lunda Norte', code: 'LNO' },
  { name: 'Lunda Sul', code: 'LSU' },
  { name: 'Malanje', code: 'MAL' },
  { name: 'Moxico', code: 'MOX' },
  { name: 'Moxico Leste', code: 'MLE' },
  { name: 'Namibe', code: 'NAM' },
  { name: 'Uíge', code: 'UIG' },
  { name: 'Zaire', code: 'ZAI' },
];

// --------------------------------------------------
// MUNICIPALITIES
// --------------------------------------------------

const municipalities = [
  { name: 'Belas', province: 'Luanda' },
  { name: 'Cacuaco', province: 'Luanda' },
  { name: 'Cazenga', province: 'Luanda' },
  { name: 'Ingombota', province: 'Luanda' },
  { name: 'Kilamba Kiaxi', province: 'Luanda' },
  { name: 'Talatona', province: 'Luanda' },
  { name: 'Viana', province: 'Luanda' },

  { name: 'Lobito', province: 'Benguela' },
  { name: 'Benguela', province: 'Benguela' },

  { name: 'Huambo', province: 'Huambo' },
  { name: 'Lubango', province: 'Huíla' },
  { name: 'Menongue', province: 'Cubango' },
];

// --------------------------------------------------
// SEED FUNCTIONS
// --------------------------------------------------

async function seedRoles() {
  console.log('Seeding roles...');

  for (const role of roles) {
    await prisma.role.upsert({
      where: {
        // name_slug: {
        //   name: role.name,
        //   slug: role.slug,
        // },
        name: role.name,
        slug: role.slug,
      },
      update: {
        description: role.description,
      },
      create: role,
    });
  }

  console.log(`${roles.length} roles processed.`);
}

async function seedPermissions() {
  console.log('Seeding permissions...');

  for (const permission of permissions) {
    const existing = await prisma.permission.findFirst({
      where: {
        name: permission.name,
      },
    });

    if (existing) {
      await prisma.permission.update({
        where: {
          id: existing.id,
        },
        data: {
          description: permission.description,
          module: permission.module,
        },
      });

      continue;
    }

    await prisma.permission.create({
      data: permission,
    });
  }

  console.log(`${permissions.length} permissions processed.`);
}

async function seedRolePermissions() {
  console.log('Seeding role permissions...');

  for (const [roleSlug, permissionNames] of Object.entries(rolePermissions)) {
    const role = await prisma.role.findFirst({
      where: {
        slug: roleSlug,
      },
    });

    if (!role) {
      throw new Error(`Role "${roleSlug}" não encontrado.`);
    }

    for (const permissionName of permissionNames) {
      const permission = await prisma.permission.findFirst({
        where: {
          name: permissionName,
        },
      });

      if (!permission) {
        throw new Error(`Permission "${permissionName}" não encontrada.`);
      }

      await prisma.role_Permission.upsert({
        where: {
          role_id_permission_id: {
            role_id: role.id,
            permission_id: permission.id,
          },
        },
        update: {},
        create: {
          role_id: role.id,
          permission_id: permission.id,
        },
      });
    }
  }

  console.log('Role permissions processed.');
}

async function seedSectors() {
  console.log('Seeding sectors...');

  for (const sector of sectors) {
    await prisma.sector.upsert({
      where: {
        slug: sector.slug,
      },
      update: {
        name: sector.name,
        description: sector.description,
        is_active: true,
      },
      create: {
        ...sector,
        is_active: true,
      },
    });
  }

  console.log(`${sectors.length} sectors processed.`);
}

async function seedProvinces() {
  console.log('Seeding provinces...');

  for (const province of provinces) {
    await prisma.province.upsert({
      where: {
        name: province.name,
      },
      update: {
        code: province.code,
      },
      create: province,
    });
  }

  console.log(`${provinces.length} provinces processed.`);
}

async function seedMunicipalities() {
  console.log('Seeding municipalities...');

  for (const municipality of municipalities) {
    const province = await prisma.province.findUnique({
      where: {
        name: municipality.province,
      },
    });

    if (!province) {
      throw new Error(`Province "${municipality.province}" não encontrada.`);
    }

    await prisma.municipality.upsert({
      where: {
        province_id_name: {
          province_id: province.id,
          name: municipality.name,
        },
      },
      update: {},
      create: {
        name: municipality.name,
        province_id: province.id,
      },
    });
  }

  console.log(`${municipalities.length} municipalities processed.`);
}

// --------------------------------------------------
// MAIN
// --------------------------------------------------

async function main() {
  console.log('\n================================');
  console.log('Kiaxi Vagas - Database Seed');
  console.log('================================\n');

  await seedRoles();
  await seedPermissions();
  await seedRolePermissions();

  await seedSectors();

  await seedProvinces();
  await seedMunicipalities();

  console.log('\nDatabase seeding completed successfully.');
}

main()
  .catch((error) => {
    console.error('Database seeding failed:', error);
    process.exitCode = 1;
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
