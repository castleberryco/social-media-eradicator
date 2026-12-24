import { createMemo, Show } from 'solid-js';
import { updateSettingsLock } from '../../storage/storage';
import { useOptionsPageState } from './state';

export const SettingsLock = () => {
	const state = useOptionsPageState();
	const deadline = createMemo(() => {
		const lock = state.settingsLock();
		return typeof lock === 'object' ? lock.availableAt : null;
	});
	const ready = () => state.clock.get() >= (deadline() ?? Infinity);
	return <>
		<Show when={state.settingsLock() === 'locked'}>
			<small>Settings locked</small>
			<button class="tertiary" onClick={() => updateSettingsLock('request')}>Request unlock in 24 hours</button>
		</Show>
		<Show when={deadline() != null}>
			<small role="status">{ready() ? 'Ready to unlock' : 'Unlock available ' +
				new Date(deadline()!).toLocaleString(undefined, { dateStyle: 'medium', timeStyle: 'medium' })}</small>
			<Show when={ready()}>
				<button class="primary" onClick={() => updateSettingsLock('confirm')}>Unlock settings</button>
			</Show>
			<button class="tertiary" onClick={() => updateSettingsLock('cancel')}>Cancel request</button>
		</Show>
		<Show when={state.settingsLock() === 'unlocked'}>
			<small role="status">Settings unlocked</small>
			<button class="primary" onClick={() => updateSettingsLock('lock')}>Lock settings</button>
		</Show>
	</>;
};
