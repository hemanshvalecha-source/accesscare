import { t, tx } from '../i18n';
import { icon, logoUrl, logoDarkUrl, on, toast } from '../ui/core';
import { esc } from '../util';
import { saveContact, getSettings } from '../store';

const ROAD = 'M70 300 C 180 300, 210 230, 320 230 S 470 170, 560 160 S 700 110, 790 110';

export function heroArt(): string {
  return `
  <svg class="hero-art" viewBox="0 0 880 380" role="img" aria-labelledby="hero-art-t">
    <title id="hero-art-t">${esc(tx('Illustration: a road winds from a rural village past a health sub-centre to a large hospital in town, with a vehicle travelling along it.', 'चित्र: गाँव से स्वास्थ्य उपकेंद्र होते हुए शहर के बड़े अस्पताल तक जाती सड़क, जिस पर वाहन चल रहा है।'))}</title>
    <defs>
      <linearGradient id="sky" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="var(--art-sky1)"/><stop offset="1" stop-color="var(--art-sky2)"/></linearGradient>
      <linearGradient id="hill" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="var(--art-hill1)"/><stop offset="1" stop-color="var(--art-hill2)"/></linearGradient>
    </defs>
    <rect width="880" height="380" rx="28" fill="url(#sky)"/>
    <circle cx="150" cy="80" r="34" fill="#FFD27A" opacity=".85" class="sun"/>
    <path d="M0 250 C 140 200, 260 220, 380 240 S 640 170, 880 150 V380 H0Z" fill="url(#hill)" opacity=".55"/>
    <path d="M0 300 C 160 270, 300 300, 440 290 S 700 230, 880 220 V380 H0Z" fill="url(#hill)"/>
    <!-- fields -->
    <g opacity=".5" stroke="var(--art-field)" stroke-width="2">${Array.from({ length: 7 }, (_, i) => `<path d="M${20 + i * 22} 340 l40 -40"/>`).join('')}</g>
    <!-- village -->
    <g class="float-a">
      <g transform="translate(40 232)"><path d="M0 40 L28 14 L56 40Z" fill="#B65F3A"/><rect x="6" y="40" width="44" height="30" fill="#F3D9B1"/><rect x="22" y="50" width="12" height="20" fill="#7A4A2A"/></g>
      <g transform="translate(108 250)"><path d="M0 30 L22 10 L44 30Z" fill="#C9743F"/><rect x="5" y="30" width="34" height="24" fill="#F7E4C3"/><rect x="16" y="38" width="10" height="16" fill="#7A4A2A"/></g>
      <g transform="translate(20 210)"><rect x="10" y="40" width="5" height="40" fill="#6B4A2B"/><circle cx="12" cy="34" r="20" fill="#2E8B57"/><circle cx="26" cy="44" r="14" fill="#3BA56B"/></g>
      <g transform="translate(160 232)"><rect x="8" y="34" width="4" height="34" fill="#6B4A2B"/><circle cx="10" cy="30" r="15" fill="#3BA56B"/></g>
      <text x="96" y="345" class="art-label">${esc(tx('Village', 'गाँव'))}</text>
    </g>
    <!-- road -->
    <path d="${ROAD}" fill="none" stroke="var(--art-road)" stroke-width="22" stroke-linecap="round"/>
    <path d="${ROAD}" fill="none" stroke="#fff" stroke-width="2.5" stroke-dasharray="12 14" class="road-dash" opacity=".9"/>
    <!-- sub-centre -->
    <g class="float-b"><g transform="translate(300 160)">
      <rect x="0" y="22" width="70" height="46" rx="4" fill="#fff" stroke="#083B50" stroke-width="2"/>
      <path d="M-6 24 L35 0 L76 24Z" fill="#00B8A9"/>
      <rect x="28" y="40" width="14" height="28" fill="#083B50"/>
      <path d="M35 28v10M30 33h10" stroke="#00B8A9" stroke-width="3"/>
      <text x="35" y="90" text-anchor="middle" class="art-label">${esc(tx('Health worker', 'स्वास्थ्य कार्यकर्ता'))}</text>
    </g></g>
    <!-- hospital -->
    <g class="float-c"><g transform="translate(730 18)">
      <rect x="0" y="30" width="120" height="110" rx="6" fill="#fff" stroke="#083B50" stroke-width="2"/>
      <rect x="40" y="0" width="40" height="34" rx="4" fill="#00B8A9"/>
      <path d="M60 7v20M50 17h20" stroke="#fff" stroke-width="5"/>
      ${[0, 1, 2].map((r) => [0, 1, 2, 3].map((c) => `<rect x="${12 + c * 26}" y="${44 + r * 26}" width="16" height="14" rx="2" fill="#BDEDE8"/>`).join('')).join('')}
      <rect x="48" y="112" width="24" height="28" fill="#083B50"/>
      <text x="60" y="160" text-anchor="middle" class="art-label">${esc(tx('District hospital', 'ज़िला अस्पताल'))}</text>
    </g></g>
    <!-- pins -->
    <g class="pin-drop"><circle cx="70" cy="300" r="9" fill="#00B8A9" stroke="#fff" stroke-width="3"/></g>
    <g class="pin-drop d2"><circle cx="335" cy="226" r="9" fill="#00B8A9" stroke="#fff" stroke-width="3"/></g>
    <g class="pin-drop d3"><circle cx="790" cy="110" r="9" fill="#083B50" stroke="#fff" stroke-width="3"/></g>
    <!-- vehicle travelling the road -->
    <g class="vehicle" style="offset-path: path('${ROAD}')">
      <g transform="translate(-22 -16)">
        <rect x="0" y="4" width="44" height="20" rx="6" fill="#083B50"/>
        <rect x="6" y="8" width="12" height="8" rx="2" fill="#BDEDE8"/><rect x="22" y="8" width="12" height="8" rx="2" fill="#BDEDE8"/>
        <circle cx="10" cy="26" r="5" fill="#1f2937"/><circle cx="34" cy="26" r="5" fill="#1f2937"/>
        <path d="M38 12h3" stroke="#FFD27A" stroke-width="3"/>
      </g>
    </g>
  </svg>`;
}

