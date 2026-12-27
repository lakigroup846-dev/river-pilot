// @vitest-environment jsdom
import { act } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { act as apiAct, backend as call } from '../src/api';
import { ThreadChat } from '../src/ThreadChat';
import { createTranscriptCache } from '../src/transcripts';
import { defaultConfig, type Thread, type ThreadStats } from '../src/types';
import { claimEscape } from '../src/hooks';
import { OPEN_WORKSPACE_DOCUMENT } from '../src/workspace';

const DEMO = '/repo/.agents/skills/demo/SKILL.md';
const OTHER = '/repo/.agents/skills/other/SKILL.md';

vi.mock('../src/compose', () => ({
  useLaunchCommitted: () => true,
  launchCommitted: () => Promise.resolve(),
}));
vi.mock('../src/ThreadHeader', () => ({ ThreadHeader: () => null }));
vi.mock('../src/SessionRestore', () => ({ ResumeThread: () => null }));
vi.mock('../src/api', () => ({
  act: vi.fn(async () => ({})),
  backend: vi.fn(async () => ({
    docs: [{ path: '/repo/AGENTS.md', bytes: 1024 }],
    skills: [
      { name: 'demo', description: 'Demo', path: DEMO },
      { name: 'other', description: 'Other', path: OTHER },
    ],
    invalidSkills: [
      {
        path: '/repo/.agents/skills/broken/SKILL.md',
        error: 'mapping values are not allowed in this context at line 2 column 40',
      },
    ],
  })),
}));

const thread: Thread = {
  id: 'thread',
  title: 'Thread',
  cwd: '/repo',
  model: '',
  effort: '',
  window: 0,
  contextWindow: null,
  instructions: '',
  placement: 'active',
  hold: '',
  position: 0,
  draft: '',
  document: '',
  scroll: 0,
  status: 'idle',
  unread: false,
  untitled: false,
  queuePaused: false,
  warp: null,
};

const stats = (usage: ThreadStats['usage']) =>
  ({ skillsRead: [OTHER], files: [], commands: 0, usage, context: null }) as unknown as ThreadStats;

let container: HTMLDivElement;
let root: Root;
const focus = HTMLElement.prototype.focus;
const fail = vi.fn();
/** A promise the test settles itself, for a `set_config` call that stays in flight. */
function deferred() {
  let resolve!: (value: object) => void;
  let reject!: (error: unknown) => void;
  const promise = new Promise<object>((res, rej) => {
    resolve = res;
    reject = rej;
  });
  return { promise, resolve, reject };
}
const transcripts = createTranscriptCache(async () => ({
  threadId: thread.id,
  items: [],
  before: null,
}));

const render = (usage: ThreadStats['usage'], config = defaultConfig) =>
  act(async () =>
    root.render(
      <ThreadChat
        thread={thread}
        details={{ prs: [], stats: stats(usage) } as never}
        transcripts={transcripts}
        controlItems={[]}
        queued={[]}
        detailsError=""
        save={vi.fn(async () => thread)}
        fail={fail}
        config={config}
        openPalette={vi.fn()}
      />,
    ),
  );

const ring = () => container.querySelector<HTMLButtonElement>('.context-ring')!;
const popover = () => container.querySelector('[aria-label="Context usage"]');
const dialog = () => container.querySelector<HTMLDialogElement>('dialog.skills-dialog');
const composer = () =>
  container.querySelector<HTMLTextAreaElement>('textarea[aria-label="Message"]')!;
const press = (key: string, init: KeyboardEventInit = {}) =>
  act(async () => {
    (document.activeElement ?? document.body).dispatchEvent(
      new KeyboardEvent('keydown', { key, bubbles: true, cancelable: true, ...init }),
    );
  });

async function openSkillsList() {
  await act(async () => ring().click());
  const link = popover()!.querySelector<HTMLButtonElement>('.context-skills')!;
  await act(async () => {
    link.focus();
    link.click();
  });
  return dialog()!;
}

