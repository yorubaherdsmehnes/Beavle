import { SLabelProps } from "../types/ui.types";

const SLabel = ({ children, color, className, htmlFor }: SLabelProps) => {
  return (
    <label
      htmlFor={htmlFor}
      className={`mb-2 block font-mono text-12 uppercase tracking-[0.15em] text-wave-dim${
        className ? ` ${className}` : ""
      }`}
      style={color ? { color } : undefined}
    >
      {children}
    </label>
  );
};

export default SLabel;