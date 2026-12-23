import { useLocalSearchParams } from 'expo-router';

import { Reader } from '@/screens/reader';

export default function ReaderRoute() {
  const { id, page, scale, x, y } = useLocalSearchParams<{
    id: string;
    page?: string;
    scale?: string;
    x?: string;
    y?: string;
  }>();
  return (
    <Reader
      id={id}
      firstPage={Number(page ?? 0)}
      pinched={scale ? { scale: Number(scale), x: Number(x), y: Number(y) } : undefined}
    />
  );
}
