import type { JSX } from "@solidjs/web";
import { Switch } from "@kobalte/core/switch";
import { TextField } from "@kobalte/core/text-field";
import { Show } from "solid-js";

export type SecretFieldProps = {
  value: string;
  onChange: (value: string) => void;
  reveal: boolean;
  onRevealChange: (value: boolean) => void;
  remaining: number;
  error: string | null;
};

export function SecretField(props: SecretFieldProps): JSX.Element {
  return (
    <div class="field">
      <TextField
        value={props.value}
        onChange={props.onChange}
        validationState={props.error ? "invalid" : undefined}
      >
        <div class="field__row">
          <TextField.Label class="field__label">Secret</TextField.Label>
          <Switch
            class="switch"
            checked={props.reveal}
            onChange={props.onRevealChange}
          >
            <Switch.Input id="send-reveal" aria-label="Reveal secret" />
            <Switch.Control class="switch__control">
              <Switch.Thumb class="switch__thumb" />
            </Switch.Control>
            <Switch.Label class="switch__label">Reveal</Switch.Label>
          </Switch>
        </div>
        <TextField.Input
          id="send-secret"
          class="input"
          type={props.reveal ? "text" : "password"}
          autocomplete="off"
          autocapitalize="off"
          spellcheck={false}
          placeholder="Secret to transfer"
        />
        <TextField.Description class="meta">
          {props.remaining} bytes remaining of 512
        </TextField.Description>
      </TextField>
      <Show when={props.error}>
        <p class="error" role="alert">
          {props.error}
        </p>
      </Show>
    </div>
  );
}
