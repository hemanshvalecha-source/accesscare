import { t, tx, LANGS } from '../i18n';
import { icon, logoUrl, logoDarkUrl, on, toast, formData, setFieldError, confirmDialog } from '../ui/core';
import { personas, signInDemo, getSettings, resetDemo, setGuide } from '../store';
import type { Role } from '../types';
import { esc } from '../util';
import { navigate } from '../router';

/** True only when a real auth provider has been configured at build time. */
export const AUTH_CONFIGURED = (import.meta.env.VITE_AUTH_PROVIDER ?? 'none') !== 'none';

function shell(title: string, body: string, side = ''): string {
  const dark = getSettings().theme === 'dark';
  return `<a href="#main" class="skip">${t('skip')}</a>
  <div class="auth">
    <aside class="auth-side">
      <a href="#/" class="auth-logo"><img src="${logoDarkUrl}" alt="AccessCare home" height="44"></a>
      <h2>${t('tagline')}</h2>
      <p>${tx('Referrals, appointments and travel in one place, for patients, families, health workers, hospitals and transport providers.', 'रेफ़रल, अपॉइंटमेंट और यात्रा एक जगह — मरीज़, परिवार, स्वास्थ्य कार्यकर्ता, अस्पताल और वाहन सेवा के लिए।')}</p>
      ${side}
      <p class="tiny">${t('notDiagnostic')}</p>
    </aside>
    <main id="main" class="auth-main">
      <div class="row between auth-top"><a href="#/" class="auth-logo-sm"><img src="${dark ? logoDarkUrl : logoUrl}" alt="AccessCare home" height="34"></a>
        <button class="icon-btn" data-act="toggle-lang">${icon('globe')} ${getSettings().lang === 'en' ? 'हिन्दी' : 'English'}</button></div>
      <div class="auth-card reveal">
        <h1 tabindex="-1" id="page-title">${esc(title)}</h1>
        ${body}
      </div>
    </main>
  </div>`;
}

function notConfiguredBanner(): string {
  if (AUTH_CONFIGURED) return '';
  return `<div class="notice notice-amber" role="note">${icon('info', 20)}<div><strong>${t('auth.notConfigured')}</strong><p>${t('auth.notConfiguredBody')}</p>
    <a class="btn btn-primary btn-sm" href="#/demo">${t('auth.useDemo')}</a></div></div>`;
}

function pwField(name: string, label: string, withMeter = false, autocomplete = 'current-password') {
  return `<label class="field"><span>${label}</span>
    <div class="pw-wrap"><input class="input" type="password" name="${name}" autocomplete="${autocomplete}" required ${withMeter ? 'data-input="pw-meter"' : ''}>
    <button type="button" class="pw-toggle" data-act="pw-toggle" aria-label="${t('auth.show')}" aria-pressed="false">${t('auth.show')}</button></div>
    ${withMeter ? `<div class="pw-meter" aria-live="polite"><div class="pw-bar"><i></i></div><span class="pw-text">${t('pw.label')}</span></div>` : ''}
  </label>`;
}

export function signin(): string {
  return shell(t('auth.signin'), `${notConfiguredBanner()}
    <form data-form="signin" novalidate>
      <label class="field"><span>${t('auth.email')}</span><input class="input" type="email" name="email" autocomplete="email" required></label>
      ${pwField('password', t('auth.password'))}
      <div class="row between wrap"><label class="check"><input type="checkbox" name="remember" checked> ${t('auth.remember')}</label><a href="#/forgot">${t('auth.forgot')}</a></div>
      <button class="btn btn-primary btn-block btn-lg">${t('auth.signin')}</button>
    </form>
    <div class="or"><span>${tx('or', 'या')}</span></div>
    <a href="#/demo" class="btn btn-ghost btn-block">${icon('play', 18)} ${t('auth.useDemo')}</a>
    <p class="center">${t('auth.noAccount')} <a href="#/signup">${t('auth.signup')}</a></p>`);
}

export function signup(): string {
  return shell(t('auth.signup'), `${notConfiguredBanner()}
    <p class="muted tiny">${icon('lock', 14)} ${t('auth.patientOnly')}</p>
    <form data-form="signup" novalidate class="grid g2 form-grid">
      <label class="field span2"><span>${t('auth.name')}</span><input class="input" name="name" autocomplete="name" required></label>
      <label class="field"><span>${t('auth.email')}</span><input class="input" type="email" name="email" autocomplete="email"></label>
      <label class="field"><span>${t('auth.mobile')}</span><input class="input" type="tel" name="mobile" inputmode="numeric" autocomplete="tel" maxlength="10"></label>
      <div class="span2 grid g2">${pwField('password', t('auth.password'), true, 'new-password')}${pwField('confirm', t('auth.confirm'), false, 'new-password')}</div>
      <label class="field"><span>${t('auth.lang')}</span><select class="input" name="lang">${LANGS.map((l) => `<option value="${l.code}">${l.label}</option>`).join('')}<option disabled>${tx('More regional languages coming', 'और क्षेत्रीय भाषाएँ जल्द')}</option></select></label>
      <label class="field"><span>${t('auth.village')}</span><input class="input" name="village" required></label>
      <label class="field"><span>${t('auth.district')}</span><input class="input" name="district" required></label>
      <label class="field"><span>${t('auth.state')}</span><input class="input" name="state" required></label>
      <label class="check span2 field"><input type="checkbox" name="consent" value="yes"> <span>${t('auth.consent')} <a href="#/" data-act="go-privacy">${t('privacy.title')}</a></span></label>
      <div class="span2"><button class="btn btn-primary btn-block btn-lg">${t('auth.signup')}</button></div>
    </form>
    <p class="center">${t('auth.haveAccount')} <a href="#/signin">${t('auth.signin')}</a></p>`);
}