beforeEach(async () => {
  vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true);
  const storage = new Map<string, string>();
  vi.stubGlobal('localStorage', {
    getItem: (key: string) => storage.get(key) ?? null,
    setItem: (key: string, value: string) => storage.set(key, value),
    removeItem: (key: string) => storage.delete(key),
  });
  vi.stubGlobal(
    'ResizeObserver',
    class {
      observe() {}
      disconnect() {}
    },
  );
  vi.stubGlobal('matchMedia', () => ({
    matches: true,
    addEventListener() {},
    removeEventListener() {},
  }));
  HTMLDialogElement.prototype.showModal = vi.fn(function (this: HTMLDialogElement) {
    this.setAttribute('open', '');
    this.dataset.modal = '';
  });
  HTMLDialogElement.prototype.close = vi.fn(function (this: HTMLDialogElement) {
    this.removeAttribute('open');
    delete this.dataset.modal;
  });
  // As in a browser, the page under a modal dialog is inert: nothing outside it takes focus.
  HTMLElement.prototype.focus = function (this: HTMLElement, options?: FocusOptions) {
    const modal = document.querySelector('dialog[data-modal]');
    if (modal && !modal.contains(this)) return;
    focus.call(this, options);
  };
  container = document.createElement('div');
  document.body.append(container);
  root = createRoot(container);
  await render({ used: 50_000, window: 200_000, estimated: false });
});

afterEach(async () => {
  HTMLElement.prototype.focus = focus;
  await act(async () => root.unmount());
  container.remove();
  vi.clearAllMocks();
  vi.unstubAllGlobals();
});

it('keeps the skills out of the message box: its footer holds only the message controls', () => {
  const footer = container.querySelector('.composer-footer')!;
  expect(footer.textContent).not.toMatch(/skills|loaded|Context/);
  expect(container.querySelector('[aria-label="Detected skills"]')).toBeNull();
  expect(container.querySelector('.skills-status')).toBeNull();
});

it('links the skills list from the context popover, with the count the chip used to show', async () => {
  await act(async () => ring().click());
  const link = popover()!.querySelector<HTMLButtonElement>('.context-skills')!;
  expect(link.textContent).toBe('Skills list');
  const summary = document.getElementById(link.getAttribute('aria-describedby')!)!;
  expect(summary.textContent).toBe('2 skills · 2 loaded · 1 invalid');
  expect(link.parentElement!.contains(summary)).toBe(true);
  expect(link.getAttribute('aria-haspopup')).toBe('dialog');
  expect(dialog()).toBeNull();
});

it('opens the skills list as a modal dialog in place of the popover', async () => {
  const opened = await openSkillsList();
  expect(HTMLDialogElement.prototype.showModal).toHaveBeenCalledTimes(1);
  expect(opened.open).toBe(true);
  expect(popover()).toBeNull();
  expect(opened.getAttribute('aria-labelledby')).toBe('skills-dialog-title');
  expect(opened.querySelector('h2')!.textContent).toBe('Skills list');
  expect(opened.querySelector('.skills-summary')!.textContent).toBe(
    '2 skills · 2 loaded · 1 invalid',
  );
  const rows = [...opened.querySelectorAll('[aria-label="Detected skills"] li')].map((row) => [
    row.querySelector('button')!.textContent,
    row.querySelector('small:last-child')!.textContent,
  ]);
  // The instruction file first, then the loaded skill ahead of the idle one, then the broken one.
  expect(rows).toEqual([
    ['AGENTS.md', 'always · 1 KiB'],
    ['other', 'loaded'],
    ['demo', 'idle'],
    ['broken', 'invalid'],
  ]);
});

it('marks a skill the draft names with / as selected and counts it attached', async () => {
  const setter = Object.getOwnPropertyDescriptor(HTMLTextAreaElement.prototype, 'value')!.set!;
  await act(async () => {
    composer().focus();
    setter.call(composer(), 'Use /demo ');
    composer().dispatchEvent(new Event('input', { bubbles: true }));
  });
  const opened = await openSkillsList();
  expect(opened.querySelector('.skills-summary')!.textContent).toBe(
    '2 skills · 2 loaded · 1 attached · 1 invalid',
  );
  const demo = [...opened.querySelectorAll('li')].find((row) =>
    row.textContent?.startsWith('demo'),
  );
  expect(demo!.className).toBe('loaded');
  expect(demo!.querySelector('small:last-child')!.textContent).toBe('selected');
});

it('closes on Escape and gives the message box its focus back', async () => {
  const opened = await openSkillsList();
  opened.querySelector<HTMLButtonElement>('header button')!.focus();
  await press('Escape');
  expect(dialog()).toBeNull();
  expect(HTMLDialogElement.prototype.close).toHaveBeenCalled();
  expect(document.activeElement).toBe(composer());
  expect(popover()).toBeNull();
});

