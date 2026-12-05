// Read-aloud (browser speech synthesis) and consent-gated voice navigation.
// No audio is recorded or uploaded by AccessCare.
import { t, getLang } from './i18n';
import { on, openModal, closeModal, toast, icon } from './ui/core';
import { navigate } from './router';
import { getSession, setSettings, getSettings } from './store';

export function speak(text: string) {
  if (!('speechSynthesis' in window)) { toast('Read-aloud is not supported in this browser.', 'error'); return; }
  speechSynthesis.cancel();
  const clean = text.replace(/\s+/g, ' ').trim().slice(0, 3000);
  if (!clean) return;
  const u = new SpeechSynthesisUtterance(clean);
  const lang = getLang() === 'hi' ? 'hi-IN' : 'en-IN';
  u.lang = lang;
  const v = speechSynthesis.getVoices().find((x) => x.lang === lang) ?? speechSynthesis.getVoices().find((x) => x.lang.startsWith(lang.slice(0, 2)));
  if (v) u.voice = v;
  u.rate = getSettings().simple ? 0.85 : 0.95;
  speechSynthesis.speak(u);
  toast(t('btn.readAloud') + '…', 'info');
}

on('read-page', () => {
  if ('speechSynthesis' in window && speechSynthesis.speaking) { speechSynthesis.cancel(); toast(t('btn.stop'), 'info'); return; }
  const main = document.querySelector('main') as HTMLElement | null;
  if (!main) return;
  const clone = main.cloneNode(true) as HTMLElement;
  clone.querySelectorAll('svg, script, style, .sr-only, select').forEach((n) => n.remove());
  speak(clone.innerText);
});

// ---------------- voice navigation ----------------
type SR = { start(): void; stop(): void; lang: string; continuous: boolean; interimResults: boolean; onresult: ((e: { results: ArrayLike<ArrayLike<{ transcript: string }>> & { length: number } }) => void) | null; onend: (() => void) | null; onerror: ((e: { error: string }) => void) | null };
const SRClass = (window as unknown as { SpeechRecognition?: new () => SR; webkitSpeechRecognition?: new () => SR }).SpeechRecognition
  ?? (window as unknown as { webkitSpeechRecognition?: new () => SR }).webkitSpeechRecognition;

let rec: SR | null = null;
let active = false;
let consented = false;

export const voiceSupported = () => !!SRClass;
export const voiceActive = () => active;

const COMMANDS: [RegExp, string][] = [
  [/home|dashboard|होम|घर|डैशबोर्ड/, '#/app/home'],
  [/referral|रेफ़रल|रेफरल|पर्ची/, '#/app/referrals'],
  [/appointment|अपॉइंटमेंट|मुलाक़ात|मुलाकात/, '#/app/appointments'],
  [/transport|ride|vehicle|वाहन|गाड़ी|गाडी/, '#/app/transport'],
  [/pass|ticket|पास/, '#/app/pass'],
  [/help|मदद|सहायता/, '#/app/help'],
  [/notification|सूचना/, '#/app/notifications'],
  [/hospital|finder|अस्पताल/, '#/app/finder'],
  [/setting|accessib|सेटिंग|सुगमता/, '#/app/settings'],
  [/explore|3d|map|नक्शा/, '#/app/explorer'],
];

export function startVoice() {
  if (!SRClass) { toast(t('voice.unsupported'), 'error'); return; }
  if (!consented) {
    const m = openModal(`<h2>${icon('mic', 22)} ${t('voice.consentTitle')}</h2><p>${t('voice.consentBody')}</p>
      <div class="row end gap"><button class="btn btn-ghost" data-act="modal-close">${t('btn.cancel')}</button><button class="btn btn-primary" id="voice-ok">${t('voice.allow')}</button></div>`, { label: t('voice.consentTitle') });
    m.querySelector('#voice-ok')!.addEventListener('click', () => { consented = true; closeModal(); startVoice(); });
    return;
  }
  rec = new SRClass();
  rec.lang = getLang() === 'hi' ? 'hi-IN' : 'en-IN';
  rec.continuous = true;
  rec.interimResults = false;
  rec.onresult = (e) => {
    const said = e.results[e.results.length - 1][0].transcript.toLowerCase();
    const hit = COMMANDS.find(([re]) => re.test(said));
    if (hit && getSession()) { navigate(hit[1]); toast(`🎙 “${said}”`, 'info'); }
    else toast(`🎙 “${said}” ?`, 'info');
  };
  rec.onend = () => { if (active) try { rec?.start(); } catch { /* already started */ } };
  rec.onerror = (e) => { if (e.error === 'not-allowed') { active = false; toast('Microphone permission denied.', 'error'); window.dispatchEvent(new Event('ac:render')); } };
  try { rec.start(); active = true; toast(t('voice.listening'), 'info'); document.body.classList.add('voice-on'); window.dispatchEvent(new Event('ac:render')); } catch { toast(t('voice.unsupported'), 'error'); }
}
export function stopVoice() { active = false; rec?.stop(); rec = null; document.body.classList.remove('voice-on'); }

// ---------------- settings application ----------------
export function applySettings() {
  const s = getSettings();
  const root = document.documentElement;
  root.dataset.theme = s.theme;
  root.classList.toggle('large-text', s.largeText);
  root.classList.toggle('high-contrast', s.highContrast);
  root.classList.toggle('simple', s.simple);
  root.classList.toggle('low-bw', s.lowBandwidth);
  const reduce = s.reduceMotion || s.lowBandwidth || matchMedia('(prefers-reduced-motion: reduce)').matches;
  root.classList.toggle('reduce-motion', reduce);
}

on('toggle-lang', () => setSettings({ lang: getSettings().lang === 'en' ? 'hi' : 'en' }));
on('toggle-theme', () => setSettings({ theme: getSettings().theme === 'dark' ? 'light' : 'dark' }));

document.addEventListener('keydown', (e) => {
  if (!e.altKey || !getSession()) return;
  const k = e.key.toLowerCase();
  if (k === 'h') { e.preventDefault(); navigate('#/app/home'); }
  if (k === 'n') { e.preventDefault(); navigate('#/app/notifications'); }
  if (k === 'r') { e.preventDefault(); (document.querySelector('[data-act="read-page"]') as HTMLElement | null)?.click(); }
});
