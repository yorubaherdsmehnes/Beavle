import { ModuleWordmark, type ModuleName } from "./ModuleWordmark";

// Swaps each module name in a piece of text for its wordmark, with the superscript TM after it.
const NAMES = /(iDRAW|EstimOS|LOC8d|WaVES|SiteOS|OrbitOS)/g;

export function WithTm({ text }: { text: string }) {
  // split() with a capture group puts the matched names at the odd indexes.
  return (
    <>
      {text.split(NAMES).map((part, i) =>
        i % 2 === 1 ? <ModuleWordmark key={i} name={part as ModuleName} /> : part,
      )}
    </>
  );
}
