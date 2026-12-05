// CareBot: floating help assistant available on every page. Knowledge-based demo (no AI service,
// no API keys, nothing leaves the browser except speech recognition, which the browser's own
// provider may process). Only non-sensitive messages are kept in history on this device.
import { answer, intro, suggestions, replyLang, type BotReply, type BotAction } from './brain';
import { getLang, tx } from '../i18n';
import { icon } from '../ui/core';
import { navigate, current } from '../router';
import { esc } from '../util';
import { getSettings, getSession, subscribe } from '../store';

interface Msg { from: 'me' | 'bot'; text: string; actions?: BotAction[]; tone?: string; sensitive?: boolean; err?: boolean }
const KEY = 'accesscare.carebot.v1';
type SRec = { start(): void; stop(): void; abort(): void; lang: string; interimResults: boolean; continuous: boolean; onresult: ((e: { results: ArrayLike<ArrayLike<{ transcript: string }>> }) => void) | null; onend: (() => void) | null; onerror: ((e: { error: string }) => void) | null };
const SR = (window as unknown as { SpeechRecognition?: new () => SRec; webkitSpeechRecognition?: new () => SRec }).SpeechRecognition ?? (window as unknown as { webkitSpeechRecognition?: new () => SRec }).webkitSpeechRecognition;

let root: HTMLElement; let open = false; let big = false; let busy = false; let autoSpeak = false; let micOk = false; let rec: SRec | null = null;
let msgs: Msg[] = [];
let lastQ = ''; let enter = false; let seen = 0;

function load() { try { msgs = (JSON.parse(localStorage.getItem(KEY) ?? '[]') as Msg[]).slice(-30); } catch { msgs = []; } }
function save() { try { localStorage.setItem(KEY, JSON.stringify(msgs.filter((m) => !m.sensitive && !m.err).slice(-30))); } catch { /* storage full or blocked */ } }
const hiUI = () => getLang() === 'hi';
const onExplorer = () => current().path.startsWith('/app/explorer');

export function initCareBot() {
  if (document.getElementById('carebot')) return;
  load();
  root = document.createElement('div'); root.id = 'carebot'; root.className = 'cb';
  document.body.appendChild(root);
  render();
  root.addEventListener('click', onClick);
  root.addEventListener('submit', onSubmit);
  root.addEventListener('keydown', (e) => { if (e.key === 'Escape' && open) { e.stopPropagation(); toggle(false); } });
  window.addEventListener('hashchange', () => { root.classList.toggle('cb-ex', onExplorer()); if (open && matchMedia('(max-width: 640px)').matches) { open = false; stopMic(); render(); } });
  let lang = getLang();
  subscribe(() => { if (getLang() !== lang) { lang = getLang(); render(); } });
  root.classList.toggle('cb-ex', onExplorer());
}

function fab() {
  return `<button class="cb-fab" data-cb="toggle" aria-expanded="${open}" aria-controls="cb-panel" title="${tx('CareBot help assistant', 'केयरबॉट सहायक')}">
    <span class="cb-ring" aria-hidden="true"></span>${botFace(30)}<span class="cb-fab-l">${tx('Ask CareBot', 'केयरबॉट से पूछें')}</span></button>`;
}
function botFace(s: number) {
  return `<svg class="cb-face" width="${s}" height="${s}" viewBox="0 0 32 32" aria-hidden="true"><rect x="5" y="8" width="22" height="17" rx="7" fill="currentColor" opacity=".18"/><rect x="5" y="8" width="22" height="17" rx="7" fill="none" stroke="currentColor" stroke-width="2"/><circle class="cb-eye" cx="12" cy="16.5" r="2.1" fill="currentColor"/><circle class="cb-eye" cx="20" cy="16.5" r="2.1" fill="currentColor"/><path d="M16 8V4.5" stroke="currentColor" stroke-width="2" stroke-linecap="round"/><circle cx="16" cy="3.6" r="1.8" fill="currentColor"/><path d="M12.5 21h7" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"/></svg>`;
}

