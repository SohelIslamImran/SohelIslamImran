import { Input } from "@base-ui/react/input";
import { AnimatePresence, motion } from "motion/react";
import { useLayoutEffect, useRef, type ReactNode } from "react";
import { useLiveReducedMotion } from "../shell/use-live-reduced-motion";
import { cn } from "../../../lib/utils";
import { REDUCED, SPRING_SNAPPY } from "../motion";
import { useField } from "../draft/context";
import { FieldFrame, describedBy, fieldId, useFieldIssueFeedback } from "./FieldFrame";
import {
	InputShell,
	identifierAttributes,
	inputAttributes,
	inputClass,
	proseAttributes,
} from "./InputShell";
import { MailIcon } from "./field-icons";
import { toSingleLine } from "./field-logic";

interface BaseFieldProps {
	path: string;
	label: ReactNode;
	description?: ReactNode;
	placeholder?: string;
	/** Soft limit shown as a counter; the validator owns hard limits. */
	maxLength?: number;
	/** Store `undefined` instead of "" when cleared (optional string fields). */
	optional?: boolean;
	className?: string;
	disabled?: boolean;
	required?: boolean;
}

export interface TextFieldProps extends BaseFieldProps {
	type?: "text" | "email" | "url" | "search" | "date";
	inputMode?: React.HTMLAttributes<HTMLInputElement>["inputMode"];
	autoComplete?: string;
	autoCapitalize?: string;
	spellCheck?: boolean;
	/** Monospace input, for slugs, ids, hrefs. */
	mono?: boolean;
	prefix?: ReactNode;
	leading?: ReactNode;
	trailing?: ReactNode;
	valueOverride?: string;
}

export function Counter({
	length,
	max,
	unit = "chars",
}: {
	length: number;
	max?: number;
	unit?: "chars" | "items";
}) {
	const reduced = useLiveReducedMotion();
	if (!max || length < Math.ceil(max * 0.8)) return null;
	const remaining = max - length;
	const count =
		unit === "items" ? length : remaining < 0 ? `${-remaining} over` : `${remaining} left`;
	return (
		<span
			className="cms-counter group/counter inline-flex items-center gap-[5px] text-[11.5px] whitespace-nowrap text-muted-foreground tabular-nums data-[over]:text-destructive"
			data-over={remaining < 0 || undefined}
			aria-label={`${length} of ${max} ${unit === "chars" ? "characters" : "items"}`}
		>
			<svg
				viewBox="0 0 14 14"
				aria-hidden="true"
				className="size-3.5 -rotate-90 fill-none stroke-current stroke-[2] [stroke-linecap:round]"
			>
				<circle cx="7" cy="7" r="5.5" className="opacity-20" />
				<circle
					cx="7"
					cy="7"
					r="5.5"
					pathLength="1"
					strokeDasharray="1"
					strokeDashoffset={Math.max(0, remaining / max)}
					className="stroke-primary-text group-data-[over]/counter:stroke-destructive"
				/>
			</svg>
			<span>
				<AnimatePresence initial={false}>
					<motion.span
						key={count}
						className="inline-block"
						initial={{ opacity: 0.5, y: reduced ? 0 : 3 }}
						animate={{ opacity: 1, y: 0 }}
						transition={reduced ? REDUCED : SPRING_SNAPPY}
					>
						{count}
					</motion.span>
				</AnimatePresence>
				{unit === "items" ? `/${max}` : null}
			</span>
		</span>
	);
}

export function TextField({
	path,
	label,
	description,
	placeholder,
	maxLength,
	optional,
	className,
	disabled,
	type = "text",
	inputMode,
	autoComplete = "off",
	autoCapitalize,
	spellCheck,
	mono,
	prefix,
	leading,
	trailing,
	required,
	valueOverride,
}: TextFieldProps) {
	const field = useField<string | undefined>(path);
	const value = valueOverride ?? field.value ?? "";
	const id = fieldId(path);
	const prefixId = prefix ? `${id}-prefix` : undefined;
	const attributes: typeof inputAttributes &
		Pick<React.InputHTMLAttributes<HTMLInputElement>, "autoCapitalize"> =
		type === "date"
			? inputAttributes
			: mono || type === "email" || type === "url" || spellCheck === false
				? identifierAttributes
				: proseAttributes;
	const { issues, onFocus, onBlur } = useFieldIssueFeedback(field.issues, value);
	return (
		<FieldFrame
			path={path}
			label={label}
			description={description}
			optional={optional}
			issues={issues}
			changed={field.changed}
			onRevert={field.revert}
			meta={<Counter length={value.length} max={maxLength} />}
			className={className}
		>
			<InputShell
				prefix={prefix}
				leading={leading ?? (type === "email" ? <MailIcon /> : undefined)}
				trailing={trailing}
				invalid={issues.length > 0}
				disabled={disabled}
			>
				{prefixId ? (
					<span id={prefixId} className="sr-only">
						Path prefix {prefix}
					</span>
				) : null}
				<Input
					{...attributes}
					id={id}
					type={type}
					value={value}
					placeholder={placeholder}
					disabled={disabled}
					aria-required={required || undefined}
					inputMode={inputMode ?? (type === "email" ? "email" : undefined)}
					autoComplete={autoComplete}
					autoCapitalize={autoCapitalize ?? attributes.autoCapitalize}
					aria-invalid={issues.length > 0 || undefined}
					aria-describedby={
						cn(prefixId, describedBy(path, Boolean(description), issues)) || undefined
					}
					data-settle-issues=""
					onFocus={onFocus}
					onBlur={onBlur}
					onChange={(event) => {
						const next = event.currentTarget.value;
						field.set(optional && next === "" ? undefined : next);
					}}
					className={cn(inputClass, mono && "cms-input-mono")}
				/>
			</InputShell>
		</FieldFrame>
	);
}

