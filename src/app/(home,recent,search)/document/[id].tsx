import { useLocalSearchParams } from 'expo-router';

import { DocumentScreen } from '@/screens/document';

export default function DocumentRoute() {
  const { id } = useLocalSearchParams<{ id: string }>();
  return <DocumentScreen id={id} />;
}
