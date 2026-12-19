import { listApks } from '@/lib/server/store';
import { getFirebaseClientConfig } from '@/lib/server/firebaseConfig';
import { StorefrontClient } from '@/components/StorefrontClient';

export const dynamic = 'force-dynamic';

export default async function HomePage() {
  const [initialApks, firebaseConfig] = await Promise.all([
    listApks(),
    getFirebaseClientConfig(),
  ]);
  return (
    <StorefrontClient
      initialApks={initialApks}
      firebaseConfig={firebaseConfig}
    />
  );
}