const JOURNEY = [
  { k: 'submitted', icon: 'file', en: ['Referral created', 'Meena, the village health worker, creates a Cardiology referral chosen by the PHC doctor. ID ACR-26-DEMO is assigned.'], hi: ['रेफ़रल बना', 'गाँव की स्वास्थ्य कार्यकर्ता मीना, PHC डॉक्टर द्वारा चुना हृदय रोग रेफ़रल बनाती हैं। आईडी ACR-26-DEMO मिलती है।'] },
  { k: 'accepted', icon: 'hospital', en: ['Hospital accepts', 'A participating district hospital reviews the referral and accepts it.'], hi: ['अस्पताल स्वीकार करता है', 'भाग लेने वाला ज़िला अस्पताल रेफ़रल देखकर स्वीकार करता है।'] },
  { k: 'appointment_confirmed', icon: 'calendar', en: ['Appointment confirmed', 'Thursday, 11:00 AM with the cardiology OPD. Sunita and her son both get the update.'], hi: ['अपॉइंटमेंट पक्की', 'गुरुवार, सुबह 11 बजे हृदय रोग ओपीडी। सुनीता और उनके बेटे दोनों को सूचना मिलती है।'] },
  { k: 'transport_coordinated', icon: 'bus', en: ['CareLink plans travel', '74 km, about 2 h 35 min by shared vehicle. With a 45-minute buffer, CareLink suggests leaving at 7:40 AM.'], hi: ['CareLink यात्रा तय करता है', '74 किमी, साझा वाहन से लगभग 2 घंटे 35 मिनट। 45 मिनट पहले पहुँचने के लिए सुबह 7:40 बजे निकलने का सुझाव।'] },
  { k: 'pass', icon: 'ticket', en: ['Journey Pass ready', 'A printable pass with where, when and how. Works without internet. The QR holds only an opaque reference.'], hi: ['यात्रा पास तैयार', 'कहाँ, कब और कैसे — छपने योग्य पास। बिना इंटरनेट काम करता है। QR में केवल गुप्त संदर्भ है।'] },
  { k: 'visit_completed', icon: 'check', en: ['Visit and follow-up', 'The hospital marks the visit complete and records follow-up instructions for Meena to track.'], hi: ['मुलाक़ात और फ़ॉलो-अप', 'अस्पताल मुलाक़ात पूरी दर्ज करता है और मीना के लिए फ़ॉलो-अप निर्देश लिखता है।'] },
];

