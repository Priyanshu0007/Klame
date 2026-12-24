import { useLocalSearchParams } from 'expo-router';

import { ScanEdges } from '@/screens/scan-edges';

export default function ScanEdgesRoute() {
  const { id, fresh } = useLocalSearchParams<{ id: string; fresh?: string }>();
  return <ScanEdges id={id} fresh={fresh === '1'} />;
}
