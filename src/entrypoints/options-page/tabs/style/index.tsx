import { useOptionsPageState } from "../../state";
import { Toggle } from "/shared/components/toggle";

export const StyleTabContent = () => {
	const state = useOptionsPageState();

	return (
		<div>
			<Toggle checked={() => state.storage.widgetStyle() === 'transparent'} setChecked={checked => state.storage.setWidgetStyle(checked ? 'transparent' : 'contained')}>
				<div class="space-y-1">
					<div>
						Transparent quote widget background
					</div>
					<div class="text-secondary font-xs">
						Be aware this may affect the readability of the text if the widget dark/light mode setting does not match the site.
					</div>
				</div>
			</Toggle>
			<label class="flex cross-center cursor-pointer p-4 hoverable">
				<input type="checkbox" class="toggle" checked={state.storage.regionHideStyle() === 'blur'} onClick={async e => {
					e.preventDefault();
					const blur = state.storage.regionHideStyle() !== 'blur';
					if (!blur || await state.canReduceBlocking()) {
						await state.storage.setRegionHideStyle(blur ? 'blur' : 'hidden');
					}
				}} />
				<div class="px-2 py-1 space-y-1">
					<div>Display hidden regions as blurred</div>
					<div class="text-secondary font-xs">
						If disabled, hidden regions will be completely invisible.
					</div>
				</div>
			</label>
		</div>
	);
};
