import { useCallback, useEffect, useRef } from 'react';
import { claimEscape, useEscape } from './hooks';
import { showInfoDialog } from './inputModality';
import type { InvalidSkill, Skill } from './types';

/** What a thread's agent has in context: its instruction files and the skills it can load. */
export type ThreadContext = {
  docs: { path: string; bytes: number }[];
  skills: Skill[];
  invalidSkills: InvalidSkill[];
};

/**
 * The thread's context in one line, as the context popover's link and the
 * dialog's heading show it: the skills found, how many are loaded (the
 * always-on instruction files plus each skill the thread read), the skills
 * the draft attaches with `/`, and those that failed to parse.
 */
export function contextSummary({
  context,
  loaded,
  attached,
  ownerOffline,
  disabled = 0,
}: {
  context: ThreadContext | undefined;
  /** Unknown until the thread's stats arrive. */
  loaded: number | undefined;
  attached: number;
  ownerOffline: boolean;
  /** Skills disabled in `disabledSkills`, still listed in the dialog. */
  disabled?: number;
}) {
  if (ownerOffline) return 'owner offline';
  if (!context) return '';
  return [
    `${context.skills.length} skills`,
    disabled > 0 && `${disabled} disabled`,
    loaded !== undefined && `${loaded} loaded`,
    attached > 0 && `${attached} attached`,
    context.invalidSkills.length > 0 && `${context.invalidSkills.length} invalid`,
  ]
    .filter(Boolean)
    .join(' · ');
}

/**
 * The skills list: every instruction file and skill the thread's agent sees,
 * which are loaded, and the skills that failed to parse. It opens from the
 * context popover's link; a name opens the file in the workspace pane.
 */
