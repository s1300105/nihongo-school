const fs = require("node:fs"),
  path = require("node:path");
module.exports = async (base, hook, world, jsx) =>
  (
    await require("esbuild").build({
      nodePaths: require.resolve.paths("three"),
      alias: { react: path.dirname(require.resolve("react/package.json")) },
      stdin: {
        loader: "tsx",
        resolveDir: base,
        contents:
          jsx ??
          `import {createRoot} from 'react-dom/client';import {JourneyMap} from './components/journey/map';createRoot(document.body).render(<JourneyMap region={location.search.slice(1).split(",")[0]} done={0} quality="high"/>)`,
      },
      jsx: "automatic",
      bundle: true,
      write: false,
      define: { "process.env.NODE_ENV": '"production"' },
      plugins: [
        {
          name: "entry",
          setup(b) {
            if (world)
              b.onLoad({ filter: /journey\/world\.ts$/ }, (a) => ({
                loader: "ts",
                contents: world(fs.readFileSync(a.path, "utf8")),
              }));
            b.onLoad({ filter: /journey\/scene\.ts$/ }, (a) => ({
              loader: "ts",
              contents: hook(fs.readFileSync(a.path, "utf8")),
            }));
            b.onResolve(
              { filter: /^@\/(lib\/|components\/kappa-show)/ },
              (a) => ({
                path:
                  base +
                  a.path.slice(1) +
                  (a.path.endsWith("kappa-show") ? ".tsx" : ".ts"),
              }),
            );
            b.onResolve(
              {
                filter:
                  /^(next\/navigation|next\/link|@\/components\/.*|\.\/(overview|arrival|town-movie))$/,
              },
              (a) => ({ path: a.path, namespace: "ui" }),
            );
            b.onLoad({ filter: /.*/, namespace: "ui" }, () => ({
              contents:
                "const f=()=>null;export default f;export const useRouter=()=>({prefetch:()=>{}});export {f as prepareSpeech,f as Furigana,f as speak,f as stopSpeaking,f as beginTrip,f as endTrip,f as tripInto,f as tripOver,f as ArrivalGreeting,f as btn,f as Mascot,f as prefetchMascot,f as LessonCode,f as RoadTalk,f as RegionOverview,f as TownMovie}",
            }));
          },
        },
      ],
    })
  ).outputFiles[0].text;
