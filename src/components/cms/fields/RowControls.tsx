import { useActionPointer } from "./FieldFrame";
import { Menu } from "@base-ui/react/menu";
import type { ReactNode } from "react";
import { cn } from "../../../lib/utils";
import {
	ChevronDownIcon,
	ChevronUpIcon,
	DuplicateIcon,
	MoreIcon,
	PlusIcon,
	TrashIcon,
} from "./field-icons";
import { editorButton } from "./UndoRemoval";

type AddButtonProps = Omit<React.ButtonHTMLAttributes<HTMLButtonElement>, "type">;

const addButtonTone = "min-h-(--cms-field-h-sm) border border-primary/14 text-primary-text";

function AddButtonFrame({ className, children, ...props }: AddButtonProps) {
	return (
		<button type="button" {...props} className={className}>
			<PlusIcon className="size-3.5" />
			{children}
		</button>
	);
}

/** Standard editor add button (repeaters, secondary lists). */
export function AddButton({ className, ...props }: AddButtonProps) {
	return (
		<AddButtonFrame
			{...props}
			className={cn(
				editorButton,
				addButtonTone,
				"bg-primary/8 pointer-fine:hover:enabled:bg-primary/13",
				className,
			)}
		/>
	);
}

/** Primary add CTA (collection toolbars and empty states). */
export function PrimaryAddButton({ className, ...props }: AddButtonProps) {
	return (
		<AddButtonFrame
			{...props}
			className={cn(
				editorButton,
				addButtonTone,
				"bg-primary-soft pointer-fine:hover:enabled:bg-primary-tint-16",
				className,
			)}
		/>
	);
}

/** Full-width footer row add action inside a `.cms-stack` container. */
export function StackAddButton({ className, ...props }: AddButtonProps) {
	return <AddButtonFrame {...props} className={cn("cms-stack-add", className)} />;
}

/**
 * A row's secondary actions behind one "More" button: duplicate, move up,
 * move down, and, set apart at the end, remove. Move items appear only
 * when the row can move.
 */
export function RowMenu({
	label,
	canMoveUp,
	canMoveDown,
	onMoveUp,
	onMoveDown,
	onDuplicate,
	duplicateDisabled,
	onRemove,
	className,
}: {
	label: string;
	canMoveUp: boolean;
	canMoveDown: boolean;
	onMoveUp: () => void;
	onMoveDown: () => void;
	onDuplicate?: () => void;
	duplicateDisabled?: boolean;
	onRemove?: (touch: boolean) => void;
	className?: string;
}) {
	const movable = canMoveUp || canMoveDown;
	return (
		<Menu.Root modal={false}>
			<Menu.Trigger
				data-row-menu=""
				aria-label={`More actions for ${label}`}
				className={cn(
					"cms-row-tool cms-press inline-grid size-8 pointer-coarse:size-11 flex-none place-items-center rounded-full text-muted-foreground data-[popup-open]:bg-ink/8 data-[popup-open]:text-foreground pointer-fine:hover:bg-ink/7 pointer-fine:hover:text-foreground",
					className,
				)}
			>
				<MoreIcon />
			</Menu.Trigger>
			<Menu.Portal>
				<Menu.Positioner
					side="bottom"
					align="end"
					sideOffset={6}
					className="isolate z-(--z-overlay) outline-hidden"
				>
					<Menu.Popup className="cms-field-popup min-w-44 p-[5px]">
						{onDuplicate ? (
							<MenuItem icon={<DuplicateIcon />} disabled={duplicateDisabled} onClick={onDuplicate}>
								Duplicate
							</MenuItem>
						) : null}
						{movable ? (
							<>
								<MenuItem icon={<ChevronUpIcon />} disabled={!canMoveUp} onClick={onMoveUp}>
									Move up
								</MenuItem>
								<MenuItem icon={<ChevronDownIcon />} disabled={!canMoveDown} onClick={onMoveDown}>
									Move down
								</MenuItem>
							</>
						) : null}
						{onRemove ? (
							<>
								{onDuplicate || movable ? (
									<Menu.Separator className="mx-1.5 my-1 h-px bg-line" />
								) : null}
								<MenuItem icon={<TrashIcon />} destructive onClick={onRemove}>
									Remove
								</MenuItem>
							</>
						) : null}
					</Menu.Popup>
				</Menu.Positioner>
			</Menu.Portal>
		</Menu.Root>
	);
}

function MenuItem({
	icon,
	destructive,
	disabled,
	onClick,
	children,
}: {
	icon: ReactNode;
	destructive?: boolean;
	disabled?: boolean;
	onClick: (touch: boolean) => void;
	children: ReactNode;
}) {
	const pointer = useActionPointer();
	return (
		<Menu.Item
			disabled={disabled}
			onPointerDown={pointer.onPointerDown}
			onClick={(event) => onClick(pointer.isTouchClick(event))}
			data-destructive={destructive || undefined}
			className="flex min-h-[34px] pointer-coarse:min-h-11 cursor-default items-center gap-2.5 rounded-[8px] px-2.5 text-[13.5px] text-foreground outline-hidden transition-[background-color] duration-(--cms-dur-press) ease-(--cms-ease-out) [&_svg]:text-muted-foreground data-[highlighted]:bg-ink/7 data-[highlighted]:inset-ring-2 data-[highlighted]:inset-ring-primary data-[destructive]:text-destructive data-[destructive]:[&_svg]:text-destructive data-[destructive]:data-[highlighted]:bg-destructive/10 data-[destructive]:data-[highlighted]:inset-ring-2 data-[destructive]:data-[highlighted]:inset-ring-destructive data-[disabled]:opacity-40"
		>
			{icon}
			{children}
		</Menu.Item>
	);
}