export interface TextAreaFieldProps extends BaseFieldProps {
	rows?: number;
}

function AutoGrowingTextArea({
	path,
	label,
	description,
	placeholder,
	maxLength,
	optional,
	className,
	disabled,
	rows,
	required,
	singleLine,
}: BaseFieldProps & {
	rows: number;
	singleLine: boolean;
}) {
	const field = useField<string | undefined>(path);
	const value = field.value ?? "";
	const { issues, onFocus, onBlur } = useFieldIssueFeedback(field.issues, value);
	const textarea = useRef<HTMLTextAreaElement>(null);
	useLayoutEffect(() => {
		const element = textarea.current;
		if (!element || CSS.supports("field-sizing", "content")) return;
		element.style.height = "auto";
		element.style.height = `${element.scrollHeight + 2}px`;
	}, [value]);
	return (
		<FieldFrame
			path={path}
			label={label}
			description={description}
			optional={optional}
			issues={issues}
			changed={field.changed}
			onRevert={field.revert}
			meta={<Counter length={value.length} max={maxLength} />}
			className={className}
		>
			<InputShell multiline invalid={issues.length > 0} disabled={disabled}>
				<textarea
					{...proseAttributes}
					ref={textarea}
					id={fieldId(path)}
					rows={rows}
					style={singleLine ? undefined : { minBlockSize: `calc(${rows}lh + 18px)` }}
					value={value}
					placeholder={placeholder}
					disabled={disabled}
					aria-required={required || undefined}
					aria-invalid={issues.length > 0 || undefined}
					aria-describedby={describedBy(path, Boolean(description), issues)}
					onKeyDown={
						singleLine
							? (event) => {
									if (event.key === "Enter" && !event.nativeEvent.isComposing)
										event.preventDefault();
								}
							: undefined
					}
					data-settle-issues=""
					onFocus={onFocus}
					onBlur={onBlur}
					onChange={(event) => {
						const raw = event.currentTarget.value;
						const next = singleLine ? toSingleLine(raw) : raw;
						field.set(optional && next === "" ? undefined : next);
					}}
					className={cn(inputClass, "cms-textarea", singleLine && "cms-textarea-single")}
				/>
			</InputShell>
		</FieldFrame>
	);
}

/** Auto-growing multiline textarea for prose. */
export function TextAreaField({ rows = 3, ...props }: TextAreaFieldProps) {
	return <AutoGrowingTextArea {...props} rows={rows} singleLine={false} />;
}

/**
 * Single-line wrapping text field (headlines, roles): Return does nothing,
 * pasted line breaks become spaces, and the box starts at the height of a text input.
 */
export function WrappingLineField(props: BaseFieldProps) {
	return <AutoGrowingTextArea {...props} rows={1} singleLine />;
}

export interface NumberFieldProps extends Omit<BaseFieldProps, "maxLength"> {
	min?: number;
	max?: number;
	step?: number | "any";
	suffix?: string;
}

/** Optional numeric value; an empty input stores `undefined`. */
export function NumberField({
	path,
	label,
	description,
	placeholder,
	className,
	disabled,
	optional,
	min,
	max,
	step = "any",
	suffix,
}: NumberFieldProps) {
	const field = useField<number | undefined>(path);
	const { issues, onFocus, onBlur } = useFieldIssueFeedback(field.issues, field.value ?? "");
	return (
		<FieldFrame
			path={path}
			label={label}
			description={description}
			optional={optional}
			issues={issues}
			changed={field.changed}
			onRevert={field.revert}
			className={className}
		>
			<InputShell
				invalid={issues.length > 0}
				disabled={disabled}
				trailing={
					suffix ? (
						<span className="pe-1.5 text-[13px] text-muted-foreground">{suffix}</span>
					) : undefined
				}
			>
				<Input
					{...inputAttributes}
					spellCheck={false}
					id={fieldId(path)}
					type="number"
					inputMode="decimal"
					value={field.value ?? ""}
					placeholder={placeholder}
					disabled={disabled}
					min={min}
					max={max}
					step={step}
					aria-invalid={issues.length > 0 || undefined}
					aria-describedby={describedBy(path, Boolean(description), issues)}
					data-settle-issues=""
					onFocus={onFocus}
					onBlur={onBlur}
					onChange={(event) => {
						const raw = event.currentTarget.value;
						const parsed = raw === "" ? undefined : Number(raw);
						field.set(parsed === undefined || Number.isNaN(parsed) ? undefined : parsed);
					}}
					className={inputClass}
				/>
			</InputShell>
		</FieldFrame>
	);
}
