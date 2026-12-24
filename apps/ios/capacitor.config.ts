import type { CapacitorConfig } from "@capacitor/cli";

// The iOS app is a shell around the production web app (docs/システム構成.md, section 9):
// it opens the live site, so screens, the 3D towns and the lessons stay the same as on the web
// and reach iPhones without an app update. www/ holds only the page shown when there is no network.
const config: CapacitorConfig = {
  appId: "app.nihongoschool.ios",
  appName: "Nihongo School",
  webDir: "www",
  server: {
    url: "https://nihongoschool.vercel.app/home",
    errorPath: "offline.html",
  },
  // The site tells the app apart by this mark (apps/web/src/lib/native-ua.ts), to leave out what the
  // App Store does not allow inside an app (the Paddle checkout, the development switcher).
  appendUserAgent: "NihongoSchoolApp/1",
  ios: {
    contentInset: "never",
    backgroundColor: "#f4ecdb",
    limitsNavigationsToAppBoundDomains: false,
  },
};

export default config;
