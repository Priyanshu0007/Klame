import { useLocalSearchParams } from 'expo-router';

import { ScanScreen } from '@/screens/scan';

export default function ScanRoute() {
  const { into, retake } = useLocalSearchParams<{ into?: string; retake?: string }>();
  return <ScanScreen into={into} retake={retake} />;
}
