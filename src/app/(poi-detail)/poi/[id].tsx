/** Route động cho chi tiết POI; chỉ đọc params và ghép feature screen. */
import { useLocalSearchParams, useRouter } from "expo-router";

import PoiDetailScreen from "@/features/poi-detail/components/PoiDetailScreen";
import { AUTOMATIC_NARRATION_ROUTE_SOURCE } from "@/features/poi-detail/constants/poi-detail-route";

export default function PoiDetailRoute() {
  const {
    id,
    narrationLanguageCode,
    narrationSource,
    qrCode,
    requestedLanguageCode,
  } = useLocalSearchParams<{
    id: string;
    narrationLanguageCode?: string;
    narrationSource?: string;
    qrCode?: string;
    requestedLanguageCode?: string;
  }>();
  const router = useRouter();
  const isAutomaticNarration =
    narrationSource === AUTOMATIC_NARRATION_ROUTE_SOURCE;

  return (
    <PoiDetailScreen
      isAutomaticNarration={isAutomaticNarration}
      onBack={() => router.back()}
      poiId={id}
      sourceNarrationLanguageCode={narrationLanguageCode}
      sourceQrCode={qrCode}
      sourceRequestedLanguageCode={requestedLanguageCode}
    />
  );
}