it('closes from its close button and from a click on the backdrop', async () => {
  let opened = await openSkillsList();
  await act(async () =>
    opened.querySelector<HTMLButtonElement>('button[aria-label="Close skills list"]')!.click(),
  );
  expect(dialog()).toBeNull();
  expect(document.activeElement).toBe(composer());
  opened = await openSkillsList();
  opened.getBoundingClientRect = () => new DOMRect(100, 100, 400, 300);
  await act(async () => {
    opened.dispatchEvent(new MouseEvent('click', { bubbles: true, clientX: 20, clientY: 20 }));
  });
  expect(dialog()).toBeNull();
  expect(document.activeElement).toBe(composer());
});

it('keeps itself open for a click inside it', async () => {
  const opened = await openSkillsList();
  opened.getBoundingClientRect = () => new DOMRect(100, 100, 400, 300);
  await act(async () => {
    opened.dispatchEvent(new MouseEvent('click', { bubbles: true, clientX: 200, clientY: 200 }));
  });
  expect(dialog()).toBe(opened);
});

it('opens a skill in the workspace pane and closes, so the file is not behind it', async () => {
  const opened: string[] = [];
  const listen = (event: Event) => opened.push((event as CustomEvent).detail.document);
  window.addEventListener(OPEN_WORKSPACE_DOCUMENT, listen);
  try {
    const list = await openSkillsList();
    const demo = [...list.querySelectorAll<HTMLButtonElement>('li button')].find(
      (button) => button.textContent === 'demo',
    )!;
    await act(async () => demo.click());
    expect(opened).toEqual([DEMO]);
    expect(dialog()).toBeNull();
    const again = await openSkillsList();
    await act(async () => again.querySelector<HTMLButtonElement>('li button')!.click());
    expect(opened).toEqual([DEMO, '/repo/AGENTS.md']);
  } finally {
    window.removeEventListener(OPEN_WORKSPACE_DOCUMENT, listen);
  }
});

it('reaches the skills list before the first provider count, from an empty ring', async () => {
  await render(null);
  expect(ring().getAttribute('aria-label')).toBe('Context');
  expect(ring().textContent).toBe('');
  const opened = await openSkillsList();
  expect(opened.querySelectorAll('[aria-label="Detected skills"] li')).toHaveLength(4);
});

it('says the owner is offline in place of the list', async () => {
  await act(async () =>
    root.render(
      <ThreadChat
        thread={thread}
        details={{ prs: [], ownerOffline: true, stats: stats(null) } as never}
        transcripts={transcripts}
        controlItems={[]}
        queued={[]}
        detailsError=""
        save={vi.fn(async () => thread)}
        fail={fail}
        config={defaultConfig}
        openPalette={vi.fn()}
      />,
    ),
  );
  const opened = await openSkillsList();
  expect(opened.querySelector('.skills-summary')!.textContent).toBe('owner offline');
  expect(opened.querySelector('[aria-label="Detected skills"]')).toBeNull();
  expect(opened.querySelector('.skills-note')!.textContent).toMatch(/owner is offline/);
});

it('takes Escape before an overlay that listens on the window, which stays open', async () => {
  // The find bar of the pane, for one, closes on an Escape it claims on the window.
  const overlay = vi.fn((event: KeyboardEvent) => claimEscape(event));
  window.addEventListener('keydown', overlay);
  try {
    const opened = await openSkillsList();
    opened.querySelector<HTMLButtonElement>('header button')!.focus();
    await press('Escape');
    expect(dialog()).toBeNull();
    expect(overlay).not.toHaveReturnedWith(true);
  } finally {
    window.removeEventListener('keydown', overlay);
  }
});

it("keeps the app's shortcuts from acting on the page under it", async () => {
  const shortcuts = vi.fn();
  window.addEventListener('keydown', shortcuts);
  try {
    const opened = await openSkillsList();
    opened.querySelector<HTMLButtonElement>('header button')!.focus();
    await press('k', { metaKey: true });
    await press('[', { metaKey: true });
    expect(shortcuts).not.toHaveBeenCalled();
    expect(dialog()).toBe(opened);
    // A click on its text leaves the focus, and so the keyboard, in the dialog.
    expect(opened.tabIndex).toBe(-1);
  } finally {
    window.removeEventListener('keydown', shortcuts);
  }
});

