import { useLocalSearchParams } from 'expo-router';

import { DocumentScreen } from '@/screens/document';

export default function DocumentRoute() {
  const { id, details } = useLocalSearchParams<{ id: string; details?: string }>();
  return <DocumentScreen id={id} showDetails={details === '1'} />;
}
