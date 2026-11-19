import { useState } from "react";
import { StyleSheet, Text, View } from "react-native";
import { BannerAd, BannerAdSize, TestIds } from "react-native-google-mobile-ads";
import { ADS } from "../lib/config";

/** Small labelled 320x50 banner placed between sections; collapses fully when no ad loads. */
export function InlineBanner() {
  const [loaded, setLoaded] = useState(false);
  const [failed, setFailed] = useState(false);
  if (failed) return null;
  return <View style={[s.wrap, !loaded && s.hidden]} accessibilityLabel="Advertisement">
    {loaded && <Text style={s.label}>Advertisement</Text>}
    <BannerAd unitId={__DEV__ ? TestIds.BANNER : ADS.banner} size={BannerAdSize.BANNER}
      onAdLoaded={() => setLoaded(true)} onAdFailedToLoad={() => setFailed(true)} />
  </View>;
}

const s = StyleSheet.create({
  wrap: { alignItems: "center", alignSelf: "stretch", marginVertical: 12, gap: 4, overflow: "hidden" },
  hidden: { height: 1, marginVertical: 0, opacity: 0 },
  label: { fontSize: 10, color: "#8A94A6" },
});