it('offers the skills list for an offline thread opened cold, with no reading kept', async () => {
  await act(async () =>
    root.render(
      <ThreadChat
        thread={{ ...thread, id: 'cold' }}
        transcripts={transcripts}
        controlItems={[]}
        queued={[]}
        detailsError=""
        save={vi.fn(async () => thread)}
        fail={fail}
        config={defaultConfig}
        openPalette={vi.fn()}
      />,
    ),
  );
  expect(container.querySelector('.context-ring')).toBeNull();
  // The hub answers from its replica: the owner is offline and its stats are not the thread's.
  await act(async () =>
    root.render(
      <ThreadChat
        thread={{ ...thread, id: 'cold' }}
        details={
          {
            prs: [],
            ownerOffline: true,
            stats: { skillsRead: [], files: [], commands: 0, usage: null, context: null },
          } as never
        }
        transcripts={transcripts}
        controlItems={[]}
        queued={[]}
        detailsError=""
        save={vi.fn(async () => thread)}
        fail={fail}
        config={defaultConfig}
        openPalette={vi.fn()}
      />,
    ),
  );
  expect(ring().getAttribute('aria-label')).toBe('Context');
  const opened = await openSkillsList();
  expect(opened.querySelector('.skills-summary')!.textContent).toBe('owner offline');
  expect(opened.querySelector('.skills-note')!.textContent).toMatch(/owner is offline/);
});

it('marks a globally disabled skill disabled and its switch enables it in disabledSkills', async () => {
  await render(
    { used: 50_000, window: 200_000, estimated: false },
    { ...defaultConfig, disabledSkills: ['demo'] },
  );
  const opened = await openSkillsList();
  expect(opened.querySelector('.skills-summary')!.textContent).toBe(
    '2 skills · 1 disabled · 2 loaded · 1 invalid',
  );
  const demo = [...opened.querySelectorAll('li')].find((row) =>
    row.textContent?.startsWith('demo'),
  )!;
  expect(demo.className).toBe('disabled');
  expect(demo.querySelector('small:last-child')!.textContent).toBe('disabled');
  const toggle = demo.querySelector<HTMLButtonElement>('button[role="switch"]')!;
  expect(toggle.getAttribute('aria-checked')).toBe('false');
  expect(toggle.getAttribute('aria-label')).toBe('Enable skill demo');
  expect(toggle.disabled).toBe(false);
  await act(async () => toggle.click());
  expect(apiAct).toHaveBeenCalledWith({ action: 'set_config', patch: { disabledSkills: [] } });
  expect(fail).not.toHaveBeenCalled();
});

it('turns an enabled skill off in disabledSkills and reports a failed save', async () => {
  vi.mocked(apiAct).mockRejectedValueOnce(new Error('disk full'));
  const opened = await openSkillsList();
  const other = [...opened.querySelectorAll('li')].find((row) =>
    row.textContent?.startsWith('other'),
  )!;
  const toggle = other.querySelector<HTMLButtonElement>('button[role="switch"]')!;
  expect(toggle.getAttribute('aria-checked')).toBe('true');
  expect(toggle.getAttribute('aria-label')).toBe('Disable skill other');
  expect(toggle.title).toMatch(/hide this skill/);
  await act(async () => toggle.click());
  expect(apiAct).toHaveBeenCalledWith({
    action: 'set_config',
    patch: { disabledSkills: ['other'] },
  });
  expect(fail).toHaveBeenCalledWith(new Error('disk full'));
  expect(toggle.getAttribute('aria-checked')).toBe('true');
});

it('marks a project-disabled skill disabled by project and keeps its switch off', async () => {
  vi.mocked(call).mockResolvedValueOnce({
    docs: [{ path: '/repo/AGENTS.md', bytes: 1024 }],
    skills: [
      { name: 'demo', description: 'Demo', path: DEMO, disabled: true, disabledBy: 'project' },
      { name: 'other', description: 'Other', path: OTHER },
    ],
    invalidSkills: [],
  });
  const projectThread = { ...thread, id: 'project-thread' };
  await act(async () =>
    root.render(
      <ThreadChat
        thread={projectThread}
        details={
          { prs: [], stats: stats({ used: 50_000, window: 200_000, estimated: false }) } as never
        }
        transcripts={transcripts}
        controlItems={[]}
        queued={[]}
        detailsError=""
        save={vi.fn(async () => projectThread)}
        fail={fail}
        config={defaultConfig}
        openPalette={vi.fn()}
      />,
    ),
  );
  const opened = await openSkillsList();
  expect(opened.querySelector('.skills-summary')!.textContent).toBe(
    '2 skills · 1 disabled · 2 loaded',
  );
  const demo = [...opened.querySelectorAll('li')].find((row) =>
    row.textContent?.startsWith('demo'),
  )!;
  expect(demo.className).toBe('disabled');
  expect(demo.querySelector('small:last-child')!.textContent).toBe('disabled · project');
  const toggle = demo.querySelector<HTMLButtonElement>('button[role="switch"]')!;
  expect(toggle.getAttribute('aria-checked')).toBe('false');
  expect(toggle.disabled).toBe(true);
  expect(toggle.title).toMatch(/disabledSkillsByProject/);
});

