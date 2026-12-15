import SLabel from "./SLabel";
import { InputFieldProps } from "../types/ui.types";
import { useFormattedNumberInput } from "./useFormattedNumberInput";

const InputField = ({
  label,
  value,
  onChange,
  type = "number",
  prefix,
  suffix,
  min,
  max,
  step = 1,
  helper,
  locked,
  lockNote,
  labelClassName,
  touched,
  placeholder,
  untouchedHint,
}: InputFieldProps) => {
  const isNumber = type === "number";
  const { display, handleChange } = useFormattedNumberInput(
    isNumber ? (value === null ? null : Number(value)) : 0,
    (v) => onChange(v)
  );

  // touched is opt-in: only fields that explicitly pass it get the
  // blank-until-answered treatment. Everywhere else in the app that doesn't
  // pass this prop keeps showing its real value immediately, unchanged.
  const isUntouched = touched === false;
  const shownValue = isNumber ? (isUntouched ? "" : display) : (value ?? "");

  return (
    <div className="mb-3.5 flex flex-col text-12">
      <SLabel className={labelClassName}>{label}</SLabel>

      {locked && lockNote && (
        <div className="mb-1 mt-1 flex items-center gap-1 font-mono text-12 text-wave-accent">
          {lockNote}
        </div>
      )}

      {/* Added w-full and mt-1 for better spacing away from the label */}
      <div className="relative mt-1 flex w-full items-center">
        {prefix && (
          // Added top-1/2 and -translate-y-1/2 for perfect vertical centering
          <span className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 font-mono text-xs text-wave-secondary">
            {prefix}
          </span>
        )}

        <input
          type={isNumber ? "text" : type}
          inputMode={isNumber ? "decimal" : undefined}
          value={shownValue}
          placeholder={placeholder}
          min={min}
          max={max}
          step={step}
          readOnly={locked}
          onChange={(e) => {
            if (locked) return;
            if (isNumber) {
              handleChange(e);
            } else {
              onChange(e.target.value);
            }
          }}
          onFocus={(e) => isNumber && e.target.select()}
          className={`w-full appearance-none box-border rounded-control border py-[11px] text-18 font-mono outline-none 
            transition-shadow duration-150 ease-out m-0
            ${prefix ? "pl-8" : "pl-3"} ${suffix ? "pr-10" : "pr-3"}
            ${locked
              ? "border-wave-accent/50 bg-wave-accent/10 text-wave-accent"
              : "border-wave-border bg-wave-border-light text-wave-primary shadow-[var(--shadow-input-inset)] focus:border-wave-accent focus:bg-wave-surface focus:shadow-[0_0_0_4px_rgba(76,95,255,0.18)]"}`}
        />

        {suffix && (
          // Added top-1/2 and -translate-y-1/2 for perfect vertical centering
          <span className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 font-mono text-14 text-wave-secondary">
            {suffix}
          </span>
        )}
      </div>

      {isUntouched && untouchedHint ? (
        <div className="mt-1.5 flex items-center gap-1 text-14 leading-relaxed text-wave-accent">
          {untouchedHint}
        </div>
      ) : (
        helper && (
          <div className="mt-1.5 text-14 leading-relaxed text-wave-dim">
            {helper}
          </div>
        )
      )}
    </div>
  );
};

export default InputField;