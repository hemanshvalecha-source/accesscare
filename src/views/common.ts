// Notification centre and accessibility settings.
import { t, tx, getLang, LANGS } from '../i18n';
import { icon, on, pageHead, empty, toast } from '../ui/core';
import { myNotifications, markRead, markAllRead, getSettings, setSettings } from '../store';
import type { NotificationKind } from '../types';
import { esc, relTime } from '../util';
import { voiceSupported, startVoice, stopVoice, voiceActive } from '../a11y';
import { navigate } from '../router';

const KINDS: { k: NotificationKind; en: string; hi: string; ic: string }[] = [
  { k: 'referral', en: 'Referral updates', hi: 'रेफ़रल अपडेट', ic: 'file' },
  { k: 'appointment', en: 'Appointment confirmations', hi: 'अपॉइंटमेंट पुष्टि', ic: 'calendar' },
  { k: 'reschedule', en: 'Rescheduling', hi: 'समय बदलाव', ic: 'refresh' },
  { k: 'transport', en: 'Transport', hi: 'वाहन', ic: 'bus' },
  { k: 'reminder', en: 'Journey reminders', hi: 'यात्रा रिमाइंडर', ic: 'clock' },
  { k: 'followup', en: 'Follow-up reminders', hi: 'फ़ॉलो-अप रिमाइंडर', ic: 'task' },
  { k: 'issue', en: 'Unresolved issues', hi: 'अनसुलझी समस्याएँ', ic: 'alert' },
];

let nFilter: 'all' | 'unread' | NotificationKind = 'all';

export function notificationsView(): string {
  const prefs = getSettings().notifyPrefs;
  const all = myNotifications().filter((n) => prefs[n.kind]);
  const list = all.filter((n) => nFilter === 'all' || (nFilter === 'unread' ? !n.read : n.kind === nFilter));
  const L = getLang();
  return `${pageHead(t('nav.notifications'), tx('In-app demo notifications. SMS, email and messaging are not connected in this build.', 'ऐप में डेमो सूचनाएँ। इस संस्करण में SMS, ईमेल और मैसेजिंग जुड़ी नहीं हैं।'), `<button class="btn btn-ghost" data-act="n-all-read">${icon('check', 16)} ${t('btn.markRead')}</button>`)}
  <div class="filters reveal">${[['all', tx('All', 'सभी')], ['unread', tx('Unread', 'अपठित')], ...KINDS.map((k) => [k.k, tx(k.en, k.hi)])].map(([k, l]) => `<button class="pill ${nFilter === k ? 'on' : ''}" data-act="n-filter" data-k="${k}">${esc(l)}</button>`).join('')}</div>
  <div class="grid g-main">
    <section class="card reveal">${list.length ? `<ul class="nlist">${list.map((n) => {
      const k = KINDS.find((x) => x.k === n.kind)!;
      return `<li class="${n.read ? '' : 'unread'}"><span class="n-ic k-${n.kind}">${icon(k.ic, 18)}</span><div class="n-main"><strong>${esc(n.title)}</strong><p>${esc(n.body)}</p><small>${esc(tx(k.en, k.hi))} · ${esc(relTime(n.at, L))}</small></div>
        <div class="n-acts">${n.link ? `<button class="btn btn-ghost btn-sm" data-act="n-open" data-id="${n.id}" data-link="${esc(n.link)}">${t('btn.view')}</button>` : ''}${!n.read ? `<button class="icon-btn sm" data-act="n-read" data-id="${n.id}" aria-label="${tx('Mark as read', 'पढ़ा हुआ करें')}">${icon('check', 16)}</button>` : ''}</div></li>`;
    }).join('')}</ul>` : empty(t('empty.notifications'), tx('New updates about referrals, appointments and travel appear here.', 'रेफ़रल, अपॉइंटमेंट और यात्रा के नए अपडेट यहाँ दिखेंगे।'), 'bell')}</section>
    <form class="card reveal" data-form="n-prefs"><h2>${t('set.notify')}</h2>
      ${KINDS.map((k) => `<label class="switch"><input type="checkbox" name="${k.k}" ${prefs[k.k] ? 'checked' : ''}><span>${icon(k.ic, 16)} ${tx(k.en, k.hi)}</span></label>`).join('')}
      <fieldset class="checks"><legend>${tx('Channels', 'माध्यम')}</legend>
        <label class="check"><input type="checkbox" checked disabled> ${tx('In-app (demo)', 'ऐप में (डेमो)')}</label>
        <label class="check"><input type="checkbox" disabled> SMS <span class="chip chip-grey">${tx('Not configured', 'उपलब्ध नहीं')}</span></label>
        <label class="check"><input type="checkbox" disabled> Email <span class="chip chip-grey">${tx('Not configured', 'उपलब्ध नहीं')}</span></label></fieldset>
      <button class="btn btn-primary">${t('btn.save')}</button></form>
  </div>`;
}
on('n-filter', (el) => { nFilter = el.dataset.k as typeof nFilter; window.dispatchEvent(new Event('ac:render')); });
on('n-read', (el) => markRead(el.dataset.id!));
on('n-all-read', () => { markAllRead(); toast(t('toast.saved')); });
on('n-open', (el) => { markRead(el.dataset.id!); navigate(el.dataset.link!); });
on('form:n-prefs', (f) => {
  const form = f as HTMLFormElement;
  const p = { ...getSettings().notifyPrefs };
  for (const k of KINDS) p[k.k] = (form.elements.namedItem(k.k) as HTMLInputElement).checked;
  setSettings({ notifyPrefs: p });
  toast(t('toast.saved'));
});