function render() {
  const hi = hiUI();
  root.classList.toggle('open', open); root.classList.toggle('big', big);
  root.innerHTML = `${fab()}
  <section class="cb-panel ${enter ? 'cb-enter' : ''}" id="cb-panel" role="dialog" aria-modal="false" aria-labelledby="cb-title" ${open ? '' : 'hidden'}>
    <header class="cb-head">
      <div class="cb-av">${botFace(26)}</div>
      <div class="cb-ttl"><b id="cb-title">CareBot</b><small>${tx('Knowledge-based demo assistant · no AI service connected', 'ज्ञान-आधारित डेमो सहायक · कोई AI सेवा नहीं जुड़ी')}</small></div>
      <button class="cb-ib" data-cb="speak-toggle" aria-pressed="${autoSpeak}" title="${tx('Read replies aloud', 'जवाब पढ़कर सुनाएँ')}">${icon('speaker', 18)}<span class="sr-only">${tx('Read replies aloud', 'जवाब पढ़कर सुनाएँ')}</span></button>
      <button class="cb-ib" data-cb="clear" title="${tx('Clear chat', 'चैट साफ़ करें')}">${icon('trash', 18)}<span class="sr-only">${tx('Clear chat', 'चैट साफ़ करें')}</span></button>
      <button class="cb-ib cb-expand" data-cb="expand" aria-pressed="${big}" title="${big ? tx('Make smaller', 'छोटा करें') : tx('Expand', 'बड़ा करें')}">${big ? '⤡' : '⤢'}<span class="sr-only">${big ? tx('Make smaller', 'छोटा करें') : tx('Expand', 'बड़ा करें')}</span></button>
      <button class="cb-ib" data-cb="toggle" title="${tx('Minimise', 'छोटा करें')}">${icon('x', 18)}<span class="sr-only">${tx('Minimise', 'छोटा करें')}</span></button>
    </header>
    <div class="cb-note">${icon('info', 14)} ${tx('Not medical advice. For emergencies call 112.', 'यह चिकित्सा सलाह नहीं है। आपात स्थिति में 112 पर कॉल करें।')}</div>
    <div class="cb-log" id="cb-log" role="log" aria-live="polite" aria-relevant="additions">
      <div class="cb-msg bot">${esc(intro(hi))}</div>
      ${msgs.map((m, i) => msgHtml(m, i)).join('')}
      ${busy ? typing() : ''}
    </div>
    <div class="cb-sugg" aria-label="${tx('Suggested questions', 'सुझाए गए सवाल')}">${suggestions(hi).map((s) => `<button class="cb-chip" data-cb="ask" data-q="${esc(s)}">${esc(s)}</button>`).join('')}</div>
    <form class="cb-form" data-cbf="send" autocomplete="off">
      <label class="sr-only" for="cb-in">${tx('Your question', 'आपका सवाल')}</label>
      <input id="cb-in" maxlength="300" placeholder="${tx('Ask in English or हिन्दी…', 'हिन्दी या English में पूछें…')}" ${busy ? 'disabled' : ''}>
      ${SR ? `<button type="button" class="cb-ib cb-mic ${rec ? 'on' : ''}" data-cb="mic" aria-pressed="${!!rec}" title="${tx('Speak your question', 'बोलकर पूछें')}">${icon('mic', 18)}<span class="sr-only">${tx('Speak your question', 'बोलकर पूछें')}</span></button>` : ''}
      <button class="cb-send" ${busy ? 'disabled' : ''} title="${tx('Send', 'भेजें')}">${icon('send', 18)}<span class="sr-only">${tx('Send', 'भेजें')}</span></button>
    </form>
  </section>`;
  root.classList.toggle('cb-ex', onExplorer());
  enter = false; seen = msgs.length;
  scrollLog();
}
const typing = () => `<div class="cb-msg bot cb-typing" aria-label="${tx('CareBot is typing', 'केयरबॉट लिख रहा है')}"><i></i><i></i><i></i></div>`;
function msgHtml(m: Msg, i?: number) {
  const nw = i !== undefined && i >= seen ? ' cb-new' : '';
  if (m.from === 'me') return `<div class="cb-msg me${nw}">${esc(m.text)}</div>`;
  const acts = (m.actions ?? []).map((a) => a.href ? `<a class="cb-act" href="${esc(a.href)}" ${a.href.startsWith('http') ? 'target="_blank" rel="noopener noreferrer"' : ''} data-cb="link">${esc(a.label)}</a>`
    : a.explore ? `<button class="cb-act" data-cb="explore" data-v="${esc(a.explore)}">${icon('cube', 14)} ${esc(a.label)}</button>`
    : `<button class="cb-act" data-cb="ask" data-q="${esc(a.ask ?? a.label)}">${esc(a.label)}</button>`).join('');
  return `<div class="cb-msg bot${nw} ${m.tone ? 'cb-' + m.tone : ''} ${m.err ? 'cb-err' : ''}" ${i !== undefined ? `data-i="${i}"` : ''}>${esc(m.text).replace(/\n/g, '<br>')}
    ${m.err ? `<button class="cb-act" data-cb="retry">${tx('Try again', 'फिर कोशिश करें')}</button>` : ''}
    ${acts ? `<div class="cb-acts">${acts}</div>` : ''}
    ${!m.err ? `<button class="cb-say" data-cb="say" data-t="${esc(m.text)}" title="${tx('Read aloud', 'पढ़कर सुनाएँ')}">${icon('speaker', 14)}<span class="sr-only">${tx('Read aloud', 'पढ़कर सुनाएँ')}</span></button>` : ''}</div>`;
}
function scrollLog() { const l = root.querySelector('#cb-log'); if (l) l.scrollTop = l.scrollHeight; }

