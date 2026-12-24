// Only patch the in-memory test bundle. Preserve the app's own trial radius
// for timing runs, and override it for controlled frame comparisons.
module.exports = function reach(source, trial, hold = false) {
  const initial = source.match(
    /^ *let reach = \((?:entrance && ENTRANCE_REACH|narrow && FIRST_REACH).*\) \|\| REACH_MAP;$/gm,
  );
  if (
    initial?.length !== 1 ||
    !source.includes("const REACH_MAP = 50;") ||
    source.split("widen(dt);").length !== 2
  )
    throw Error("Check scene.ts initial reach and widen hooks");
  const result = source.replace(initial[0], () => initial[0] + "\n" + trial);
  return hold ? result.replace("widen(dt);", "") : result;
};