export function settingsView(): string {
  const s = getSettings();
  const sw = (key: keyof typeof s, label: string, ic: string, desc: string) => `<label class="switch big"><input type="checkbox" data-change="set" data-k="${key}" ${s[key] ? 'checked' : ''}><span>${icon(ic, 20)} <strong>${label}</strong><small>${desc}</small></span></label>`;
  return `${pageHead(t('set.title'), tx('These settings are saved on this device.', 'ये सेटिंग इस डिवाइस पर सहेजी जाती हैं।'))}
  <div class="grid g2">
    <section class="card reveal"><h2>${t('set.lang')}</h2>
      <div class="seg big">${LANGS.map((l) => `<button class="${s.lang === l.code ? 'on' : ''}" aria-pressed="${s.lang === l.code}" data-act="set-lang" data-l="${l.code}">${l.label}</button>`).join('')}</div>
      <p class="tiny muted">${tx('Regional languages can be added as translation files without code changes.', 'क्षेत्रीय भाषाएँ बिना कोड बदले अनुवाद फ़ाइलों से जोड़ी जा सकती हैं।')}</p>
      ${sw('simple', t('set.simple'), 'sparkle', tx('Fewer details, plainer words, bigger buttons', 'कम विवरण, आसान शब्द, बड़े बटन'))}
      ${sw('largeText', t('set.large'), 'text', tx('Increase text size across the app', 'पूरे ऐप में अक्षर बड़े करें'))}
    </section>
    <section class="card reveal"><h2>${tx('Display', 'डिस्प्ले')}</h2>
      ${sw('theme', t('set.theme'), 'moon', tx('Dark colours for low light', 'कम रोशनी के लिए गहरे रंग'))}
      ${sw('highContrast', t('set.contrast'), 'contrast', tx('Stronger borders and text colours', 'मोटी रेखाएँ और गहरे अक्षर'))}
      ${sw('reduceMotion', t('set.motion'), 'activity', tx('Turn off animations', 'एनिमेशन बंद करें'))}
      ${sw('lowBandwidth', t('set.lowbw'), 'wifi', tx('Hide illustrations and 3D, lighter pages', 'चित्र और 3D छिपाएँ, हल्के पेज'))}
    </section>
    <section class="card reveal"><h2>${tx('Listen and speak', 'सुनें और बोलें')}</h2>
      <p>${tx('Read aloud uses your browser’s built-in voice. Press the speaker button at the top of any page.', 'पढ़कर सुनाना आपके ब्राउज़र की आवाज़ का उपयोग करता है। किसी भी पेज पर ऊपर स्पीकर बटन दबाएँ।')}</p>
      <button class="btn btn-ghost" data-act="read-page">${icon('speaker', 18)} ${t('btn.readAloud')}</button>
      <h3>${t('set.voice')}</h3>
      ${voiceSupported() ? `<p class="tiny muted">${tx('Say: home, referrals, appointments, transport, journey pass, help, notifications, hospital finder, settings.', 'बोलें: होम, रेफ़रल, अपॉइंटमेंट, वाहन, यात्रा पास, सहायता, सूचनाएँ, अस्पताल, सेटिंग।')}</p>
        <button class="btn ${voiceActive() ? 'btn-danger-ghost' : 'btn-primary'}" data-act="voice-toggle">${icon('mic', 18)} ${voiceActive() ? t('btn.stop') : t('set.voice')}</button>` : `<p class="notice notice-amber">${t('voice.unsupported')}</p>`}
    </section>
    <section class="card reveal"><h2>${tx('Keyboard', 'कीबोर्ड')}</h2>
      <ul class="ticks"><li>${tx('Tab / Shift+Tab to move, Enter to activate', 'Tab / Shift+Tab से चलें, Enter से चुनें')}</li><li>${tx('“Skip to main content” link at the top', 'ऊपर “मुख्य सामग्री पर जाएँ” लिंक')}</li><li>${tx('Esc closes dialogs', 'Esc से डायलॉग बंद')}</li><li>${tx('Alt+H home, Alt+N notifications, Alt+R read aloud', 'Alt+H होम, Alt+N सूचनाएँ, Alt+R पढ़कर सुनाएँ')}</li></ul>
    </section>
  </div>`;
}
on('change:set', (el) => {
  const k = el.dataset.k as 'simple';
  const v = (el as HTMLInputElement).checked;
  if (k === ('theme' as string)) setSettings({ theme: v ? 'dark' : 'light' });
  else setSettings({ [k]: v });
});
on('set-lang', (el) => setSettings({ lang: el.dataset.l as 'en' | 'hi' }));
on('voice-toggle', () => { if (voiceActive()) { stopVoice(); window.dispatchEvent(new Event('ac:render')); } else startVoice(); });
