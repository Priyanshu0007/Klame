import { useLocalSearchParams } from 'expo-router';

import { ScanReview } from '@/screens/scan-review';

export default function ScanReviewRoute() {
  const { into, at } = useLocalSearchParams<{ into?: string; at?: string }>();
  return <ScanReview into={into} at={at} />;
}