it('keeps both skills when a second toggle is saved before the first finishes', async () => {
  const first = deferred();
  vi.mocked(apiAct).mockImplementationOnce(() => first.promise);
  const opened = await openSkillsList();
  const switchFor = (name: string) =>
    [...opened.querySelectorAll('li')]
      .find((row) => row.textContent?.startsWith(name))!
      .querySelector<HTMLButtonElement>('button[role="switch"]')!;
  await act(async () => switchFor('other').click());
  expect(apiAct).toHaveBeenCalledTimes(1);
  expect(apiAct).toHaveBeenNthCalledWith(1, {
    action: 'set_config',
    patch: { disabledSkills: ['other'] },
  });
  await act(async () => switchFor('demo').click());
  await act(async () => first.resolve({}));
  const written = vi
    .mocked(apiAct)
    .mock.calls.map(
      ([action]) => (action as { patch?: { disabledSkills?: string[] } }).patch?.disabledSkills,
    );
  expect(written.at(-1)).toEqual(['other', 'demo']);
  expect(switchFor('other').getAttribute('aria-checked')).toBe('false');
  expect(switchFor('demo').getAttribute('aria-checked')).toBe('false');
  expect(fail).not.toHaveBeenCalled();
});

it('shows a toggled skill disabled before its save finishes and rolls it back on failure', async () => {
  const save = deferred();
  vi.mocked(apiAct).mockImplementationOnce(() => save.promise);
  const opened = await openSkillsList();
  const other = [...opened.querySelectorAll('li')]
    .find((row) => row.textContent?.startsWith('other'))!
    .querySelector<HTMLButtonElement>('button[role="switch"]')!;
  await act(async () => other.click());
  expect(other.getAttribute('aria-checked')).toBe('false');
  await act(async () => save.reject(new Error('disk full')));
  expect(fail).toHaveBeenCalledWith(new Error('disk full'));
  expect(other.getAttribute('aria-checked')).toBe('true');
  expect(apiAct).toHaveBeenCalledTimes(1);
});

it('saves the combined list when the first of two quick toggles fails', async () => {
  const first = deferred();
  vi.mocked(apiAct).mockImplementationOnce(() => first.promise);
  const opened = await openSkillsList();
  const switchFor = (name: string) =>
    [...opened.querySelectorAll('li')]
      .find((row) => row.textContent?.startsWith(name))!
      .querySelector<HTMLButtonElement>('button[role="switch"]')!;
  await act(async () => switchFor('other').click());
  await act(async () => switchFor('demo').click());
  await act(async () => first.reject(new Error('first failed')));
  expect(fail).toHaveBeenCalledWith(new Error('first failed'));
  expect(apiAct).toHaveBeenCalledTimes(2);
  expect(apiAct).toHaveBeenNthCalledWith(2, {
    action: 'set_config',
    patch: { disabledSkills: ['other', 'demo'] },
  });
  expect(switchFor('other').getAttribute('aria-checked')).toBe('false');
  expect(switchFor('demo').getAttribute('aria-checked')).toBe('false');
});

it('does not let a config update during a pending save drop a newer toggle', async () => {
  const first = deferred();
  vi.mocked(apiAct).mockImplementationOnce(() => first.promise);
  const opened = await openSkillsList();
  const switchFor = (name: string) =>
    [...opened.querySelectorAll('li')]
      .find((row) => row.textContent?.startsWith(name))!
      .querySelector<HTMLButtonElement>('button[role="switch"]')!;
  await act(async () => switchFor('other').click());
  await act(async () => switchFor('demo').click());
  // The host's broadcast of the first save arrives while the second toggle waits.
  await render(
    { used: 50_000, window: 200_000, estimated: false },
    { ...defaultConfig, disabledSkills: ['other'] },
  );
  await act(async () => first.resolve({}));
  expect(apiAct).toHaveBeenCalledTimes(2);
  expect(apiAct).toHaveBeenNthCalledWith(2, {
    action: 'set_config',
    patch: { disabledSkills: ['other', 'demo'] },
  });
  expect(switchFor('demo').getAttribute('aria-checked')).toBe('false');
});
