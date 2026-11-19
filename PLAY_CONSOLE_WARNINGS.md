# Play Console warnings — status and fix

Current app in Play: `14 (1.1.9)` in Closed testing (Alpha). Production track is still Inactive.

## 1. DEX code optimization is below our threshold (Obfuscation 1%)

- **Blocks the 1.1.9 Production rollout?** No. It sits under "For your next release".
- **Deadline:** Fix by **Feb 2027**.
- **Why it happens:** EAS production builds run without R8/ProGuard, so class names stay unobfuscated (1% vs the 25% threshold).
- **Fix for the next build:** enable `enableProguardInReleaseBuilds` via the `expo-build-properties` plugin in `mobile/app.json`, then rebuild the AAB.
- **Status:** `expo-build-properties` (`~58.0.12`) is now declared in `mobile/package.json` and the plugin is configured in `mobile/app.json`. It takes effect from the next EAS production build (a new version, e.g. `1.1.10` / `versionCode 15`).

## 2. Deprecated APIs or parameters for edge-to-edge (Android 15)

- **Blocks the 1.1.9 Production rollout?** No. No deadline shown.
- **Fix:** comes with a newer React Native / Expo SDK upgrade, not a manual code change.

## Consequence of not fixing

- Visibility and publishing capability can be affected only after the Feb 2027 deadline.
- No immediate rejection, no removal, no rollout block.

## Current decision

Promote `14 (1.1.9)` to Production now. Ship the ProGuard fix in the next version.