export function landing(): string {
  const dark = getSettings().theme === 'dark';
  const features = [
    ['file', tx('Digital referrals', 'डिजिटल रेफ़रल'), tx('Unique referral IDs, attached sample documents and a nine-stage status timeline everyone can follow.', 'अनोखी रेफ़रल आईडी, संलग्न नमूना दस्तावेज़ और नौ चरणों की स्थिति जो सब देख सकें।')],
    ['search', tx('Smart hospital finder', 'स्मार्ट अस्पताल खोज'), tx('Ranks participating hospitals by the clinician-chosen department, distance, open slots and accessibility. No self-diagnosis.', 'डॉक्टर द्वारा चुने विभाग, दूरी, खाली समय और सुगमता के आधार पर अस्पताल। कोई स्व-निदान नहीं।')],
    ['calendar', tx('Appointment coordination', 'अपॉइंटमेंट समन्वय'), tx('Hospital-approved bookings, conflict checks, rescheduling and printable confirmations.', 'अस्पताल-स्वीकृत बुकिंग, टकराव जाँच, समय बदलना और छपने योग्य पुष्टि।')],
    ['bus', tx('Transport hub', 'यात्रा केंद्र'), tx('Shared, taxi, bus, wheelchair-accessible or hospital transport, requested and confirmed. Not a ride-hailing or emergency service.', 'साझा, टैक्सी, बस, व्हीलचेयर या अस्पताल वाहन — अनुरोध और पुष्टि। यह आपातकालीन सेवा नहीं है।')],
    ['link', tx('CareLink engine', 'CareLink इंजन'), tx('When an appointment moves, transport is flagged for reconfirmation automatically. Cancellations update everyone.', 'अपॉइंटमेंट बदलते ही वाहन दोबारा पुष्टि के लिए चिह्नित। रद्द होने पर सबको सूचना।')],
    ['ticket', tx('Offline Journey Pass', 'ऑफ़लाइन यात्रा पास'), tx('Where, when and how on one printable page, with an opaque QR reference and no medical details.', 'कहाँ, कब, कैसे — एक पन्ने पर, गुप्त QR संदर्भ के साथ, बिना चिकित्सा विवरण।')],
    ['globe', tx('Hindi and English', 'हिन्दी और अंग्रेज़ी'), tx('Full interface translation, read-aloud, simple mode, large text and voice navigation.', 'पूरा इंटरफ़ेस अनुवाद, पढ़कर सुनाना, सरल मोड, बड़े अक्षर और आवाज़ से चलाना।')],
    ['cube', tx('3D Hospital Explorer', '3D अस्पताल एक्सप्लोरर'), tx('Practise finding your way inside an illustrative virtual hospital before the visit.', 'मुलाक़ात से पहले काल्पनिक आभासी अस्पताल में रास्ता ढूँढने का अभ्यास करें।')],
    ['chart', tx('Coordination analytics', 'समन्वय विश्लेषण'), tx('KPIs calculated from live demo records: fulfilment, completion, bottlenecks and cancellations.', 'डेमो रिकॉर्ड से गणना: पूर्ति, पूर्णता, रुकावटें और रद्दीकरण।')],
  ];
  const who = [
    ['user', t('role.patient'), tx('Three answers on one screen: where to go, when to go and how to get there. Big buttons, read-aloud and Hindi.', 'एक स्क्रीन पर तीन जवाब: कहाँ, कब और कैसे। बड़े बटन, पढ़कर सुनाना और हिन्दी।')],
    ['users', t('role.caregiver'), tx('Family members help with appointments, travel and reminders, only after the patient grants permission.', 'परिवार के लोग अपॉइंटमेंट, यात्रा और रिमाइंडर में मदद करते हैं — मरीज़ की अनुमति के बाद ही।')],
    ['hospital', t('role.hospital'), tx('An incoming referral queue, slot management, confirmations and a list of rural patients arriving each day.', 'आने वाले रेफ़रल की कतार, समय प्रबंधन, पुष्टि और रोज़ आने वाले ग्रामीण मरीज़ों की सूची।')],
    ['activity', t('role.worker'), tx('Create referrals, track hospital responses, resolve transport problems and follow up, all in one list.', 'रेफ़रल बनाएँ, अस्पताल का जवाब देखें, वाहन समस्याएँ सुलझाएँ और फ़ॉलो-अप करें।')],
  ];
  const faqs = [
    [tx('Is AccessCare a real service I can use today?', 'क्या AccessCare अभी असली सेवा है?'), tx('Not yet. This is a hackathon demonstration. All hospitals, people, providers and numbers in it are fictional, and no real appointments or rides are booked.', 'अभी नहीं। यह हैकाथॉन डेमो है। इसके सभी अस्पताल, लोग, वाहन सेवाएँ और आँकड़े काल्पनिक हैं; कोई असली अपॉइंटमेंट या वाहन बुक नहीं होता।')],
    [tx('Does AccessCare decide which treatment I need?', 'क्या AccessCare तय करता है कि मुझे कौन सा इलाज चाहिए?'), tx('No. A clinician chooses the department. AccessCare only helps with logistics: which participating hospital has that department, when, and how to travel.', 'नहीं। विभाग डॉक्टर चुनते हैं। AccessCare केवल व्यवस्था में मदद करता है: किस अस्पताल में वह विभाग है, कब, और कैसे जाएँ।')],
    [tx('What if it is an emergency?', 'आपातकाल हो तो?'), tx('Do not use AccessCare. Call 112, India’s emergency response number, or your local ambulance service immediately.', 'AccessCare का उपयोग न करें। तुरंत 112 (भारत आपातकालीन नंबर) या स्थानीय एम्बुलेंस को कॉल करें।')],
    [tx('Who can see my information?', 'मेरी जानकारी कौन देख सकता है?'), tx('Only the people involved in your referral. Family caregivers see only what you allow. Transport providers see pickup and accessibility needs, not medical details.', 'केवल आपके रेफ़रल से जुड़े लोग। परिवार वही देखता है जिसकी आप अनुमति दें। वाहन सेवा केवल पिकअप और सुगमता ज़रूरतें देखती है, चिकित्सा विवरण नहीं।')],
    [tx('Does it work with poor internet?', 'क्या यह कमज़ोर इंटरनेट पर चलता है?'), tx('Yes. Low-bandwidth mode removes heavy visuals, and the Journey Pass can be printed or saved to use offline.', 'हाँ। कम इंटरनेट मोड भारी चित्र हटाता है, और यात्रा पास छापा या ऑफ़लाइन सहेजा जा सकता है।')],
  ];
  return `
  <a href="#main" class="skip">${t('skip')}</a>
  <header class="lnav" id="lnav">
    <a href="#/" class="brand" aria-label="AccessCare home"><img src="${dark ? logoDarkUrl : logoUrl}" alt="AccessCare" height="40"></a>
    <nav class="lnav-links" aria-label="Main">
      <a href="#how" data-act="scroll" data-to="how">${t('nav.how')}</a>
      <a href="#features" data-act="scroll" data-to="features">${t('nav.features')}</a>
      <a href="#who" data-act="scroll" data-to="who">${t('nav.who')}</a>
      <a href="#journey" data-act="scroll" data-to="journey">${t('nav.journey')}</a>
      <a href="#faq" data-act="scroll" data-to="faq">${t('nav.faq')}</a>
      <a href="#contact" data-act="scroll" data-to="contact">${t('nav.contact')}</a>
    </nav>
    <div class="row gap-s">
      <button class="icon-btn" data-act="toggle-lang" aria-label="Language / भाषा">${icon('globe')}<span class="sm-hide">${getSettings().lang === 'en' ? 'हिन्दी' : 'English'}</span></button>
      <button class="icon-btn" data-act="toggle-theme" aria-label="${t('set.theme')}">${icon(dark ? 'sun' : 'moon')}</button>
      <a class="btn btn-ghost sm-hide" href="#/signin">${t('nav.signin')}</a>
      <a class="btn btn-primary" href="#/signup">${t('nav.getStarted')}</a>
    </div>
  </header>

  <main id="main">
  <section class="hero">
    <div class="hero-copy">
      <span class="eyebrow reveal">${icon('sparkle', 16)} ${t('hero.eyebrow')}</span>
      <h1 class="reveal">${t('hero.title')}</h1>
      <p class="lead reveal">${t('hero.body')}</p>
      <div class="row gap wrap reveal">
        <a class="btn btn-primary btn-lg" href="#/signup">${t('hero.start')} ${icon('arrow', 18)}</a>
        <a class="btn btn-ghost btn-lg" href="#/demo">${t('hero.demo')}</a>
      </div>
      <button class="experience reveal" data-act="start-guide">
        <span class="exp-ic">${icon('play', 18)}</span>
        <span><strong>${t('hero.experience')}</strong><small>${tx('11-step guided demo across all roles · about 5 minutes · no sign-up', 'सभी भूमिकाओं में 11 कदम का निर्देशित डेमो · लगभग 5 मिनट · पंजीकरण नहीं')}</small></span>
      </button>
      <p class="tiny muted reveal">${icon('info', 14)} ${t('demoData')}.</p>
    </div>
    <div class="hero-visual reveal">
      ${heroArt()}
      <ol class="hero-steps" aria-label="${esc(tx('Referral to hospital journey', 'रेफ़रल से अस्पताल तक की यात्रा'))}">
        <li style="--d:0">${icon('file', 16)} ${t('st.submitted')}</li>
        <li style="--d:1">${icon('check', 16)} ${t('st.accepted')}</li>
        <li style="--d:2">${icon('calendar', 16)} ${t('st.appointment_confirmed')}</li>
        <li style="--d:3">${icon('bus', 16)} ${t('st.transport_coordinated')}</li>
      </ol>
    </div>
  </section>

  <aside class="emergency-strip reveal" role="note">
    ${icon('alert', 20)}<p><strong>${t('emergencyTitle')}</strong> ${t('emergencyBody')}
    <a href="https://www.mha.gov.in/en/commoncontent/emergency-response-support-system-erss" target="_blank" rel="noopener">${tx('About 112 (Ministry of Home Affairs)', '112 के बारे में (गृह मंत्रालय)')}</a></p>
  </aside>

  <section id="how" class="section">
    <div class="section-head reveal"><h2>${t('how.title')}</h2><p class="muted">${t('how.sub')}</p></div>
    <ol class="steps">
      ${[1, 2, 3, 4, 5].map((i) => `<li class="step reveal" style="--i:${i}"><span class="step-n">${i}</span><h3>${t('how.' + i)}</h3><p>${t('how.' + i + 'b')}</p></li>`).join('')}
    </ol>
  </section>

  <section id="features" class="section alt">
    <div class="section-head reveal"><h2>${t('feat.title')}</h2><p class="muted">${tx('Every feature is part of one connected workflow, not a separate tool.', 'हर सुविधा एक जुड़ी हुई प्रक्रिया का हिस्सा है।')}</p></div>
    <div class="grid g3">
      ${features.map(([ic, h, p], i) => `<article class="feature reveal" style="--i:${i % 3}"><span class="f-ic">${icon(ic, 22)}</span><h3>${h}</h3><p>${p}</p></article>`).join('')}
    </div>
  </section>

  <section id="who" class="section">
    <div class="section-head reveal"><h2>${t('who.title')}</h2></div>
    <div class="grid g4">
      ${who.map(([ic, h, p], i) => `<article class="who reveal" style="--i:${i}"><span class="who-ic">${icon(ic, 26)}</span><h3>${h}</h3><p>${p}</p></article>`).join('')}
    </div>
    <p class="muted tiny center reveal">${tx('Transport providers also get a dashboard that shows only what they need to coordinate the journey.', 'वाहन सेवाओं को भी डैशबोर्ड मिलता है जिसमें केवल यात्रा के लिए ज़रूरी जानकारी होती है।')}</p>
  </section>

  <section id="journey" class="section alt">
    <div class="section-head reveal"><h2>${t('journey.title')}</h2><p class="muted">${t('journey.sub')}</p></div>
    <div class="ex-journey reveal" id="exj" data-step="0">
      <ol class="exj-rail" role="tablist">
        ${JOURNEY.map((j, i) => `<li><button role="tab" class="exj-dot" data-act="exj" data-i="${i}" aria-selected="${i === 0}" aria-controls="exj-panel">${icon(j.icon, 18)}<span>${tx(j.en[0], j.hi[0])}</span></button></li>`).join('')}
      </ol>
      <div class="exj-panel" id="exj-panel" role="tabpanel" aria-live="polite"></div>
      <div class="row between"><button class="btn btn-ghost" data-act="exj-prev">${icon('back', 16)} ${t('btn.prev')}</button>
      <span class="chip chip-demo">${tx('Fictional example', 'काल्पनिक उदाहरण')}</span>
      <button class="btn btn-primary" data-act="exj-next">${t('btn.next')} ${icon('arrow', 16)}</button></div>
    </div>
  </section>

  <section id="faq" class="section">
    <div class="section-head reveal"><h2>${t('faq.title')}</h2></div>
    <div class="faq">
      ${faqs.map(([q, a]) => `<details class="reveal"><summary>${q}</summary><p>${a}</p></details>`).join('')}
    </div>
  </section>

  <section id="about" class="section alt">
    <div class="split">
      <div class="reveal">
        <h2>${t('about.title')}</h2>
        <p>${tx('For many rural families, a specialist referral starts a long chain of uncertainty: which hospital, which day, how to get there, and what to bring. Each link is usually handled by a different person over the phone.', 'कई ग्रामीण परिवारों के लिए विशेषज्ञ रेफ़रल अनिश्चितता की लंबी कड़ी शुरू करता है: कौन सा अस्पताल, कौन सा दिन, कैसे पहुँचें, क्या ले जाएँ। हर कड़ी अक्सर फ़ोन पर अलग व्यक्ति संभालता है।')}</p>
        <p>${tx('AccessCare was designed as a hackathon prototype to join those links into a single, visible journey that patients, families, health workers, hospitals and transport providers share.', 'AccessCare को हैकाथॉन प्रोटोटाइप के रूप में बनाया गया ताकि इन कड़ियों को एक साझा, दिखने वाली यात्रा में जोड़ा जा सके।')}</p>
        <p class="muted tiny">${tx('AccessCare has no partnerships with any hospital, government programme or transport company.', 'AccessCare की किसी अस्पताल, सरकारी कार्यक्रम या वाहन कंपनी से कोई साझेदारी नहीं है।')}</p>
      </div>
      <div id="privacy" class="card reveal privacy">
        <h3>${icon('shield', 20)} ${t('privacy.title')}</h3>
        <ul class="ticks">
          <li>${tx('Coordination only: no diagnosis, prescriptions or clinical triage.', 'केवल समन्वय: कोई निदान, दवा या इलाज की प्राथमिकता नहीं।')}</li>
          <li>${tx('Each role sees only what it needs. Transport providers never see medical details.', 'हर भूमिका केवल ज़रूरी जानकारी देखती है। वाहन सेवा चिकित्सा विवरण नहीं देखती।')}</li>
          <li>${tx('Caregivers get access only with the patient’s permission, which can be revoked.', 'देखभालकर्ता को केवल मरीज़ की अनुमति से पहुँच मिलती है, जिसे वापस लिया जा सकता है।')}</li>
          <li>${tx('Journey Pass QR codes contain an opaque reference, never personal or medical data.', 'यात्रा पास के QR में केवल गुप्त संदर्भ है, निजी या चिकित्सा डेटा नहीं।')}</li>
          <li>${tx('This demo stores only fictional records in your browser. Do not enter real medical information.', 'यह डेमो केवल काल्पनिक रिकॉर्ड आपके ब्राउज़र में रखता है। असली चिकित्सा जानकारी न डालें।')}</li>
          <li>${tx('No claim of regulatory compliance is made for this prototype.', 'इस प्रोटोटाइप के लिए किसी नियामक अनुपालन का दावा नहीं है।')}</li>
        </ul>
      </div>
    </div>
  </section>

  <section id="contact" class="section">
    <div class="split">
      <div class="reveal">
        <h2>${t('contact.title')}</h2>
        <p>${tx('Questions about the prototype or the demo? Leave a note. In this demo your message is kept only in this browser so you can see the flow; it is not sent anywhere.', 'प्रोटोटाइप या डेमो के बारे में प्रश्न? संदेश छोड़ें। इस डेमो में संदेश केवल इसी ब्राउज़र में रहता है; कहीं भेजा नहीं जाता।')}</p>
        <div class="card soft"><p class="row gap-s">${icon('help', 18)} <span>${tx('Patients using the demo can open Help from their dashboard for step-by-step guidance and read-aloud.', 'डेमो में मरीज़ अपने डैशबोर्ड से सहायता खोलकर कदम-दर-कदम मार्गदर्शन और पढ़कर सुनना पा सकते हैं।')}</span></p></div>
      </div>
      <form class="card reveal" data-form="contact" novalidate>
        <label class="field"><span>${tx('Topic', 'विषय')}</span>
          <select name="topic" class="input"><option>${tx('Demo question', 'डेमो प्रश्न')}</option><option>${tx('Accessibility feedback', 'सुगमता सुझाव')}</option><option>${tx('Hospital participation', 'अस्पताल भागीदारी')}</option></select></label>
        <label class="field"><span>${tx('Message', 'संदेश')}</span><textarea name="message" rows="4" class="input" required maxlength="1000"></textarea></label>
        <button class="btn btn-primary">${tx('Save message (demo)', 'संदेश सहेजें (डेमो)')}</button>
      </form>
    </div>
  </section>
  </main>

  <footer class="footer">
    <img src="${logoDarkUrl}" alt="AccessCare" height="36">
    <p>${t('tagline')}</p>
    <p class="tiny">${t('notDiagnostic')} ${t('demoData')}.</p>
    <nav class="row gap wrap center" aria-label="Footer"><a href="#/demo">${t('hero.demo')}</a><a href="#/signin">${t('nav.signin')}</a><a href="#privacy" data-act="scroll" data-to="privacy">${t('privacy.title')}</a><a href="#/settings">${t('nav.settings')}</a></nav>
  </footer>`;
}

