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
  ios: {
    contentInset: "never",
    backgroundColor: "#f7f0e1",
    limitsNavigationsToAppBoundDomains: false,
  },
};

export default config;