export function forgot(): string {
  return shell(t('auth.reset'), `${notConfiguredBanner()}
    <p>${tx('Enter the email you registered with. If an account exists, the provider sends a reset link.', 'पंजीकृत ईमेल लिखें। खाता होने पर रीसेट लिंक भेजा जाता है।')}</p>
    <form data-form="forgot" novalidate>
      <label class="field"><span>${t('auth.email')}</span><input class="input" type="email" name="email" autocomplete="email" required></label>
      <button class="btn btn-primary btn-block">${t('auth.sendReset')}</button>
    </form>
    <p class="center"><a href="#/signin">${icon('back', 14)} ${t('auth.signin')}</a></p>`);
}

const ROLE_INFO: { role: Role; icon: string; en: string; hi: string }[] = [
  { role: 'worker', icon: 'activity', en: 'Create referrals, track responses, fix transport issues.', hi: 'रेफ़रल बनाएँ, जवाब देखें, वाहन समस्या सुलझाएँ।' },
  { role: 'hospital', icon: 'hospital', en: 'Review referrals, confirm appointments, manage slots.', hi: 'रेफ़रल देखें, अपॉइंटमेंट पक्की करें, समय प्रबंधित करें।' },
  { role: 'patient', icon: 'user', en: 'See where, when and how. Request transport. Journey Pass.', hi: 'कहाँ, कब, कैसे देखें। वाहन माँगें। यात्रा पास।' },
  { role: 'transport', icon: 'bus', en: 'Accept journeys, update pickup and trip status.', hi: 'यात्रा स्वीकार करें, पिकअप और स्थिति अपडेट करें।' },
  { role: 'caregiver', icon: 'users', en: 'Help a family member, within granted permissions.', hi: 'अनुमति के भीतर परिवार के सदस्य की मदद करें।' },
  { role: 'admin', icon: 'chart', en: 'Coordination analytics from demo records.', hi: 'डेमो रिकॉर्ड से समन्वय विश्लेषण।' },
];

export function demoPicker(): string {
  return shell(t('demo.title'), `
    <div class="notice notice-teal" role="note">${icon('shield', 20)}<div><strong>${t('demoBadge')}</strong><p>${t('demo.sub')} ${tx('Role switching is a demo convenience: in a real deployment, privileged roles are issued by an administrator and enforced on the server.', 'भूमिका बदलना केवल डेमो सुविधा है: असली व्यवस्था में विशेष भूमिकाएँ प्रशासक देते हैं और सर्वर पर लागू होती हैं।')}</p></div></div>
    <button class="experience wide" data-act="start-guide"><span class="exp-ic">${icon('play', 18)}</span><span><strong>${t('hero.experience')}</strong><small>${tx('Guided: health worker → hospital → patient → transport → pass → analytics', 'निर्देशित: स्वास्थ्य कार्यकर्ता → अस्पताल → मरीज़ → वाहन → पास → विश्लेषण')}</small></span></button>
    <div class="role-grid">
      ${ROLE_INFO.map((r) => {
        const ps = personas(r.role);
        return `<div class="role-card">
          <div class="row gap-s"><span class="role-ic">${icon(r.icon, 22)}</span><div><h3>${t('role.' + r.role)}</h3><p class="tiny muted">${tx(r.en, r.hi)}</p></div></div>
          ${ps.length > 1 ? `<label class="sr-only" for="ps-${r.role}">${t('demo.enter')}</label><select class="input input-sm" id="ps-${r.role}">${ps.map((p) => `<option value="${p.id}">${esc(p.name)} · ${esc(p.subtitle)}</option>`).join('')}</select>` : `<p class="tiny">${esc(ps[0].name)} · ${esc(ps[0].subtitle)}</p>`}
          <button class="btn btn-primary btn-block" data-act="demo-enter" data-role="${r.role}">${t('demo.enter')} ${t('role.' + r.role)}</button>
        </div>`;
      }).join('')}
    </div>
    <div class="row between wrap"><span class="tiny muted">${t('demoData')}.</span><button class="btn btn-ghost btn-sm" data-act="reset-demo">${icon('refresh', 16)} ${t('demo.reset')}</button></div>`,
    `<ul class="ticks light"><li>${tx('No personal information needed', 'कोई निजी जानकारी नहीं चाहिए')}</li><li>${tx('Data persists after refresh', 'रीफ़्रेश के बाद भी डेटा रहता है')}</li><li>${tx('Reset any time', 'कभी भी रीसेट करें')}</li></ul>`);
}

