import { createMemo, createSignal, Show, type ParentComponent } from "solid-js";
import { displayDuration } from "../../lib/time";
import { useOptionsPageState } from "./state";
import { DAY, HOUR, MINUTE } from "/lib/time";

type SnoozePendingInfo = {
	secondsEarned: number;
	pendingProgress: number;
}

export const HoldSnoozeButton = () => {
	const state = useOptionsPageState();

	const [buttonHeldSince, setButtonHeldSince] = createSignal<number | null>(null);

	const timeHeld = createMemo(() => {
		const since = buttonHeldSince();
		if (since == null) return null;

		return (state.clock.get() - since) / 1000;
	});

	const snoozePendingInfo = createMemo((): SnoozePendingInfo | null => {
		const holdTime = timeHeld();
		if (holdTime == null) return null;

		if (holdTime < 5) {
			return { secondsEarned: 0, pendingProgress: holdTime / 5 };
		}

		if (holdTime < 60) {
			return { secondsEarned: 30 + Math.round((holdTime - 5) * 5), pendingProgress: 1 };
		}

		return { secondsEarned: 30 + (55 * 5) + Math.round((holdTime - 60) * 20), pendingProgress: 1 };
	});

	const buttonDown = () => {
		setButtonHeldSince(state.clock.get());
	};

	const buttonUp = async () => {
		const { secondsEarned } = snoozePendingInfo() ?? {};
		// Clear first so repeated events (e.g. pointerup then pointerleave) don't snooze twice
		setButtonHeldSince(null);
		if (secondsEarned != null && secondsEarned > 0) {
			await state.startSnooze(1000 * secondsEarned);
		}
	};

	const snoozeButtonLabel = () => {
		const { secondsEarned } = snoozePendingInfo() ?? {};
		if (secondsEarned == null) return 'Hold to snooze';
		if (secondsEarned === 0) return 'Keep holding...';

		return `Snooze for ${displayDuration(secondsEarned * 1000)}`;
	}

	const snoozeButtonTransform = () => {
		const { pendingProgress } = snoozePendingInfo() ?? {};
		if (pendingProgress == null) return 'scaleX(0)';
		return `scaleX(${pendingProgress})`;
	}

	return (
		<button
				class="hold-button overlay-container isolate"
				style="touch-action: none; user-select: none"
				onKeyDown={e => {
					if (e.key === ' ' || e.key === 'Enter') {
						e.preventDefault();
						if (!e.repeat) buttonDown();
					}
				}}
				onKeyUp={e => {
					if (e.key === ' ' || e.key === 'Enter') buttonUp();
				}}
				onBlur={() => setButtonHeldSince(null)}
				onPointerDown={e => { if (e.button === 0) buttonDown(); }}
				onPointerUp={buttonUp}
				onPointerCancel={buttonUp}
				onContextMenu={e => e.preventDefault()}
				onPointerLeave={buttonUp}
			>
				<div class="z1 overlay bg-accent transform-origin-left" style={`transform: ${snoozeButtonTransform()}`} />
			<div class="hold-label z2 position-relative">
				{snoozeButtonLabel()}
			</div>
		</button>
	)
}

const InstantSnoozeButton: ParentComponent<{ ms: number, primary?: boolean }> = ({ms, primary, children}) => {
	const state = useOptionsPageState();

	const onClick = async () => {
		await state.startSnooze(ms);
	}

	return <button class={`${primary ? 'primary' : 'tertiary'} font-lg p-4`} onClick={onClick}>{children}</button>
}

const InstantSnoozeButtons = () => {
		return <div class="durations flex cross-center">
			<div class="text-secondary">Snooze for</div>
			<InstantSnoozeButton ms={MINUTE}>1m</InstantSnoozeButton>
			<InstantSnoozeButton ms={2 * MINUTE}>2m</InstantSnoozeButton>
			<InstantSnoozeButton ms={5 * MINUTE}>5m</InstantSnoozeButton>
			<InstantSnoozeButton ms={10 * MINUTE}>10m</InstantSnoozeButton>
			<InstantSnoozeButton ms={30 * MINUTE}>30m</InstantSnoozeButton>
			<InstantSnoozeButton ms={HOUR}>1h</InstantSnoozeButton>
			<InstantSnoozeButton ms={DAY}>24h</InstantSnoozeButton>
		</div>
}

export const Snooze = () => {
	const state = useOptionsPageState();

	const isSnoozing = () => {
		const snoozeState = state.snoozeState();
		return snoozeState != null && snoozeState > state.clock.get();
	}

	return <div>
		<Show when={!isSnoozing()}>
			<div class="flex axis-center">
				<Show when={state.storage.snoozeMode() === 'hold'}>
					<HoldSnoozeButton />
				</Show>
				<Show when={state.storage.snoozeMode() === 'instant'}>
					<InstantSnoozeButtons />
				</Show>
			</div>
		</Show>

		<Show when={isSnoozing()}>
			<div class="flex cross-center p-4 card secondary outlined shadow">
				<div class="flex-1">
					Paused for {displayDuration(state.snoozeRemaining())}
				</div>
				<button class="secondary" onClick={() => state.cancelSnooze()}>
					Resume
				</button>
			</div>
		</Show>
	</div>
}
