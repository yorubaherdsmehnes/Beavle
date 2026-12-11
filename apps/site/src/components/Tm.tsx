// Adds the superscript TM after each module name in a piece of text.
const NAMES = /(iDRAW|EstimOS|LOC8d|WaVES|SiteOS|OrbitOS)/g;

export function WithTm({ text }: { text: string }) {
  // split() with a capture group puts the matched names at the odd indexes.
  return (
    <>
      {text.split(NAMES).map((part, i) =>
        i % 2 === 1 ? (
          <span key={i}>
            {part}
            <span className="tm">TM</span>
          </span>
        ) : (
          part
        ),
      )}
    </>
  );
}
