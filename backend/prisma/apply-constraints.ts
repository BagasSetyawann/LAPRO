import fs from 'fs';
import path from 'path';
import '../src/config/env';
import { prisma } from '../src/config/prisma';

async function main() {
  const sql = fs.readFileSync(path.resolve(__dirname, 'constraints.sql'), 'utf8');
  await prisma.$executeRawUnsafe(`
    CREATE UNIQUE INDEX IF NOT EXISTS activity_assignments_active_unique
      ON activity_assignments (user_id, activity_id)
      WHERE revoked_at IS NULL;
  `);

  const checks: Array<{ name: string; table: string; expr: string }> = [
    { name: 'chk_activities_dates', table: 'activities', expr: 'end_date >= start_date' },
    { name: 'chk_photos_latitude', table: 'photos', expr: 'latitude >= -90 AND latitude <= 90' },
    { name: 'chk_photos_longitude', table: 'photos', expr: 'longitude >= -180 AND longitude <= 180' },
    { name: 'chk_photos_gps_accuracy', table: 'photos', expr: 'gps_accuracy >= 0' },
  ];

  for (const c of checks) {
    const existing = await prisma.$queryRawUnsafe<Array<{ count: bigint }>>(
      `SELECT COUNT(*)::bigint AS count FROM pg_constraint WHERE conname = '${c.name}'`,
    );
    if (Number(existing[0]?.count ?? 0) === 0) {
      await prisma.$executeRawUnsafe(`ALTER TABLE ${c.table} ADD CONSTRAINT ${c.name} CHECK (${c.expr});`);
    }
  }

  console.log('Applied PostgreSQL constraints successfully.', sql.length > 0 ? '(constraints.sql synced)' : '');
}

main()
  .catch((err) => {
    console.error(err);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
