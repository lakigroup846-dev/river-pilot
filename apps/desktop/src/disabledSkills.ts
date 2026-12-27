import { useEffect, useMemo, useRef, useState } from 'react';
import { act } from './api';

/** Trimmed, non-empty, unique skill names from a configured `disabledSkills` list. */
export function disabledSkillNames(list: readonly string[] | undefined): string[] {
  const names: string[] = [];
  for (const entry of list ?? []) {
    const name = entry.trim();
    if (name && !names.includes(name)) names.push(name);
  }
  return names;
}

function sameNames(a: readonly string[], b: readonly string[]): boolean {
  return a.length === b.length && a.every((name, index) => name === b[index]);
}

function toggled(current: readonly string[], name: string, disable: boolean): string[] {
  const next = current.filter((entry) => entry !== name);
  if (disable) next.push(name);
  return next;
}

export interface DisabledSkillsSetting {
  /** Global disabled skill names to show: the host's list plus saves still in flight. */
  names: readonly string[];
  /** Turns `name` off or on in the global `disabledSkills` list. */
  toggle(name: string, disable: boolean): void;
}

/**
 * The global `disabledSkills` setting as the Skills list edits it.
 *
 * Toggles compose on a desired list kept synchronously, so quick successive
 * toggles don't each start from the host's stale config and drop the earlier
 * change. One save runs at a time, each writing the latest desired list: a
 * toggle made while a save is in flight is written right after it settles.
 * A save error reports through `fail`; when no newer toggle replaced it, the
 * shown list rolls back to the last list the host accepted.
 */
export function useDisabledSkillsSetting(
  configured: readonly string[] | undefined,
  fail: (error: unknown) => void,
): DisabledSkillsSetting {
  const initial = disabledSkillNames(configured);
  const serverRef = useRef<string[]>(initial);
  // JSON of the host's list last seen, to ignore unrelated config renders.
  const serverKeyRef = useRef(JSON.stringify(initial));
  // Latest list the user asked for, updated synchronously on each toggle.
  const desiredRef = useRef<string[]>(initial);
  // Latest list the host accepted: where a failed save rolls back to.
  const savedRef = useRef<string[]>(initial);
  const savingRef = useRef(false);
  // Shown while a toggle is not yet reflected in the host's config.
  const [pending, setPending] = useState<string[]>();

  const configuredKey = JSON.stringify(disabledSkillNames(configured));
  const serverNames = useMemo(() => JSON.parse(configuredKey) as string[], [configuredKey]);
  useEffect(() => {
    if (configuredKey === serverKeyRef.current) return;
    serverKeyRef.current = configuredKey;
    serverRef.current = serverNames;
    // A save in flight owns the desired list; a stale broadcast must not replace it.
    if (savingRef.current) return;
    desiredRef.current = serverNames;
    savedRef.current = serverNames;
    setPending(undefined);
  }, [configuredKey, serverNames]);

  const flush = () => {
    if (savingRef.current) return;
    const payload = desiredRef.current;
    if (sameNames(payload, savedRef.current)) return;
    savingRef.current = true;
    act({ action: 'set_config', patch: { disabledSkills: [...payload] } }).then(
      () => {
        savingRef.current = false;
        savedRef.current = payload;
        if (desiredRef.current !== payload) {
          flush();
          return;
        }
        // The host now holds this list; follow its config again once it arrives.
        if (sameNames(serverRef.current, payload)) setPending(undefined);
      },
      (error: unknown) => {
        savingRef.current = false;
        fail(error);
        if (desiredRef.current !== payload) {
          // A newer toggle waits for this save: it carries this change too.
          flush();
          return;
        }
        desiredRef.current = savedRef.current;
        setPending(sameNames(serverRef.current, savedRef.current) ? undefined : savedRef.current);
      },
    );
  };

  const toggle = (name: string, disable: boolean) => {
    const next = toggled(desiredRef.current, name, disable);
    desiredRef.current = next;
    setPending(next);
    flush();
  };

  return { names: pending ?? serverNames, toggle };
}
