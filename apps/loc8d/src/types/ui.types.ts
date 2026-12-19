import { ReactNode } from "react";

// ─── SLabel ─────────────────────────────────────────────────────────────────
export interface SLabelProps {
  children: ReactNode;
  color?: string;
  className?: string;
  htmlFor?: string;
}

// ─── FlagItem ───────────────────────────────────────────────────────────────
export type FlagType = "danger" | "warning" | "ok" | "info";

export interface FlagItemProps {
  type: FlagType | string;
  text: ReactNode;
}

// ─── MetricRow ──────────────────────────────────────────────────────────────
export interface MetricRowProps {
  label: ReactNode;
  value: ReactNode;
  sub?: ReactNode;
  color?: string;
  bold?: boolean;
}

// ─── InputField ─────────────────────────────────────────────────────────────
export interface InputFieldProps {
  label: ReactNode;
  /** number inputs accept null to represent a genuinely empty field —
   *  don't coalesce to 0 upstream or "cleared" becomes indistinguishable
   *  from "zero". */
  value: number | string | null;
  onChange: (value: number | string | null) => void;
  type?: string;
  prefix?: string;
  suffix?: string;
  min?: number;
  max?: number;
  step?: number;
  helper?: ReactNode;
  locked?: boolean;
  lockNote?: ReactNode;
  /** Extra classes merged onto the label, used to reserve a fixed label
   *  height so inputs in the same row align even when labels wrap to
   *  different numbers of lines. */
  labelClassName?: string;
  /** When explicitly false, the field renders blank (placeholder only)
   *  instead of its real numeric value, and shows untouchedHint if given —
   *  the number-input counterpart to a select's blank-until-chosen state.
   *  Omit this prop entirely to keep the old always-show-the-value behavior. */
  touched?: boolean;
  placeholder?: string;
  /** Small hint shown only while touched === false, e.g. "Tap to enter a number". */
  untouchedHint?: ReactNode;
}

// ─── SelectField ────────────────────────────────────────────────────────────
export interface SelectOption {
  value: string | number;
  label: string;
  disabled?: boolean;
  disabledLabel?: string;
}

export interface SelectFieldProps {
  label: ReactNode;
  value?: string | number | null;
  onChange?: (value: string) => void;
  options?: SelectOption[];
  groups?: { label: string; options: SelectOption[] }[];
  helper?: ReactNode;
  collapsed?: boolean;
  onExpand?: () => void;
  /** Shown as a disabled, unselectable option when `value` is empty/null, lets a
   *  field render with nothing chosen instead of silently defaulting to the first
   *  option, so the user is visibly prompted to pick. */
  placeholder?: string;
}

// ─── GradedSlider ───────────────────────────────────────────────────────────
export interface GradedSliderMark {
  value: number;
  label: string;
}

export interface GradedSliderProps {
  label: ReactNode;
  value: number;
  onChange: (value: number) => void;
  marks: GradedSliderMark[];
  step?: number;
  helper?: ReactNode;
  leftHint?: ReactNode;
  rightHint?: ReactNode;
  disabled?: boolean;
  tone?: "accent" | "ok" | "warning" | "danger" | "info";
  /** When explicitly false, the slider gets a dashed highlight border, a
   *  dimmed thumb/track, and shows untouchedHint, a drag affordance since
   *  a range input can't render "blank" the way a select or number field can.
   *  Omit this prop entirely to keep the old always-plain behavior. */
  touched?: boolean;
  /** Small hint shown only while touched === false, e.g. "Drag to answer". */
  untouchedHint?: ReactNode;
}

// ─── RangeSlider ────────────────────────────────────────────────────────────
export interface RangeSliderProps {
  label?: ReactNode;
  value: number;
  min: number;
  max: number;
  step?: number;
  onChange: (value: number) => void;
  /** CSS color value for the filled track/thumb ring. Defaults to
   *  var(--aqua-5, var(--color-wave-accent)) if omitted. */
  color?: string;
  /** Optional content rendered directly below the pill. */
  children?: ReactNode;
  disabled?: boolean;
  ariaLabel?: string;
  startLabel?: string;
  endLabel?: string;
  valueLabel?: string | ((value: number) => string);
  valueText?: string;
  className?: string;
}

// ─── RunButton ──────────────────────────────────────────────────────────────
export interface RunButtonProps {
  onRun: () => void;
  color?: string;
  label?: string;
  disabled?: boolean;
}

// ─── LinkBadge ──────────────────────────────────────────────────────────────
export interface LinkBadgeProps {
  source: ReactNode;
  value: ReactNode;
}

// ─── MiniTab ────────────────────────────────────────────────────────────────
export interface MiniTabTab {
  id: string;
  label: string;
}

export interface MiniTabProps {
  tabs: MiniTabTab[];
  active: string;
  onSelect: (id: string) => void;
  color?: string;
  /** Tab ids that should pulse with the wave-glimmer animation to draw attention. */
  glimmerIds?: string[];
}

// ─── AnsweredGroupCard ──────────────────────────────────────────────────────
export interface AnsweredGroupCardProps {
  /** Header text shown in both the expanded and collapsed states. */
  title: ReactNode;
  /** Matches SLabel's `color` prop, e.g. the gold accent the PPS tabs use. */
  color?: string;
  /** True once every gating field in this group has been explicitly
   *  answered, collapses the card into a compact, re-openable summary. */
  collapsed: boolean;
  onExpand: () => void;
  /** Short recap shown only in the collapsed state, e.g.
   *  "2 concurrent projects · 40% liquidity · Established lender". */
  summary?: ReactNode;
  /** Optional score chip (e.g. an AxisReadout) rendered in the card's header,
   *  in both the collapsed and expanded states, lets the card carry its own
   *  score inline instead of the tab rendering it as a separate element. */
  score?: ReactNode;
  children: ReactNode;
}

// ─── SegmentedControl ───────────────────────────────────────────────────────
export interface SegmentedControlOption {
  value: number;
  label: string;
}

export interface SegmentedControlProps {
  options: SegmentedControlOption[];
  value: number;
  onChange: (value: number) => void;
  ariaLabel: string;
  /** When explicitly false, no option renders as selected and each option
   *  gets a dashed/dimmed untouched treatment, the discrete-strip
   *  counterpart to a select's blank-until-chosen placeholder state.
   *  Omit this prop entirely to keep PVS's original always-show-the-
   *  current-value behavior. */
  touched?: boolean;
  disabled?: boolean;
}
