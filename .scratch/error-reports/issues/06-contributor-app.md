# 06: The contributor app's reports (later)

Status: needs-triage
Type: task
Who: Opus
Blocked by: 03

## The question

The contributor app (ADR 0006) is the contributor page's own build in a native Android shell, served on the phone from `https://localhost`. A report from it is a cross-site request to `https://www.para-commute.org/api/errors`, which ticket 02 refuses on purpose (`Sec-Fetch-Site`). Should the app report, and how?

## The likely shape

- The page is `contributor-app`, already in 02's schema.
- The Worker accepts a cross-site report only when `Origin` is exactly `https://localhost` and the user-agent is Android's WebView (`; wv)`). A `text/plain` beacon needs no preflight, so there is no CORS to answer.
- `startErrorReports('contributor-app')` in the APK's build (`mode === 'apk'`), posting to the site's full address.
- Native crashes (the `RideService` foreground service) are not seen by any of this. Google Play's own crash reports cover those once the app is on Play.

## Before it's ready

The owner says whether the contributor app should report at all, and the privacy paragraph covers it (it says "the app", so it does as written). Then this becomes `ready-for-agent`.

## Comments
