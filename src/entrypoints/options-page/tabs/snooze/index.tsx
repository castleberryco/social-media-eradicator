import { refresh, type ParentComponent } from "solid-js";
import type { SnoozeMode } from "/storage/schema";
import { useOptionsPageState } from "../../state";
import { saveSnoozeMode } from "/storage/storage";
import { LockedSettingsOverlay, SettingsLockFooter } from "../../lock";

const SnoozeModeOption: ParentComponent<{ mode: SnoozeMode, title: string }> = ({ mode, title, children }) => {
	const state = useOptionsPageState();

	return <li class="bg-darken-100 rounded">
		<label class={`block p-4 space-y-2 cursor-pointer ${state.storage.snoozeMode() === mode ? 'outlined' : 'hoverable'}`}>
			<div class="flex gap-1">
				<input type="radio" class="radio" name="snooze-mode" disabled={state.settingsLockedDown()} checked={state.storage.snoozeMode() === mode} onClick={() => state.storage.saveSnoozeMode(mode)} />
				<div class="space-y-1">
					<span class="flex-1">{ title }</span>
					<div class="text-secondary font-sm ml-4">
						{ children }
					</div>
				</div>
			</div>
		</label>
	</li>
}

export const SnoozeTabContent = () => {
	const state = useOptionsPageState();

	return (
		<div>
			<div class="p-4 space-y-4 overlay-container">
				<ul class="space-y-2 z1 blur-disabled" aria-disabled={state.settingsLockedDown() ? "true" : "false"}>
					<SnoozeModeOption mode="hold" title="Hold to snooze">
						Hold the button for five seconds to pause blocking for 30 seconds. Keep holding for a longer break, then release.
					</SnoozeModeOption>

					<SnoozeModeOption mode="instant" title="Instant snooze">
						Choose a duration in the header to pause blocking immediately.
					</SnoozeModeOption>
				</ul>
				<LockedSettingsOverlay />
			</div>
			<SettingsLockFooter />
		</div>
	);
};
