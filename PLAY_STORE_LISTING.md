# Play Store Listing — Tanyora (Production release)

Everything below is ready to paste. Every claim matches a screen that actually ships in the app
(Home, My Files, Upload, Shared, Profile, built-in player, Report). Nothing the app does not do
is described here — that is the single most common reason a first production release gets rejected.

## 1. Store listing (paste as-is)

**App name (30 max):** `Tanyora – Cloud File Sharing`

**Short description (80 max):**
```text
Upload files, get share links, and open shared videos, audio, photos and PDFs.
```

**Full description:**
```text
Tanyora is a cloud file sharing app for Android. Upload once, share with a link, and open
shared files without downloading repeated copies.

What you can do
• Upload videos, audio, photos and PDFs from your phone
• Get a share link for every file in one tap
• Choose how long a link stays open: 1 hour, 24 hours, 7 days, 30 days or never
• See everything you have uploaded in My Files, with size and expiry
• Open files shared with you in Shared
• Built-in player for videos and audio, with photo and PDF viewing
• Report anything shared with you that should not have been
• Edit your name and profile photo in Profile

Your account works on tanyora.com and in this app, so your uploads and links stay the same
on both. Your files are transferred over an encrypted connection. You can delete your account
and your files at any time from Profile, or from https://tanyora.com/delete-account.

Please upload only content you own or have permission to share.
```

**Category:** Tools
**Privacy policy URL:** https://tanyora.com/privacy
**Account deletion URL:** https://tanyora.com/delete-account
**Support email:** tanyora@support.com (confirm this mailbox receives mail before submitting)

## 2. App content declarations (these must match the shipped app)

**Ads: Yes.** The app shows Google AdMob ads (`react-native-google-mobile-ads` is installed and
live units are configured). Declaring "no ads" is a policy violation and a likely rejection.

**Data safety — declare these:**
- Collected: email address, name and profile photo (you set them), the files you upload, app
  activity (uploads, shares, views)
- Advertisements: an advertising ID / device identifier is used by Google AdMob to serve ads
- Data is encrypted in transit
- Users can request deletion (in-app Profile, plus the account deletion page)
- Do not declare anything you have not actually wired up; the four items above are what ships

**Content rating questionnaire:** answer honestly. User-generated content = **Yes**. The app has a
Report action on shared files, so report controls = **Yes**. Keep the moderation process
operational — a reviewer who tests the report flow must get a response path (support email).

**Target audience and content:** keep it **18+** (or 13+ with no child-directed marketing). The app
shows ads and user-uploaded content, so do not select "designed for children" — that pulls in the
family policy and a child-consent requirement the app does not meet.

**Secure storage / other:** only tick boxes that are true for the build you upload.

## 3. Exact order to go live (Production)

1. Play Console → **Publishing overview**. Production access is already granted, so the
   Production track is open.
2. **Testing → Production → Create new release.**
3. Upload the AAB (`tanyora-1.1.9.aab`, version code 14, or the newer one if built) and set the
   release name and release notes (paste the short description).
4. Complete the **store listing** (section 1) for at least one language — English (United States)
   is enough to start.
5. Complete **Main store listing** assets: app icon, feature graphic, and at least 2 phone
   screenshots. These must come from the real app, not mock-ups.
6. Clear every **App content** task that is still open: privacy policy, data safety, content
   rating, ads declaration, target audience. Any one of these left blank keeps the Submit button
   greyed out.
7. **Save → Review release → Start rollout to Production.** Pick a percentage (100% is fine for a
   small app) — the app becomes publicly searchable after Google's review, not before.
8. Watch **Publishing overview** for the review outcome; a first production release usually takes
   a few days and can take longer if Google asks for more information.

## 4. Before you press rollout — real-device checks

- Log out, then **Continue with Google** twice: the account list should appear each time, and a
  different account should be selectable. (The code fix for this is in the source; it is only in a
  build that was compiled after the fix — see the version note below.)
- Upload a file, open the share link on another phone, play a video, let it pass the first
  30 seconds, then press back — the follow-up ad should appear.
- Profile → change name and avatar; the avatar upload must succeed.
- Delete-account flow should reach the website page and complete.

## Version note

The last built bundle is **1.1.9 / version code 14**. The Google account-picker fix (sign out of
Google before signing in again) was added to the source **after** that build, so it is not inside
1.1.9. Publishing 1.1.9 goes live fastest but ships without that fix; building 1.1.10 first
includes it. Decide this before uploading, because replacing a public release means a new review.

## Operator and contact
Support contact: tanyora@support.com. Intended public host: tanyora.com.
No approval is guaranteed by Google; these notes only remove the avoidable mistakes.