export function mountLanding(root: HTMLElement) {
  renderExj(root, 0);
}

function renderExj(root: HTMLElement, i: number) {
  const box = root.querySelector<HTMLElement>('#exj');
  if (!box) return;
  box.dataset.step = String(i);
  const j = JOURNEY[i];
  box.querySelectorAll<HTMLElement>('.exj-dot').forEach((b, k) => { b.setAttribute('aria-selected', String(k === i)); b.classList.toggle('done', k < i); });
  box.querySelector<HTMLElement>('.exj-rail')!.style.setProperty('--p', String(i / (JOURNEY.length - 1)));
  box.querySelector('#exj-panel')!.innerHTML = `<div class="exj-card" key="${i}"><span class="exj-big">${icon(j.icon, 30)}</span>
    <div><p class="eyebrow">${t('guide.step')} ${i + 1} ${t('guide.of')} ${JOURNEY.length}</p><h3>${tx(j.en[0], j.hi[0])}</h3><p>${tx(j.en[1], j.hi[1])}</p></div></div>`;
}

on('exj', (el) => renderExj(document.getElementById('app')!, Number(el.dataset.i)));
on('exj-next', () => { const b = document.getElementById('exj')!; renderExj(document.getElementById('app')!, (Number(b.dataset.step) + 1) % JOURNEY.length); });
on('exj-prev', () => { const b = document.getElementById('exj')!; renderExj(document.getElementById('app')!, (Number(b.dataset.step) + JOURNEY.length - 1) % JOURNEY.length); });
on('scroll', (el) => {
  const target = document.getElementById(el.dataset.to!);
  target?.scrollIntoView({ behavior: matchMedia('(prefers-reduced-motion: reduce)').matches || getSettings().reduceMotion ? 'auto' : 'smooth' });
  target?.setAttribute('tabindex', '-1');
  target?.focus({ preventScroll: true });
});
on('form:contact', (f) => {
  const form = f as HTMLFormElement;
  const msg = (form.elements.namedItem('message') as HTMLTextAreaElement).value;
  if (!msg.trim()) { toast(t('err.required'), 'error'); return; }
  saveContact((form.elements.namedItem('topic') as HTMLSelectElement).value, msg);
  form.reset();
  toast(tx('Saved in this browser (demo). Nothing was sent.', 'इस ब्राउज़र में सहेजा गया (डेमो)। कुछ भेजा नहीं गया।'), 'info');
});
