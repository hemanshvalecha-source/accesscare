// CareBot knowledge engine: a rule-based, offline assistant (no AI service is connected).
// It reads only the data the signed-in demo role is already allowed to see, never diagnoses,
// prescribes or interprets results, and sends medical or emergency concerns to professionals.
import { getSession, referralsForSession, appointment, transport, hospital, dept, patient, can, caregiverScopes, getDB } from '../store';
import { getLang, t } from '../i18n';
import { fmtDate, fmtTime } from '../util';
import { buildLayout, deptLabel } from '../explorer/layout';
import { EQUIP_TEXT, EQUIP_DISCLAIMER, type EquipKind } from '../explorer/equip-text';
import type { Referral, CaregiverScope } from '../types';

export interface BotAction { label: string; href?: string; explore?: string; ask?: string }
export interface BotReply { text: string; actions?: BotAction[]; sensitive?: boolean; tone?: 'urgent' | 'caution' }

const EMERGENCY_SOURCE = 'https://www.mha.gov.in/en/commoncontent/emergency-response-support-system-erss';

/** Hindi reply when the question is in Devanagari, or the app is set to Hindi. */
export function replyLang(q: string): 'hi' | 'en' { return /[\u0900-\u097F]/.test(q) ? 'hi' : /[a-z]{3,}/i.test(q) ? 'en' : getLang(); }

// Places in the illustrative explorer model, with words people use for them.
const PLACES: { id: string; re: RegExp }[] = [
  { id: 'pharmacy', re: /pharmac|chemist|medicine counter|dawa|दवा|फार्मेसी|फ़ार्मेसी|केमिस्ट/ },
  { id: 'reception', re: /reception|registration|front desk|help desk|रिसेप्शन|पंजीकरण|रजिस्ट्रेशन/ },
  { id: 'lab', re: /\blab\b|laborator|blood test|sample|लैब|प्रयोगशाला|खून की जाँच|जांच घर/ },
  { id: 'xray', re: /radiolog|x-?ray|एक्स-?रे|रेडियोलॉजी|रेडियोलोजी/ },
  { id: 'ct', re: /\bct\b|cat scan|सीटी/ },
  { id: 'mri', re: /\bmri\b|एमआरआई/ },
  { id: 'usg', re: /ultrasound|sonograph|\busg\b|अल्ट्रासाउंड|सोनोग्राफी/ },
  { id: 'wc0', re: /toilet|washroom|restroom|bathroom|\bwc\b|शौचालय|बाथरूम|टॉयलेट/ },
  { id: 'cafe', re: /cafe|canteen|cafeteria|food|tea|कैंटीन|खाना|चाय/ },
  { id: 'waiting', re: /waiting|lounge|प्रतीक्षा|वेटिंग/ },
  { id: 'opd', re: /\bopd\b|outpatient|ओपीडी/ },
  { id: 'lift0', re: /\blift\b|elevator|लिफ़्ट|लिफ्ट/ },
  { id: 'entrance', re: /entrance|exit|way out|gate|प्रवेश|निकास|गेट/ },
  { id: '@dept', re: /my department|my clinic|my appointment room|मेरा विभाग/ },
];
const DEPT_RE: [string, RegExp][] = [
  ['cardiology', /cardio|heart clinic|हृदय|दिल/], ['orthopaedics', /ortho|bone|हड्डी/], ['ophthalmology', /ophthal|eye|नेत्र|आँख/],
  ['obgyn', /gyn|obstet|maternity|प्रसूति|स्त्री/], ['paediatrics', /paediat|pediat|child|बाल रोग|बच्चों/], ['medicine', /general medicine|सामान्य चिकित्सा/],
  ['ent', /\bent\b|\bears?\b|\bnose\b|throat|कान|गला/], ['nephrology', /nephro|kidney|गुर्दा|किडनी/], ['neurology', /neuro|brain|तंत्रिका|दिमाग/], ['oncology', /onco|cancer|कैंसर/],
];
const DEPT_TEXT: Record<string, [string, string]> = {
  cardiology: ['Cardiology looks after the heart and blood vessels.', 'हृदय रोग विभाग दिल और रक्त वाहिकाओं से जुड़ी देखभाल करता है।'],
  orthopaedics: ['Orthopaedics treats bones, joints, muscles and injuries such as fractures.', 'हड्डी रोग विभाग हड्डियों, जोड़ों, मांसपेशियों और फ्रैक्चर जैसी चोटों का इलाज करता है।'],
  ophthalmology: ['Ophthalmology is the eye department.', 'नेत्र विभाग आँखों की देखभाल करता है।'],
  obgyn: ['Obstetrics & Gynaecology cares for women’s health, pregnancy and childbirth.', 'स्त्री एवं प्रसूति विभाग महिलाओं के स्वास्थ्य, गर्भावस्था और प्रसव की देखभाल करता है।'],
  paediatrics: ['Paediatrics cares for babies, children and teenagers.', 'बाल रोग विभाग शिशुओं, बच्चों और किशोरों की देखभाल करता है।'],
  medicine: ['General Medicine sees adults for a wide range of non-surgical illnesses.', 'सामान्य चिकित्सा विभाग वयस्कों की कई तरह की बिना ऑपरेशन वाली बीमारियाँ देखता है।'],
  ent: ['ENT looks after the ear, nose and throat.', 'ENT विभाग कान, नाक और गले की देखभाल करता है।'],
  nephrology: ['Nephrology looks after the kidneys.', 'गुर्दा रोग विभाग गुर्दों (किडनी) की देखभाल करता है।'],
  neurology: ['Neurology looks after the brain, spine and nerves.', 'तंत्रिका रोग विभाग दिमाग, रीढ़ और नसों की देखभाल करता है।'],
  oncology: ['Oncology diagnoses and treats cancer.', 'कैंसर रोग विभाग कैंसर की जाँच और इलाज करता है।'],
};
const EQUIP_RE: [EquipKind, RegExp][] = [
  ['mri', /\bmri\b|एमआरआई/], ['ct', /\bct\b|cat scan|सीटी/], ['xray', /x-?ray|एक्स-?रे/], ['usg', /ultrasound|sonograph|अल्ट्रासाउंड|सोनोग्राफी/],
  ['ecg', /\becg\b|\bekg\b|electrocardio|ईसीजी/], ['monitor', /patient monitor|monitor|मॉनिटर/], ['bed', /hospital bed|bed|बिस्तर|बेड/],
];

