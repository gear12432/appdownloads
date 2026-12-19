import { listApks } from '@/lib/server/store';
import { getFirebaseClientConfig } from '@/lib/server/firebaseConfig';
import { AdminDashboardClient } from '@/components/AdminDashboardClient';

export const dynamic = 'force-dynamic';

export default async function AdminPage() {
  const [initialApks, firebaseConfig] = await Promise.all([
    listApks(),
    getFirebaseClientConfig(),
  ]);
  return (
    <AdminDashboardClient
      initialApks={initialApks}
      firebaseConfig={firebaseConfig}
    />
  );
}