function toggle(force?: boolean) {
  open = force ?? !open; enter = open; render();
  if (open) (root.querySelector('#cb-in') as HTMLInputElement | null)?.focus();
  else { stopMic(); (root.querySelector('.cb-fab') as HTMLElement | null)?.focus(); }
}

function ask(q: string) {
  q = q.trim().slice(0, 300); if (!q || busy) return;
  lastQ = q; msgs.push({ from: 'me', text: q }); busy = true; render();
  const delay = getSettings().reduceMotion ? 150 : 450 + Math.min(900, q.length * 12);
  setTimeout(() => {
    let r: BotReply;
    try { r = answer(q, onExplorer()); }
    catch (e) { console.error(e); r = { text: tx('Sorry, something went wrong while answering. Please try again.', 'माफ़ कीजिए, जवाब देने में गड़बड़ी हुई। फिर कोशिश करें।') }; msgs.push({ from: 'bot', text: r.text, err: true }); busy = false; render(); return; }
    // the question itself may contain personal details if the answer does
    if (r.sensitive) msgs[msgs.length - 1].sensitive = true;
    msgs.push({ from: 'bot', text: r.text, actions: r.actions, tone: r.tone, sensitive: r.sensitive });
    busy = false; save(); render();
    (root.querySelector('#cb-in') as HTMLInputElement | null)?.focus();
    if (autoSpeak) say(r.text, replyLang(q));
  }, delay);
}

function say(text: string, lang: 'hi' | 'en' = /[ऀ-ॿ]/.test(text) ? 'hi' : 'en') {
  if (!('speechSynthesis' in window)) return;
  speechSynthesis.cancel();
  const u = new SpeechSynthesisUtterance(text.replace(/[•\n]/g, ' ').slice(0, 1500)); u.lang = lang === 'hi' ? 'hi-IN' : 'en-IN';
  const v = speechSynthesis.getVoices().find((x) => x.lang === u.lang) ?? speechSynthesis.getVoices().find((x) => x.lang.startsWith(u.lang.slice(0, 2)));
  if (v) u.voice = v; u.rate = 0.95; speechSynthesis.speak(u);
}