const has = (q: string, re: RegExp) => re.test(q);

function ctx() {
  const s = getSession()!;
  const refs = referralsForSession();
  const pid = s.role === 'patient' ? s.actingAs : s.role === 'caregiver' ? getDB().caregivers.find((c) => c.caregiverId === s.actingAs && c.status === 'active')?.patientId : undefined;
  const scope = (sc: CaregiverScope) => s.role !== 'caregiver' || (!!pid && caregiverScopes(s.actingAs, pid).includes(sc));
  // a caregiver without the referral scope may still see appointment/transport if granted
  const visible: Referral[] = s.role === 'caregiver' && pid ? getDB().referrals.filter((r) => r.patientId === pid && r.status !== 'draft') : refs;
  return { s, refs, pid, scope, visible };
}

function nextVisit(visible: Referral[]) {
  const list = visible.map((r) => ({ r, ap: appointment(r.appointmentId) })).filter((x) => x.ap && ['confirmed', 'requested', 'reschedule_requested'].includes(x.ap.status));
  list.sort((a, b) => (a.ap!.date + a.ap!.time).localeCompare(b.ap!.date + b.ap!.time));
  return list[0];
}

export function answer(raw: string, onExplorer: boolean): BotReply {
  const q = raw.toLowerCase().replace(/[?!.,।]+/g, ' ').replace(/\s+/g, ' ').trim();
  const L = replyLang(raw); const hi = L === 'hi';
  const T = (en: string, h: string) => (hi ? h : en);
  const st = (k: string) => { const v = t(k); return v; };
  if (!q) return { text: T('Please type a question.', 'कृपया अपना सवाल लिखें।') };

  // 1. Emergencies first.
  if (has(q, /emergenc|ambulance|chest pain|can'?t breathe|cannot breathe|not breathing|unconscious|faint|severe bleed|bleeding a lot|heart attack|stroke|seizure|\bfits\b|poison|overdose|suicid|kill myself|self.?harm|accident|आपात|इमरजेंसी|एम्बुलेंस|सीने में दर्द|छाती में दर्द|साँस नहीं|सांस नहीं|बेहोश|खून बह|दौरा|ज़हर|जहर|आत्महत्या|दुर्घटना/)) {
    return { tone: 'urgent', text: T(
      'This sounds like it could be an emergency. Call 112 now (India’s single emergency number for police, fire and ambulance), or go to the nearest hospital emergency department. If someone may harm themselves, stay with them and call 112. CareBot cannot give emergency or medical help.',
      'यह आपात स्थिति लग रही है। अभी 112 पर कॉल करें (पुलिस, फ़ायर और एम्बुलेंस के लिए भारत का एक आपात नंबर), या नज़दीकी अस्पताल के आपातकालीन विभाग में जाएँ। अगर कोई ख़ुद को नुकसान पहुँचा सकता है, तो उसके साथ रहें और 112 पर कॉल करें। केयरबॉट आपात या चिकित्सा मदद नहीं दे सकता।'),
      actions: [{ label: T('Call 112', '112 पर कॉल करें'), href: 'tel:112' }, { label: T('Source: MHA, Govt. of India', 'स्रोत: गृह मंत्रालय, भारत सरकार'), href: EMERGENCY_SOURCE }] };
  }
  // 2. Medical advice, diagnosis, medicines and results are out of scope.
  const scanResult = has(q, /(my|मेरी|मेरा|मेरे) .*(report|result|रिपोर्ट|नतीजा|नतीजे)|is (it|this|my) .*(normal|serious|dangerous)|interpret|read my|what does my/);
  if (scanResult || has(q, /diagnos|do i have|symptom|treat(ment)? for|cure|which medicine|what medicine|should i take|dose|dosage|tablet|prescribe|side effect|pain in|fever|बुखार|दर्द है|कौन सी दवा|कौनसी दवा|दवा लूँ|दवा लूं|खुराक|बीमारी है|इलाज बताओ|लक्षण/)) {
    return { tone: 'caution', text: T(
      'I can’t diagnose, suggest medicines or read reports and scans. Please ask your doctor or your health worker, who knows your history. If you feel very unwell or it’s getting worse, call 112 or go to the nearest emergency department.',
      'मैं बीमारी नहीं बता सकता, दवा नहीं सुझा सकता और रिपोर्ट या स्कैन नहीं पढ़ सकता। कृपया अपने डॉक्टर या स्वास्थ्य कार्यकर्ता से पूछें, जिन्हें आपकी पूरी जानकारी है। अगर तबीयत बहुत ख़राब है या बिगड़ रही है, तो 112 पर कॉल करें या नज़दीकी आपातकालीन विभाग जाएँ।'),
      actions: [{ label: t('btn.callWorker'), href: '#/app/help' }] };
  }
  const sess = getSession();
  const c = sess ? ctx() : null;
  const guest: BotReply = { text: T('Open the demo and pick a role to see your own appointments, referrals and rides. CareBot only shows what that role is allowed to see.', 'अपनी अपॉइंटमेंट, रेफ़रल और गाड़ी देखने के लिए डेमो खोलकर भूमिका चुनें। केयरबॉट वही दिखाता है जो उस भूमिका को देखने की अनुमति है।'), actions: [{ label: T('Try the demo', 'डेमो देखें'), href: '#/demo' }] };
  const navWords = /take me|go to|navigate|directions?|route|way to|where is|where'?s|where are|where can i|find the|show me|how do i get to|ले चलो|ले चलें|कहाँ है|कहां है|कहाँ मिलेगा|कहाँ मिलेगी|रास्ता|दिखाओ|कैसे पहुँच/;
  const explainWords = /explain|what is|what'?s an?|what does|how does|tell me about|meaning|क्या है|क्या होता|समझाओ|समझाएँ|बताओ|कैसे काम/;

  // 3. Getting to the hospital (personalised appointment + transport + pass).
  if (has(q, /(how|कैसे).*(get|reach|go|travel|जाना|पहुँच|पहुंच|जाऊँ|जाऊं).*(hospital|अस्पताल)|(hospital|अस्पताल).*(कैसे जाना|कैसे पहुँच|कैसे जाऊँ|कैसे जाऊं|कैसे पहुंच)|journey plan/)) {
    if (!c) return guest;
    const nv = nextVisit(c.visible);
    if (!nv || !c.scope('appointments')) return { text: T('I can’t see an upcoming appointment for you. Your health worker books it through a referral; once the hospital confirms, I can tell you the date, time and ride.', 'मुझे आपकी कोई आने वाली अपॉइंटमेंट नहीं दिख रही। स्वास्थ्य कार्यकर्ता रेफ़रल से इसे बुक करते हैं; अस्पताल के पक्का करने के बाद मैं तारीख़, समय और गाड़ी बता सकूँगा।'), actions: [{ label: T('Find a hospital', 'अस्पताल खोजें'), href: '#/app/finder' }] };
    const ap = nv.ap!; const h = hospital(ap.hospitalId); const d = dept(ap.department);
    const staff = !['patient', 'caregiver'].includes(c.s.role); const pn = patient(ap.patientId).name;
    const tr = transport(nv.r.transportId);
    let txt = (staff ? T(`Next visit among the patients you can see — ${pn}: `, `आपके दिखने वाले मरीज़ों में अगली मुलाक़ात — ${pn}: `) : '') + T(`${staff ? 'The' : 'Your'} ${ap.status === 'confirmed' ? 'confirmed' : 'requested'} visit is at ${h.name} (${d.name}) on ${fmtDate(ap.date, 'en')} at ${fmtTime(ap.time, 'en')}.`, `${staff ? '' : 'आपकी '}${ap.status === 'confirmed' ? 'पक्की' : 'अनुरोधित'} मुलाक़ात ${h.name} (${d.hi}) में ${fmtDate(ap.date, 'hi')} को ${fmtTime(ap.time, 'hi')} बजे है।`);
    if (tr && c.scope('transport') && !['cancelled', 'declined'].includes(tr.status)) txt += ' ' + T(`Transport: ${st('tr.' + tr.status)}, pickup from ${tr.pickup} at ${fmtTime(tr.departure, 'en')} (about ${tr.durationMin} min, ${tr.distanceKm} km).`, `वाहन: ${st('tr.' + tr.status)}, ${tr.pickup} से ${fmtTime(tr.departure, 'hi')} बजे पिकअप (लगभग ${tr.durationMin} मिनट, ${tr.distanceKm} किमी)।`);
    else txt += ' ' + T('No ride is booked yet. You can request transport from the Transport page.', 'अभी कोई गाड़ी बुक नहीं है। वाहन पेज से गाड़ी का अनुरोध कर सकते हैं।');
    txt += ' ' + T('Carry your Journey Pass and go to reception first. You can also walk through an illustrative 3D model of the hospital before you go.', 'अपना यात्रा पास साथ रखें और पहले रिसेप्शन जाएँ। जाने से पहले अस्पताल का सांकेतिक 3D मॉडल भी देख सकते हैं।');
    return { sensitive: true, text: txt, actions: [{ label: t('btn.viewPass'), href: `#/app/pass/${nv.r.id}` }, { label: T('Transport', 'वाहन'), href: '#/app/transport' }, ...(can('referral.view.own') || c.s.role === 'worker' ? [{ label: T('Preview in 3D', '3D में देखें'), href: `#/app/explorer/${ap.hospitalId}/${ap.department}` }] : [])] };
  }

  // 4. Navigation inside the (illustrative) hospital.
  const place = PLACES.find((p) => p.re.test(q));
  const deptHit = DEPT_RE.find(([, re]) => re.test(q));
  if (has(q, navWords) && (place || deptHit)) {
    if (!c) return guest;
    const nv = nextVisit(c.visible);
    const deptId = place?.id === '@dept' ? nv?.ap?.department : deptHit && !place ? deptHit[0] : nv?.ap?.department;
    const dl = deptLabel(deptId);
    const Lay = buildLayout(dl.name, dl.hi, dl.id);
    const destId = place && place.id !== '@dept' ? place.id : Lay.target;
    const z = Lay.zones.find((zz) => zz.id === destId) ?? Lay.zones.find((zz) => zz.id === Lay.nodes.find((n) => n.id === Lay.destinations.find((d) => d.id === destId)?.node)?.zone);
    if (!z) return { text: T('I could not find that place in the model.', 'मॉडल में यह जगह नहीं मिली।') };
    const floor = z.floor ? T('first floor (take the lift in the middle of the main corridor)', 'पहली मंज़िल (मुख्य गलियारे के बीच में लिफ़्ट लें)') : T('ground floor', 'भूतल');
    const side = (z.x1 + z.x2) / 2 < -4 ? T('west (left) side', 'पश्चिम (बाईं) ओर') : (z.x1 + z.x2) / 2 > 4 ? T('east (right) side', 'पूर्व (दाईं) ओर') : T('centre', 'बीच में');
    const can3d = ['patient', 'caregiver', 'worker', 'hospital', 'admin'].includes(c.s.role);
    const hid = nv?.ap?.hospitalId;
    return {
      text: T(`In the illustrative 3D hospital model, ${z.name} is on the ${floor}, ${side}. ${z.info} Real hospitals differ, so follow the signs and ask staff on the day.`, `सांकेतिक 3D अस्पताल मॉडल में ${z.hi} ${floor} पर, ${side} है। असली अस्पताल अलग हो सकते हैं, इसलिए उस दिन बोर्ड देखें और स्टाफ़ से पूछें।`) + (can3d ? ' ' + T(onExplorer ? 'I can highlight it in the explorer; you then confirm before navigation starts.' : 'Open it in the 3D explorer: I will highlight it and you confirm before navigation starts.', onExplorer ? 'मैं इसे एक्सप्लोरर में दिखा सकता हूँ; रास्ता आपकी पुष्टि के बाद ही शुरू होगा।' : '3D एक्सप्लोरर में खोलें: मैं इसे चिह्नित करूँगा और रास्ता आपकी पुष्टि के बाद ही शुरू होगा।') : ''),
      actions: can3d ? [{ label: T(onExplorer ? 'Highlight in 3D' : 'Show in 3D explorer', onExplorer ? '3D में दिखाएँ' : '3D एक्सप्लोरर में दिखाएँ'), explore: `${destId}|${hid ?? ''}|${deptId ?? ''}` }] : [],
    };
  }

  // 5. Equipment explanations (educational only).
  const eq = EQUIP_RE.find(([, re]) => re.test(q));
  if (eq && (has(q, explainWords) || q.split(' ').length <= 3)) {
    const E = EQUIP_TEXT[eq[0]]; const P = (p: [string, string]) => (hi ? p[1] : p[0]);
    const room = ({ xray: 'xray', ct: 'ct', mri: 'mri', usg: 'usg' } as Record<string, string>)[eq[0]];
    return { text: `${P(E.name)}: ${P(E.what)} ${P(E.expect)} ${P(E.safety)} ${P(EQUIP_DISCLAIMER)}`,
      actions: room ? [{ label: T('See it in the 3D hospital', '3D अस्पताल में देखें'), explore: `${room}||` }, { label: T('Take me there', 'मुझे वहाँ ले चलें'), ask: T(`Take me to the ${P(E.name)}`, `${P(E.name)} कहाँ है`) }] : [] };
  }
  // Department explanations.
  if (deptHit && has(q, explainWords)) {
    const d = dept(deptHit[0]);
    return { text: `${hi ? d.hi : d.name}: ${hi ? DEPT_TEXT[d.id][1] : DEPT_TEXT[d.id][0]} ${T('Your doctor or health worker decides which department you need.', 'आपको किस विभाग की ज़रूरत है, यह डॉक्टर या स्वास्थ्य कार्यकर्ता तय करते हैं।')}`, actions: [{ label: T('Find hospitals with this department', 'यह विभाग वाले अस्पताल खोजें'), href: '#/app/finder' }] };
  }

  // 6. Referral status.
  if (has(q, /referral|status|track|रेफ़रल|रेफरल|पर्ची|स्थिति|स्टेटस/) || /acr-\w+/i.test(q)) {
    if (!c) return guest;
    if (!['patient', 'caregiver', 'worker', 'hospital', 'admin'].includes(c.s.role)) return { text: T('Transport providers can’t see referrals. Your dashboard shows the trips assigned to you.', 'वाहन सेवा रेफ़रल नहीं देख सकती। आपके डैशबोर्ड पर आपको दी गई यात्राएँ दिखती हैं।') };
    if (c.s.role === 'caregiver' && !c.scope('referrals')) return { text: T('The patient has not given you permission to see referrals. You can still help with the things they shared with you.', 'मरीज़ ने आपको रेफ़रल देखने की अनुमति नहीं दी है। जो जानकारी उन्होंने साझा की है, उसमें आप मदद कर सकते हैं।') };
    const id = raw.match(/ACR-[A-Z0-9-]+/i)?.[0]?.toUpperCase();
    const list = id ? c.refs.filter((r) => r.id.toUpperCase() === id) : c.refs;
    if (id && !list.length) return { text: T(`I can’t find referral ${id} among the referrals you are allowed to see.`, `आपको दिखने वाले रेफ़रल में ${id} नहीं मिला।`) };
    if (!list.length) return { text: T('There are no referrals for you yet.', 'अभी आपके लिए कोई रेफ़रल नहीं है।') };
    const top = list.slice(0, c.s.role === 'patient' || c.s.role === 'caregiver' || id ? 3 : 4);
    const lines = top.map((r) => { const h = hospital(r.hospitalId); const d = dept(r.department); const who = ['worker', 'hospital', 'admin'].includes(c.s.role) ? `${patient(r.patientId).name}, ` : ''; return `• ${r.id} — ${who}${hi ? d.hi : d.name}, ${h.name}: ${st('st.' + r.status)}${r.infoRequest && !r.infoRequest.answered ? T(' (hospital asked for more information)', ' (अस्पताल ने और जानकारी माँगी है)') : ''}`; });
    const more = list.length > top.length ? T(`\n…and ${list.length - top.length} more on the Referrals page.`, `\n…और ${list.length - top.length} रेफ़रल पेज पर।`) : '';
    return { sensitive: true, text: T('Here is the latest status:\n', 'ताज़ा स्थिति:\n') + lines.join('\n') + more, actions: [{ label: T('Open referral', 'रेफ़रल खोलें'), href: `#/app/referral/${top[0].id}` }, ...(c.s.role !== 'caregiver' ? [{ label: T('All referrals', 'सभी रेफ़रल'), href: '#/app/referrals' }] : [])] };
  }

  // 7. Transport.
  if (has(q, /transport|ride|vehicle|cab|taxi|bus|pickup|pick-up|wheelchair van|गाड़ी|गाडी|वाहन|सवारी|पिकअप|टैक्सी|बस/)) {
    const steps = T('To book transport: 1) open Transport (or the referral), 2) choose your confirmed appointment, 3) enter the pickup place, companions and whether you need a wheelchair vehicle, 4) pick a vehicle type and send the request. A provider then accepts it and you get a notification.', 'गाड़ी बुक करने के लिए: 1) वाहन पेज (या रेफ़रल) खोलें, 2) अपनी पक्की अपॉइंटमेंट चुनें, 3) पिकअप की जगह, साथ जाने वाले लोग और व्हीलचेयर गाड़ी की ज़रूरत लिखें, 4) गाड़ी का प्रकार चुनकर अनुरोध भेजें। वाहन सेवा स्वीकार करेगी और आपको सूचना मिलेगी।');
    if (!c) return guest;
    if (!can('transport.request')) return { text: T('This role can’t request rides. Patients, caregivers with permission and health workers can. ', 'यह भूमिका गाड़ी का अनुरोध नहीं कर सकती। मरीज़, अनुमति वाले देखभालकर्ता और स्वास्थ्य कार्यकर्ता कर सकते हैं। ') + (c.s.role === 'transport' ? T('Your assigned trips are on your dashboard.', 'आपकी यात्राएँ डैशबोर्ड पर हैं।') : ''), actions: [{ label: T('Dashboard', 'डैशबोर्ड'), href: '#/app/home' }] };
    const trs = c.visible.map((r) => transport(r.transportId)).filter((x) => x && !['cancelled', 'completed', 'declined'].includes(x.status));
    const staff = !['patient', 'caregiver'].includes(c.s.role); const tr0 = trs[0]; const ap0 = tr0 ? appointment(tr0.appointmentId) : undefined;
    const mine = c.scope('transport') && tr0 ? T(`${staff ? `Latest open ride (${patient(tr0.patientId).name})` : 'Your current ride'}: ${st('tr.' + tr0.status)}, to ${hospital(tr0.hospitalId).name}${ap0 ? ` on ${fmtDate(ap0.date, 'en')}` : ''}, pickup from ${tr0.pickup} at ${fmtTime(tr0.departure, 'en')}. `, `${staff ? `ताज़ा गाड़ी (${patient(tr0.patientId).name})` : 'आपकी मौजूदा गाड़ी'}: ${st('tr.' + tr0.status)}, ${hospital(tr0.hospitalId).name}${ap0 ? ` (${fmtDate(ap0.date, 'hi')})` : ''} के लिए, ${tr0.pickup} से ${fmtTime(tr0.departure, 'hi')} बजे पिकअप। `) : '';
    return { sensitive: !!mine, text: mine + steps, actions: [{ label: t('btn.requestTransport'), href: '#/app/transport' }] };
  }

  // 8. Appointments.
  if (has(q, /appointment|book|slot|visit|reschedul|cancel|अपॉइंटमेंट|मुलाक़ात|मुलाकात|समय बदल|बुक/)) {
    if (!c) return guest;
    const nv = c.scope('appointments') ? nextVisit(c.visible) : undefined;
    const who = nv && !['patient', 'caregiver'].includes(c.s.role) ? `${patient(nv.ap!.patientId).name} — ` : '';
    const mine = nv ? who + T(`${who ? 'Next appointment' : 'Your next appointment'}: ${hospital(nv.ap!.hospitalId).name}, ${dept(nv.ap!.department).name}, ${fmtDate(nv.ap!.date, 'en')} at ${fmtTime(nv.ap!.time, 'en')} (${st('ap.' + nv.ap!.status)}). `, `${who ? 'अगली अपॉइंटमेंट' : 'आपकी अगली अपॉइंटमेंट'}: ${hospital(nv.ap!.hospitalId).name}, ${dept(nv.ap!.department).hi}, ${fmtDate(nv.ap!.date, 'hi')} को ${fmtTime(nv.ap!.time, 'hi')} (${st('ap.' + nv.ap!.status)})। `) : '';
    const how = c.s.role === 'hospital' ? T('Requested appointments wait in your queue: open the referral, then confirm the slot or propose another.', 'अनुरोधित अपॉइंटमेंट आपकी कतार में हैं: रेफ़रल खोलें, फिर समय पक्का करें या दूसरा सुझाएँ।')
      : T('Appointments are booked from an accepted referral: open the referral, choose an open slot and send the request. The hospital confirms it, and you can then ask to reschedule or cancel from the Appointments page.', 'अपॉइंटमेंट स्वीकृत रेफ़रल से बुक होती है: रेफ़रल खोलें, खाली समय चुनें और अनुरोध भेजें। अस्पताल पक्का करता है, फिर अपॉइंटमेंट पेज से समय बदलने या रद्द करने का अनुरोध कर सकते हैं।');
    return { sensitive: !!mine, text: mine + how, actions: [{ label: T('Appointments', 'अपॉइंटमेंट'), href: c.s.role === 'patient' || c.s.role === 'caregiver' || c.s.role === 'worker' || c.s.role === 'hospital' ? '#/app/appointments' : '#/app/home' }] };
  }

  // 9. Journey Pass.
  if (has(q, /journey pass|pass|qr|download|print|यात्रा पास|पास|क्यूआर|डाउनलोड/)) {
    if (!c) return guest;
    if (!['patient', 'caregiver', 'worker'].includes(c.s.role)) return { text: T('The Journey Pass is for patients, caregivers and health workers. Ask the patient to show it at reception.', 'यात्रा पास मरीज़, देखभालकर्ता और स्वास्थ्य कार्यकर्ता के लिए है। मरीज़ से रिसेप्शन पर दिखाने को कहें।') };
    const nv = nextVisit(c.visible);
    return { text: T('Your Journey Pass has your appointment, ride and a QR reference to show at reception. Open Journey Pass, then choose Download (saves a file) or Print. It also works offline once saved. Downloads may be blocked inside some preview windows; open the site directly if so.', 'यात्रा पास में आपकी अपॉइंटमेंट, गाड़ी और रिसेप्शन पर दिखाने के लिए QR होता है। यात्रा पास खोलें, फिर डाउनलोड (फ़ाइल सहेजें) या प्रिंट चुनें। सहेजने के बाद यह ऑफ़लाइन भी चलता है। कुछ प्रीव्यू विंडो में डाउनलोड रुक सकता है; तब साइट सीधे खोलें।'), actions: ['patient', 'caregiver', 'worker'].includes(c.s.role) ? [{ label: t('btn.viewPass'), href: nv ? `#/app/pass/${nv.r.id}` : '#/app/pass' }] : [] };
  }
  // 10. Finder.
  if (has(q, /find (a )?hospital|nearby|near me|which hospital|hospital finder|अस्पताल खोज|पास का अस्पताल|नज़दीकी अस्पताल/)) return { text: T('Use Hospital finder to compare hospitals by distance, departments and accessibility (all demo data). From a hospital card you can open its 3D preview.', 'अस्पताल खोज में दूरी, विभाग और सुगमता के आधार पर अस्पताल देखें (सभी डेमो डेटा)। अस्पताल कार्ड से उसका 3D प्रीव्यू खोल सकते हैं।'), actions: [{ label: T('Hospital finder', 'अस्पताल खोज'), href: c ? '#/app/finder' : '#/demo' }] };
  // 11. Place mentioned without a navigation verb: describe it and offer the route.
  if (place && place.id !== '@dept') return answer(T(`where is ${place.id}`, `${place.id} कहाँ है`).replace('wc0', 'toilet').replace('usg', 'ultrasound').replace('lift0', 'lift'), onExplorer);
  if (deptHit) { const d = dept(deptHit[0]); return { text: `${hi ? d.hi : d.name}: ${hi ? DEPT_TEXT[d.id][1] : DEPT_TEXT[d.id][0]}`, actions: [{ label: T('Where is it?', 'यह कहाँ है?'), ask: T(`Where is ${d.name}`, `${d.hi} कहाँ है`) }] }; }
  // 12. Using the virtual hospital & the app.
  if (has(q, /3d|explorer|virtual|walk|control|move|एक्सप्लोरर|वर्चुअल|घूम/)) return { text: T('In the 3D Hospital Explorer: use W A S D or the arrow keys (or the on-screen stick) to walk, the mouse to look, E to talk to staff or learn about equipment, 1–6 to change the view, N for CarePath arrows and T for a guided tour. Turn on “Step-free route” for lifts and ramps. If 3D is slow, pick a lower graphics level or switch on Low bandwidth for a 2D plan.', '3D अस्पताल एक्सप्लोरर में: चलने के लिए W A S D या तीर बटन (या स्क्रीन वाला स्टिक), देखने के लिए माउस, स्टाफ़ से बात या उपकरण जानने के लिए E, दृश्य बदलने के लिए 1–6, केयरपाथ तीरों के लिए N और गाइडेड टूर के लिए T दबाएँ। लिफ़्ट और रैंप के लिए “बिना सीढ़ी का रास्ता” चालू करें। 3D धीमा हो तो कम ग्राफ़िक्स चुनें या 2D नक्शे के लिए लो-बैंडविड्थ चालू करें।'), actions: !c || ['transport'].includes(c.s.role) ? [] : [{ label: T('Open 3D explorer', '3D एक्सप्लोरर खोलें'), href: '#/app/explorer' }] };
  if (has(q, /hindi|english|language|font|text size|contrast|read aloud|voice|accessib|भाषा|हिंदी|हिन्दी|अंग्रेज़ी|आवाज़|सुगमता/)) return { text: T('Change language, text size, high contrast, simple words, reduced motion and low-bandwidth mode in Accessibility settings. Every page has Read aloud, and voice navigation works in browsers that support it.', 'भाषा, अक्षर का आकार, हाई कॉन्ट्रास्ट, आसान शब्द, कम एनीमेशन और लो-बैंडविड्थ मोड सुगमता सेटिंग में बदलें। हर पेज पर “पढ़कर सुनाएँ” है, और समर्थित ब्राउज़र में आवाज़ से नेविगेशन चलता है।'), actions: [{ label: T('Accessibility settings', 'सुगमता सेटिंग'), href: '#/app/settings' }] };
  if (has(q, /caregiver|family|permission|देखभाल|परिवार|अनुमति/)) return { text: T('Patients can add a caregiver and choose exactly what they may see or do (appointments, transport, reminders, referrals, preparation). Permissions can be changed or revoked any time.', 'मरीज़ देखभालकर्ता जोड़कर तय कर सकते हैं कि वे क्या देख या कर सकें (अपॉइंटमेंट, वाहन, रिमाइंडर, रेफ़रल, तैयारी)। अनुमति कभी भी बदली या वापस ली जा सकती है।'), actions: c?.s.role === 'patient' ? [{ label: T('Caregivers', 'देखभालकर्ता'), href: '#/app/caregivers' }] : [] };
  if (has(q, /^(hi|hello|hey|namaste|नमस्ते|हैलो|हाय)\b|help|what can you do|who are you|use accesscare|how does accesscare|मदद|तुम क्या|आप क्या/)) return { text: intro(hi) };
  if (has(q, /thank|धन्यवाद|शुक्रिया/)) return { text: T('You’re welcome. Take care!', 'आपका स्वागत है। अपना ख़याल रखें!') };
  return { text: T('Sorry, I don’t know that yet. I can help with appointments, referral status, transport, the Journey Pass, finding places in the 3D hospital, and explaining departments and equipment.', 'माफ़ कीजिए, यह मुझे अभी नहीं पता। मैं अपॉइंटमेंट, रेफ़रल की स्थिति, वाहन, यात्रा पास, 3D अस्पताल में जगह ढूँढने, और विभागों व उपकरणों को समझाने में मदद कर सकता हूँ।'), actions: suggestions(hi).slice(0, 3).map((s) => ({ label: s, ask: s })) };
}

export function intro(hi: boolean) {
  return hi ? 'नमस्ते! मैं केयरबॉट हूँ, एक्सेसकेयर का डेमो सहायक। मैं अपॉइंटमेंट, रेफ़रल की स्थिति, वाहन, यात्रा पास, 3D अस्पताल में रास्ता, और विभागों व उपकरणों के बारे में बता सकता हूँ। मैं बीमारी नहीं बताता और दवा नहीं सुझाता।'
    : 'Hello! I’m CareBot, AccessCare’s demo assistant. I can help with appointments, referral status, transport, your Journey Pass, finding your way in the 3D hospital, and explaining departments and equipment. I don’t diagnose or suggest medicines.';
}
export function suggestions(hi: boolean): string[] {
  const role = getSession()?.role;
  const base = hi ? ['मेरे रेफ़रल की स्थिति क्या है?', 'गाड़ी कैसे बुक करूँ?', 'दवा काउंटर कहाँ है?', 'एमआरआई स्कैनर क्या करता है?', 'मुझे अस्पताल कैसे जाना है?', 'रेडियोलॉजी विभाग ले चलो']
    : ['What is the status of my referral?', 'How can I book transportation?', 'Where is the pharmacy?', 'Explain what an MRI scanner does.', 'How do I get to the hospital?', 'Take me to the radiology department.'];
  if (role === 'transport') return hi ? ['3D एक्सप्लोरर कैसे चलाएँ?', 'एमआरआई स्कैनर क्या करता है?', 'भाषा कैसे बदलें?'] : ['How do I use the 3D explorer?', 'Explain what an MRI scanner does.', 'How do I change the language?'];
  return base;
}