// ---------- handlers ----------
function strength(pw: string): number {
  let s = 0;
  if (pw.length >= 8) s++;
  if (pw.length >= 12) s++;
  if (/[A-Z]/.test(pw) && /[a-z]/.test(pw)) s++;
  if (/\d/.test(pw)) s++;
  if (/[^A-Za-z0-9]/.test(pw)) s++;
  return Math.min(4, Math.max(pw ? 1 : 0, s - (pw.length < 8 ? 1 : 0)));
}
on('input:pw-meter', (el) => {
  const v = (el as HTMLInputElement).value;
  const s = strength(v);
  const m = el.closest('.field')!.querySelector<HTMLElement>('.pw-meter')!;
  m.dataset.s = String(s);
  m.querySelector('.pw-text')!.textContent = `${t('pw.label')}: ${v ? t(['pw.weak', 'pw.weak', 'pw.fair', 'pw.good', 'pw.strong'][s]) : ''}`;
});
on('pw-toggle', (el) => {
  const input = el.parentElement!.querySelector('input')!;
  const show = input.type === 'password';
  input.type = show ? 'text' : 'password';
  el.textContent = show ? t('auth.hide') : t('auth.show');
  el.setAttribute('aria-pressed', String(show));
  el.setAttribute('aria-label', show ? t('auth.hide') : t('auth.show'));
});

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

function finish(form: HTMLFormElement, ok: boolean) {
  if (!ok) { toast(t('err.fix'), 'error'); form.querySelector<HTMLElement>('[aria-invalid="true"]')?.focus(); return false; }
  return true;
}

on('form:signin', (f) => {
  const form = f as HTMLFormElement; const d = formData(form);
  let ok = true;
  const e1 = !d.email ? t('err.required') : !EMAIL.test(d.email) ? t('err.email') : null; setFieldError(form, 'email', e1); ok &&= !e1;
  const e2 = !d.password ? t('err.required') : null; setFieldError(form, 'password', e2); ok &&= !e2;
  if (!finish(form, ok)) return;
  if (!AUTH_CONFIGURED) { form.reset(); toast(t('auth.notConfigured') + '. ' + t('auth.useDemo') + '.', 'info'); }
});

on('form:signup', (f) => {
  const form = f as HTMLFormElement; const d = formData(form);
  let ok = true;
  const set = (n: string, m: string | null) => { setFieldError(form, n, m); if (m) ok = false; };
  set('name', d.name?.trim() ? null : t('err.required'));
  set('email', d.email && !EMAIL.test(d.email) ? t('err.email') : null);
  set('mobile', d.mobile && !/^\d{10}$/.test(d.mobile) ? t('err.mobile') : null);
  if (!d.email && !d.mobile) set('email', t('err.contact'));
  set('password', !d.password ? t('err.required') : d.password.length < 8 || !/\d/.test(d.password) || !/[A-Za-z]/.test(d.password) ? t('err.pwShort') : null);
  set('confirm', d.confirm !== d.password || !d.confirm ? t('err.pwMatch') : null);
  set('village', d.village?.trim() ? null : t('err.required'));
  set('district', d.district?.trim() ? null : t('err.required'));
  set('state', d.state?.trim() ? null : t('err.required'));
  set('consent', d.consent === 'yes' ? null : t('err.consent'));
  if (!finish(form, ok)) return;
  // No provider configured: never store passwords or pretend an account was created.
  form.reset();
  toast(tx('Details are valid. Account creation needs an authentication provider; nothing was stored. Opening demo mode.', 'जानकारी सही है। खाता बनाने के लिए प्रमाणीकरण सेवा चाहिए; कुछ सहेजा नहीं गया। डेमो मोड खुल रहा है।'), 'info');
  navigate('#/demo');
});

on('form:forgot', (f) => {
  const form = f as HTMLFormElement; const d = formData(form);
  const e = !d.email ? t('err.required') : !EMAIL.test(d.email) ? t('err.email') : null;
  setFieldError(form, 'email', e);
  if (!finish(form, !e)) return;
  toast(AUTH_CONFIGURED ? tx('If an account exists, a reset link was sent.', 'खाता होने पर रीसेट लिंक भेजा गया।') : t('auth.notConfigured'), 'info');
});

on('go-privacy', () => { navigate('#/'); setTimeout(() => document.getElementById('privacy')?.scrollIntoView(), 120); });

on('demo-enter', (el) => {
  const role = el.dataset.role as Role;
  const sel = document.getElementById(`ps-${role}`) as HTMLSelectElement | null;
  signInDemo(role, sel?.value);
  navigate(role === 'admin' ? '#/app/analytics' : '#/app/home');
});

on('reset-demo', () => confirmDialog(t('demo.reset'), t('demo.resetConfirm'), t('demo.reset'), () => {
  resetDemo();
  toast(t('demo.resetDone'));
  navigate(location.hash || '#/');
}, { danger: true }));

on('start-guide', () => {
  setGuide({ active: true, startedAt: new Date().toISOString(), refId: undefined, passDownloaded: false, analyticsSeen: false, minimized: false });
  navigate('#/demo');
});
