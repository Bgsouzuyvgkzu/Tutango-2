import { useEffect, useRef } from 'react';
import { type LiveTarget, type Page, type Workspace } from '@tutango/core';
import { useWorkspace } from '../lib/workspace';
import { attachWorkspaceBoard } from '../whiteboard/workspace-bridge';

function homeTheme() {
  const style = getComputedStyle(document.documentElement);
  const token = (name: string) => style.getPropertyValue(name).trim();
  return { dark: document.documentElement.dataset.theme === 'dark', tokens: {
    ink: token('--ink'), 'ink-muted': token('--muted'), primary: token('--green'), 'primary-soft': token('--mint'),
    surface: token('--board'), canvas: token('--bg'), border: token('--line'), focus: token('--green'), font: style.fontFamily,
  } };
}
export default function LiveStudio({ target, navigate }: { target: LiveTarget; navigate: (p: Page) => void }) {
  const store = useWorkspace(), frame = useRef<HTMLIFrameElement>(null);
  const current = useRef(store); current.current = store;
  const snapshot = useRef(store.data); snapshot.current = store.data;
  const sessionId = useRef(crypto.randomUUID());
  const ready = useRef(false), attached = useRef(false);
  const start = () => {
    frame.current?.contentWindow?.postMessage({ type: 'tutango:whiteboard-start', subject: target.subject, topic: target.topic,
      grade: target.grade, language:store.data.profile.language, scopeId: target.id, vaultHosted: true, voiceEnabled: store.data.profile.voiceEnabled,
      reducedMotion: store.data.profile.reducedMotion, theme: homeTheme() }, location.origin);
    if (attached.current) frame.current?.contentWindow?.postMessage({ type: 'tutango:voice-bridge-ready' }, location.origin);
  };
  useEffect(() => {
    const element = frame.current;
    if (!element) return;
    let active = true, detachVoice: (() => void) | undefined;
    const update = (fn: (w: Workspace) => Workspace) => current.current.update(w => { const next = fn(w); snapshot.current = next; return next; });
    const detachHost = attachWorkspaceBoard(element, target, sessionId.current, {
      read: () => snapshot.current, update, notify: message => current.current.notify(message),
      flush: () => current.current.flush(), exit: () => navigate('learn'),
    });
    const receive = (event: MessageEvent) => {
      if (event.origin !== location.origin || event.source !== element.contentWindow) return;
      if (event.data?.type === 'tutango:whiteboard-ready') { ready.current = true; start(); }
    };
    window.addEventListener('message', receive);
    void import('../whiteboard/whiteboard-bridge').then(({ attachLocalVoice }) => {
      if (!active) return;
      detachVoice = attachLocalVoice(element, { input: { language: current.current.data.profile.language, keepWarm: true } });
      attached.current = true;
      if (ready.current) element.contentWindow?.postMessage({ type: 'tutango:voice-bridge-ready' }, location.origin);
    });
    const theme = new MutationObserver(() => element.contentWindow?.postMessage({ type: 'tutango:whiteboard-theme', theme: homeTheme() }, location.origin));
    theme.observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme'] });
    return () => { active = false; attached.current = false; detachHost(); detachVoice?.(); theme.disconnect(); window.removeEventListener('message', receive); };
  }, [target.id]);
  return <div className="live-studio">
    <iframe ref={frame} title={`Kiro teaching ${target.topic}`} src="/whiteboard-v17/index.html" allow="microphone"
      onLoad={() => { ready.current = true; start(); }} />
  </div>;
}