function startMic() {
  if (!SR) return;
  if (!micOk) {
    msgs.push({ from: 'bot', text: tx('Voice input uses your browser’s speech recognition, which may send audio to the browser maker’s service. AccessCare itself does not record or store audio. Tap the microphone again to start.', 'आवाज़ से पूछने के लिए ब्राउज़र की स्पीच रिकग्निशन इस्तेमाल होती है, जो ऑडियो ब्राउज़र कंपनी की सेवा को भेज सकती है। एक्सेसकेयर ख़ुद ऑडियो रिकॉर्ड या सेव नहीं करता। शुरू करने के लिए माइक दोबारा दबाएँ।') });
    micOk = true; render(); return;
  }
  try {
    rec = new SR(); rec.lang = hiUI() ? 'hi-IN' : 'en-IN'; rec.interimResults = false; rec.continuous = false;
    rec.onresult = (e) => { const said = e.results[0]?.[0]?.transcript ?? ''; stopMic(); if (said) ask(said); };
    rec.onerror = (e) => { stopMic(); msgs.push({ from: 'bot', err: false, text: e.error === 'not-allowed' || e.error === 'service-not-allowed' ? tx('Microphone access was blocked. You can type your question instead.', 'माइक की अनुमति नहीं मिली। आप सवाल लिखकर पूछ सकते हैं।') : tx('I could not hear that. Please try again or type your question.', 'आवाज़ सुनाई नहीं दी। फिर कोशिश करें या लिखकर पूछें।') }); render(); };
    rec.onend = () => { if (rec) { rec = null; render(); } };
    rec.start(); render();
  } catch { rec = null; msgs.push({ from: 'bot', text: tx('Voice input is not available here. Please type your question.', 'यहाँ आवाज़ से पूछना उपलब्ध नहीं है। सवाल लिखें।') }); render(); }
}
function stopMic() { const r = rec; rec = null; try { r?.abort(); } catch { /* not running */ } }

function goExplore(v: string) {
  const [dest, hid, dep] = v.split('|');
  if (!getSession()) { navigate('#/demo'); return; }
  if (onExplorer()) {
    window.dispatchEvent(new CustomEvent('carebot:explorer', { detail: { dest } }));
    if (matchMedia('(max-width: 640px)').matches) toggle(false);
    msgs.push({ from: 'bot', text: tx('Highlighted in the explorer. Press “Start navigation” there when you are ready.', 'एक्सप्लोरर में दिखा दिया है। तैयार हों तो वहाँ “रास्ता शुरू करें” दबाएँ।') }); render();
    return;
  }
  try { sessionStorage.setItem('ac-carebot-dest', dest); } catch { /* blocked */ }
  toggle(false);
  navigate(`#/app/explorer${hid ? '/' + hid + (dep ? '/' + dep : '') : ''}`);
}

function onClick(e: MouseEvent) {
  const b = (e.target as HTMLElement).closest<HTMLElement>('[data-cb]'); if (!b) return;
  switch (b.dataset.cb) {
    case 'toggle': toggle(); break;
    case 'expand': big = !big; render(); break;
    case 'clear': msgs = []; save(); if ('speechSynthesis' in window) speechSynthesis.cancel(); render(); (root.querySelector('#cb-in') as HTMLInputElement | null)?.focus(); break;
    case 'ask': ask(b.dataset.q ?? ''); break;
    case 'retry': msgs = msgs.filter((m) => !m.err); if (msgs[msgs.length - 1]?.from === 'me') msgs.pop(); ask(lastQ); break;
    case 'say': say(b.dataset.t ?? ''); break;
    case 'speak-toggle': autoSpeak = !autoSpeak; if (!autoSpeak && 'speechSynthesis' in window) speechSynthesis.cancel(); render(); break;
    case 'mic': if (rec) { stopMic(); render(); } else startMic(); break;
    case 'explore': goExplore(b.dataset.v ?? ''); break;
    case 'link': if ((b as HTMLAnchorElement).getAttribute('href')?.startsWith('#') && matchMedia('(max-width: 640px)').matches) toggle(false); break;
  }
}
function onSubmit(e: Event) {
  e.preventDefault();
  const inp = root.querySelector('#cb-in') as HTMLInputElement; const v = inp.value; inp.value = ''; ask(v);
}
