import { render } from '@solidjs/web';
import { createMemo, createSignal, Show } from 'solid-js';
import { canConfirm, CODE_LENGTH, countdown, INTENTION_LENGTH, makeCode, validIntention, WAIT } from '../../lib/access';

// A fresh modal per challenge. Closing or reloading discards the intention, code
// and timer. Nothing typed here goes to storage or the background worker.
export function challenge(action: string, confirm: string): Promise<boolean> {
	const dialog = document.createElement('dialog');
	dialog.className = 'challenge';
	dialog.setAttribute('aria-labelledby', 'challenge-title');
	document.body.append(dialog);
	const code = makeCode();
	const [reason, setReason] = createSignal('');
	const [typed, setTyped] = createSignal('');
	const [step, setStep] = createSignal(1);
	const [remaining, setRemaining] = createSignal(WAIT);
	const [hint, setHint] = createSignal('');
	let started: number | null = null;
	let timer: ReturnType<typeof setInterval> | undefined;

	function advance() {
		if (step() === 1 && validIntention(reason())) {
			setStep(2);
			requestAnimationFrame(() => dialog.querySelector<HTMLTextAreaElement>('#transcription')?.focus());
		} else if (step() === 2 && typed() === code) {
			started = performance.now();
			const start = started;
			setStep(3);
			timer = setInterval(() => {
				const left = WAIT - (performance.now() - start);
				setRemaining(Math.max(0, left));
				if (left <= 0) clearInterval(timer);
			}, 200);
		} else if (step() === 3 && canConfirm(reason(), code, typed(), started, performance.now())) {
			dialog.close('confirmed');
		}
	}

	function reject(event: Event) {
		event.preventDefault();
		setHint('Type the code by hand, one character at a time.');
	}

	const dispose = render(() => {
		const ready = createMemo(() => step() === 1 ? validIntention(reason()) :
			step() === 2 ? typed() === code : remaining() === 0);
		return <>
			<small>Intentional access · {step()} of 3</small>
			<h2 id="challenge-title">{action}</h2>
			<Show when={step() === 1}>
				<label for="reason">What do you want to accomplish?</label>
				<textarea id="reason" rows={3} maxlength={400} spellcheck={false} autocomplete="off"
					placeholder="I’m here to…" onInput={e => setReason(e.currentTarget.value)} />
				<p>Write at least {INTENTION_LENGTH} characters. Your answer stays in this window.</p>
				<p>Next, type a {CODE_LENGTH}-character code and wait two minutes before deciding.</p>
			</Show>
			<Show when={step() === 2}>
				<label for="transcription">Type the code exactly as shown</label>
				<code>{code}</code>
				<textarea id="transcription" rows={4} autocapitalize="off" autocomplete="off"
					spellcheck={false} aria-describedby="typing-status"
					onPaste={reject} onDrop={reject}
					onBeforeInput={e => {
						if (!e.inputType.startsWith('delete') && (e.inputType !== 'insertText' || e.data?.length !== 1)) reject(e);
					}}
					onInput={e => {
						const field = e.currentTarget;
						const next = field.value;
						if (next.length > typed().length + 1 || !code.startsWith(next)) {
							field.value = typed();
							setHint('Check character ' + (typed().length + 1) + '. Capitalization counts.');
							return;
						}
						setHint('');
						setTyped(next);
					}} />
				<p id="typing-status">{typed().length} / {CODE_LENGTH} · {hint() || 'No spaces or line breaks.'}</p>
			</Show>
			<Show when={step() === 3}>
				<div class="wait-time" role="timer">{countdown(remaining())}</div>
				<blockquote>{reason()}</blockquote>
				<p role="status">{remaining() > 0 ? 'Blocking stays on while you wait. Keep this tab open.' : 'Do you still need this change?'}</p>
			</Show>
			<div class="actions">
				<button class="tertiary" onClick={() => dialog.close()}>Cancel</button>
				<button class="primary" disabled={!ready()} onClick={advance}>
					{step() === 1 ? 'Continue' : step() === 2 ? 'Start two-minute wait' : confirm}
				</button>
			</div>
		</>;
	}, dialog);
	return new Promise(resolve => {
		dialog.onclose = () => {
			clearInterval(timer);
			dispose();
			dialog.remove();
			resolve(dialog.returnValue === 'confirmed');
		};
		dialog.showModal();
	});
}