export function SkillsDialog({
  context,
  summary,
  read,
  attached,
  ownerOffline,
  disabledSkills = [],
  projectDisabledSkills = [],
  onToggleSkill,
  open,
  close,
}: {
  context: ThreadContext | undefined;
  summary: string;
  /** Skills the thread has read. */
  read: ReadonlySet<string>;
  /** Skills the draft names with `/`. */
  attached: readonly Skill[];
  ownerOffline: boolean;
  /** Skill names disabled in `disabledSkills`, shown in the list marked disabled. */
  disabledSkills?: readonly string[];
  /** Skill names disabled by this project's `disabledSkillsByProject` entry. */
  projectDisabledSkills?: readonly string[];
  /** Turns a skill on or off in `disabledSkills`; omitted by read-only callers. */
  onToggleSkill?(name: string, disable: boolean): void;
  /** Opens a file in the workspace pane. */
  open(path: string): void;
  close(): void;
}) {
  const dialog = useRef<HTMLDialogElement>(null);
  // The dialog leaves the top layer before `close` runs, so the page under it
  // is no longer inert and `close` can give focus back to the message box.
  const dismiss = useCallback(() => {
    dialog.current?.close();
    close();
  }, [close]);
  // Escape from anywhere else, such as with the focus on the page's body.
  useEscape(true, dismiss);
  useEffect(() => {
    const element = dialog.current!;
    showInfoDialog(element);
    return () => element.close();
  }, []);
  const { docs, skills, invalidSkills } = context ?? { docs: [], skills: [], invalidSkills: [] };
  const active = new Set([...read, ...attached.map((skill) => skill.path)]);
  const disabled = new Set(disabledSkills);
  const projectDisabled = new Set(projectDisabledSkills);
  const ordered = [...skills].sort(
    (a, b) => Number(active.has(b.path)) - Number(active.has(a.path)),
  );
  const choose = (path: string) => {
    dismiss();
    open(path);
  };
  /** An instruction file's row: included in every request. */
  const openDocumentClicked = (path: string) => {
    choose(path);
  };
  /** A skill's row, valid or not: one action, so one name. */
  const openSkillClicked = (path: string) => {
    choose(path);
  };
  return (
    <dialog
      ref={dialog}
      className="modal skills-dialog"
      aria-labelledby="skills-dialog-title"
      // A click on its text keeps the focus, and so the keyboard, in the dialog.
      tabIndex={-1}
      // While it is open the dialog owns the keyboard: it takes Escape before a
      // listener on the window, such as the conversation's find bar, can, and no
      // shortcut of the app acts on the inert page under it.
      onKeyDown={(event) => {
        if (claimEscape(event.nativeEvent)) dismiss();
        event.stopPropagation();
      }}
      onCancel={(event) => {
        event.preventDefault();
        dismiss();
      }}
      onClick={(event) => {
        if (event.target !== event.currentTarget) return;
        const rect = event.currentTarget.getBoundingClientRect();
        if (
          event.clientX < rect.left ||
          event.clientX > rect.right ||
          event.clientY < rect.top ||
          event.clientY > rect.bottom
        )
          dismiss();
      }}
    >
      <header>
        <h2 id="skills-dialog-title">Skills list</h2>
        <button type="button" aria-label="Close skills list" onClick={dismiss}>
          ×
        </button>
      </header>
      {summary && <p className="skills-summary">{summary}</p>}
      {ownerOffline ? (
        <p className="skills-note">The owner is offline. Its context shows when it answers.</p>
      ) : (
        <ul className="skills-list" aria-label="Detected skills">
          {docs.map((doc) => (
            <li key={doc.path} className="loaded">
              <span className="status-dot loaded" />
              <button
                type="button"
                title="Included in every request"
                onClick={() => openDocumentClicked(doc.path)}
              >
                {doc.path.slice(doc.path.lastIndexOf('/') + 1)}
              </button>
              <small>{doc.path}</small>
              <small>always · {Math.ceil(doc.bytes / 1024)} KiB</small>
            </li>
          ))}
          {ordered.map((skill) => {
            const isDisabled = disabled.has(skill.name);
            const projectOff = projectDisabled.has(skill.name);
            const loaded = active.has(skill.path);
            return (
              <li
                key={skill.path}
                className={isDisabled ? 'disabled' : loaded ? 'loaded' : 'idle'}
              >
                <span
                  className={`status-dot ${isDisabled ? 'off' : loaded ? 'loaded' : 'idle'}`}
                />
                <button
                  type="button"
                  title={skill.description}
                  onClick={() => openSkillClicked(skill.path)}
                >
                  {skill.name}
                </button>
                <small>{skill.path}</small>
                {onToggleSkill && (
                  <button
                    type="button"
                    role="switch"
                    className="skill-toggle"
                    aria-checked={!isDisabled}
                    aria-label={`${isDisabled ? 'Enable' : 'Disable'} skill ${skill.name}`}
                    disabled={projectOff}
                    title={
                      projectOff
                        ? 'Disabled for this project in config.toml (disabledSkillsByProject)'
                        : isDisabled
                          ? 'Disabled in config.toml (disabledSkills). Turn on to let the agent list and use it.'
                          : 'Turn off to hide this skill from the agent and completions'
                    }
                    onClick={() => onToggleSkill(skill.name, !isDisabled)}
                  />
                )}
                <small>
                  {projectOff
                    ? 'disabled · project'
                    : isDisabled
                      ? 'disabled'
                      : read.has(skill.path)
                        ? 'loaded'
                        : loaded
                          ? 'selected'
                          : 'idle'}
                </small>
              </li>
            );
          })}
          {invalidSkills.map((invalid) => (
            <li key={invalid.path} className="invalid">
              <span className="status-dot failed" />
              <button
                type="button"
                title={invalid.path}
                onClick={() => openSkillClicked(invalid.path)}
              >
                {invalid.path.split('/').at(-2)}
              </button>
              <small title={invalid.error}>{invalid.error}</small>
              <small>invalid</small>
            </li>
          ))}
          {context && skills.length === 0 && (
            <li className="skills-note">No skills detected for this workspace.</li>
          )}
        </ul>
      )}
    </dialog>
  );
}
