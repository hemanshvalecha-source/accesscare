// Internationalisation. English and Hindi are complete for navigation, forms,
// buttons, errors, statuses and key instructions. Add a regional language by
// adding another dictionary with the same keys (missing keys fall back to English).
import type { Lang } from './types';

type Dict = Record<string, string>;

const en: Dict = {
  // brand & global
  tagline: 'Bridging distances. Connecting care.',
  skip: 'Skip to main content',
  demoBadge: 'DEMO MODE',
  demoData: 'Demo data: all people, hospitals and providers are fictional',
  emergencyTitle: 'Medical emergency?',
  emergencyBody: 'AccessCare is not an emergency service. Call 112 (India emergency response) or your local ambulance number now. Submitting a request here does not dispatch help.',
  notDiagnostic: 'AccessCare coordinates referrals, appointments and travel. It does not diagnose, prescribe or decide clinical urgency.',
  // nav
  'nav.how': 'How it works', 'nav.features': 'Features', 'nav.who': 'Who it serves', 'nav.journey': 'Example journey', 'nav.faq': 'FAQ', 'nav.about': 'About', 'nav.contact': 'Contact',
  'nav.home': 'Home', 'nav.referrals': 'Referrals', 'nav.appointments': 'Appointments', 'nav.transport': 'Transport', 'nav.pass': 'Journey Pass',
  'nav.finder': 'Hospital finder', 'nav.notifications': 'Notifications', 'nav.help': 'Help', 'nav.profile': 'Profile', 'nav.settings': 'Accessibility',
  'nav.patients': 'Patients', 'nav.newReferral': 'New referral', 'nav.tasks': 'Follow-up tasks', 'nav.activity': 'Activity',
  'nav.queue': 'Referral queue', 'nav.availability': 'Availability', 'nav.arrivals': 'Arrivals', 'nav.requests': 'Requests',
  'nav.analytics': 'Analytics', 'nav.explorer': '3D Hospital Explorer', 'nav.caregivers': 'Caregivers', 'nav.signout': 'Sign out', 'nav.signin': 'Sign in', 'nav.getStarted': 'Get started',
  'nav.menu': 'Menu', 'nav.switchRole': 'Switch demo role',
  // roles
  'role.patient': 'Patient', 'role.caregiver': 'Caregiver', 'role.worker': 'Health worker', 'role.hospital': 'Hospital', 'role.transport': 'Transport provider', 'role.admin': 'Administrator',
  // landing
  'hero.eyebrow': 'Rural referral, appointment and travel coordination',
  'hero.title': 'Quality Healthcare Should Never Be Out of Reach.',
  'hero.body': 'AccessCare connects patients, families, rural health workers, hospitals and transport providers so a specialist referral becomes a confirmed appointment and a planned journey, not a day of uncertainty.',
  'hero.start': 'Get started', 'hero.demo': 'Explore demo', 'hero.experience': 'Experience AccessCare',
  'how.title': 'How AccessCare works', 'how.sub': 'One connected journey instead of five separate phone calls.',
  'how.1': 'Health worker creates a digital referral', 'how.1b': 'The department is chosen by the clinician. AccessCare assigns a unique referral ID.',
  'how.2': 'Hospital reviews and accepts', 'how.2b': 'Participating hospitals see the referral in their queue and confirm an appointment slot.',
  'how.3': 'CareLink plans the journey', 'how.3b': 'Departure time is calculated from appointment time, travel duration and an arrival buffer.',
  'how.4': 'Transport is confirmed', 'how.4b': 'A provider accepts the request. Changes to the appointment automatically flag transport for reconfirmation.',
  'how.5': 'Patient travels with a Journey Pass', 'how.5b': 'A printable pass works offline and carries only an opaque QR reference.',
  'feat.title': 'Built for the whole journey',
  'who.title': 'One platform, every person in the journey',
  'journey.title': 'Try an example journey', 'journey.sub': 'Fictional example: step through Sunita’s referral from her village to a district hospital.',
  'faq.title': 'Frequently asked questions', 'about.title': 'About AccessCare', 'contact.title': 'Contact and support', 'privacy.title': 'Privacy and safety',
  // auth
  'auth.signin': 'Sign in', 'auth.signup': 'Create account', 'auth.forgot': 'Forgot password?', 'auth.reset': 'Reset password',
  'auth.email': 'Email address', 'auth.password': 'Password', 'auth.confirm': 'Confirm password', 'auth.remember': 'Remember me on this device',
  'auth.name': 'Full name', 'auth.mobile': 'Mobile number (optional if email given)', 'auth.lang': 'Preferred language', 'auth.village': 'Village or town',
  'auth.district': 'District', 'auth.state': 'State', 'auth.consent': 'I have read the privacy notice and consent to AccessCare using these details to coordinate my care.',
  'auth.show': 'Show', 'auth.hide': 'Hide', 'auth.noAccount': 'New to AccessCare?', 'auth.haveAccount': 'Already registered?',
  'auth.notConfigured': 'Real sign-in is not configured in this build',
  'auth.notConfiguredBody': 'No authentication provider is connected, so accounts cannot be created or verified. Nothing you type here is stored. Use demo mode to explore every role with fictional data.',
  'auth.useDemo': 'Use one-click demo instead', 'auth.patientOnly': 'Public sign-up creates patient accounts only. Health worker, hospital, transport and admin accounts are issued by an administrator after verification.',
  'auth.sendReset': 'Send reset link',
  'pw.weak': 'Weak', 'pw.fair': 'Fair', 'pw.good': 'Good', 'pw.strong': 'Strong', 'pw.label': 'Password strength',
  'err.required': 'This field is required.', 'err.email': 'Enter a valid email address, for example name@example.com.', 'err.mobile': 'Enter a 10-digit mobile number.',
  'err.pwShort': 'Use at least 8 characters with a number and a letter.', 'err.pwMatch': 'Passwords do not match.', 'err.consent': 'Please accept the privacy notice to continue.',
  'err.contact': 'Give an email address or a mobile number.', 'err.fix': 'Please fix the highlighted fields.',
  // demo
  'demo.title': 'Choose a demo role', 'demo.sub': 'No personal information needed. Every role uses fictional records stored only in this browser.',
  'demo.enter': 'Enter as', 'demo.reset': 'Reset demo', 'demo.resetConfirm': 'Reset all demo data to the starting state?', 'demo.resetDone': 'Demo data reset.',
  'guide.title': 'Guided demo', 'guide.step': 'Step', 'guide.of': 'of', 'guide.next': 'Next', 'guide.doIt': 'Take me there', 'guide.end': 'End guide', 'guide.done': 'Done',
  // dashboard common
  'greet.morning': 'Good morning', 'greet.afternoon': 'Good afternoon', 'greet.evening': 'Good evening',
  'q.where': 'Where do I need to go?', 'q.when': 'When do I need to go?', 'q.how': 'How will I get there?',
  'q.noWhere': 'No hospital visit planned yet', 'q.noWhen': 'Waiting for the hospital to confirm a time', 'q.noHow': 'No transport arranged yet',
  'q.leaveAt': 'Leave at', 'q.arriveBy': 'Be at hospital by',
  'btn.readAloud': 'Read aloud', 'btn.stop': 'Stop', 'btn.print': 'Print', 'btn.download': 'Download', 'btn.save': 'Save', 'btn.cancel': 'Cancel', 'btn.close': 'Close',
  'btn.view': 'View', 'btn.back': 'Back', 'btn.submit': 'Submit', 'btn.confirm': 'Confirm', 'btn.accept': 'Accept', 'btn.decline': 'Decline',
  'btn.requestTransport': 'Request transport', 'btn.viewPass': 'Journey Pass', 'btn.callWorker': 'Contact health worker', 'btn.help': 'Get help',
  'btn.reschedule': 'Reschedule', 'btn.cancelAppt': 'Cancel appointment', 'btn.markRead': 'Mark all read', 'btn.search': 'Search', 'btn.reset': 'Reset filters',
  'btn.saveDraft': 'Save draft', 'btn.submitReferral': 'Submit referral', 'btn.next': 'Next', 'btn.prev': 'Previous', 'btn.edit': 'Edit',
  'card.activeReferral': 'Active referral', 'card.appointment': 'Upcoming appointment', 'card.worker': 'Your health worker', 'card.transport': 'Transport',
  'card.notifications': 'Notifications', 'card.quick': 'Quick actions', 'card.journey': 'Journey progress', 'card.history': 'Previous visits', 'card.helpCentre': 'Help centre', 'card.caregivers': 'Family and caregivers',
  'empty.referrals': 'No referrals yet', 'empty.referralsBody': 'When your health worker refers you to a hospital, it will appear here.',
  'empty.notifications': 'You are all caught up', 'empty.generic': 'Nothing here yet',
  // statuses
  'st.draft': 'Draft', 'st.submitted': 'Submitted', 'st.under_review': 'Under review', 'st.accepted': 'Accepted', 'st.appointment_requested': 'Appointment requested',
  'st.appointment_confirmed': 'Appointment confirmed', 'st.transport_coordinated': 'Transport coordinated', 'st.visit_completed': 'Visit completed', 'st.follow_up_scheduled': 'Follow-up scheduled',
  'ap.requested': 'Awaiting hospital approval', 'ap.confirmed': 'Confirmed', 'ap.reschedule_requested': 'Reschedule requested', 'ap.cancelled': 'Cancelled', 'ap.completed': 'Completed',
  'tr.requested': 'Requested', 'tr.confirmed': 'Confirmed', 'tr.declined': 'Declined', 'tr.needs_reconfirmation': 'Needs reconfirmation', 'tr.pickup_confirmed': 'Pickup confirmed',
  'tr.in_transit': 'On the way', 'tr.arrived': 'Arrived', 'tr.completed': 'Completed', 'tr.cancelled': 'Cancelled',
  'cat.shared': 'Shared community vehicle', 'cat.taxi': 'Taxi', 'cat.bus': 'Bus / public transport', 'cat.wheelchair': 'Wheelchair-accessible vehicle', 'cat.hospital': 'Hospital-arranged transport',
  // transport form
  'tf.title': 'Request transport', 'tf.pickup': 'Pickup point (village or landmark)', 'tf.category': 'Type of transport', 'tf.wheelchair': 'Wheelchair-accessible vehicle needed',
  'tf.companions': 'Companion / caregiver seats', 'tf.shared': 'Happy to share the vehicle with other patients', 'tf.return': 'Return journey needed', 'tf.returnTime': 'Return pickup time',
  'tf.buffer': 'Arrive this many minutes early', 'tf.routine': 'This is for a planned hospital visit, not an emergency.',
  'tf.estimate': 'Illustrative estimate, not a fare quote', 'tf.duration': 'Travel time', 'tf.departure': 'Suggested departure', 'tf.cost': 'Estimated cost (round trip)',
  // misc
  'set.title': 'Accessibility and display', 'set.lang': 'Language', 'set.theme': 'Dark mode', 'set.large': 'Large text', 'set.contrast': 'High contrast', 'set.simple': 'Simple mode',
  'set.lowbw': 'Low-bandwidth mode', 'set.motion': 'Reduce motion', 'set.voice': 'Voice navigation', 'set.notify': 'Notification preferences',
  'voice.consentTitle': 'Allow voice navigation?', 'voice.consentBody': 'Your browser will listen for short commands like "home", "transport" or "journey pass" while this is on. AccessCare does not record or upload audio. Some browsers send speech to their own recognition service; see your browser’s privacy policy.',
  'voice.allow': 'Allow and start', 'voice.listening': 'Listening… say a page name', 'voice.unsupported': 'Voice navigation is not supported in this browser.',
  'offline.saved': 'Saved for offline use on this device', 'offline.banner': 'You are offline. Showing saved information.',
  'toast.saved': 'Saved',
};

const hi: Dict = {
  tagline: 'दूरियाँ मिटाएँ, देखभाल जोड़ें।',
  skip: 'मुख्य सामग्री पर जाएँ',
  demoBadge: 'डेमो मोड',
  demoData: 'डेमो डेटा: सभी लोग, अस्पताल और वाहन सेवाएँ काल्पनिक हैं',
  emergencyTitle: 'चिकित्सा आपातकाल?',
  emergencyBody: 'AccessCare आपातकालीन सेवा नहीं है। अभी 112 (भारत आपातकालीन सहायता) या अपने स्थानीय एम्बुलेंस नंबर पर कॉल करें। यहाँ अनुरोध भेजने से मदद नहीं भेजी जाती।',
  notDiagnostic: 'AccessCare रेफ़रल, अपॉइंटमेंट और यात्रा का समन्वय करता है। यह बीमारी की पहचान, दवा या इलाज की तात्कालिकता तय नहीं करता।',
  'nav.how': 'कैसे काम करता है', 'nav.features': 'सुविधाएँ', 'nav.who': 'किसके लिए', 'nav.journey': 'उदाहरण यात्रा', 'nav.faq': 'सामान्य प्रश्न', 'nav.about': 'परिचय', 'nav.contact': 'संपर्क',
  'nav.home': 'होम', 'nav.referrals': 'रेफ़रल', 'nav.appointments': 'अपॉइंटमेंट', 'nav.transport': 'यात्रा वाहन', 'nav.pass': 'यात्रा पास',
  'nav.finder': 'अस्पताल खोजें', 'nav.notifications': 'सूचनाएँ', 'nav.help': 'सहायता', 'nav.profile': 'प्रोफ़ाइल', 'nav.settings': 'सुगमता',
  'nav.patients': 'मरीज़', 'nav.newReferral': 'नया रेफ़रल', 'nav.tasks': 'फ़ॉलो-अप कार्य', 'nav.activity': 'गतिविधि',
  'nav.queue': 'रेफ़रल कतार', 'nav.availability': 'उपलब्धता', 'nav.arrivals': 'आगमन', 'nav.requests': 'अनुरोध',
  'nav.analytics': 'विश्लेषण', 'nav.explorer': '3D अस्पताल एक्सप्लोरर', 'nav.caregivers': 'देखभालकर्ता', 'nav.signout': 'साइन आउट', 'nav.signin': 'साइन इन', 'nav.getStarted': 'शुरू करें',
  'nav.menu': 'मेनू', 'nav.switchRole': 'डेमो भूमिका बदलें',
  'role.patient': 'मरीज़', 'role.caregiver': 'देखभालकर्ता', 'role.worker': 'स्वास्थ्य कार्यकर्ता', 'role.hospital': 'अस्पताल', 'role.transport': 'वाहन सेवा', 'role.admin': 'प्रशासक',
  'hero.eyebrow': 'ग्रामीण रेफ़रल, अपॉइंटमेंट और यात्रा का समन्वय',
  'hero.title': 'अच्छा इलाज कभी पहुँच से दूर नहीं होना चाहिए।',
  'hero.body': 'AccessCare मरीज़ों, परिवारों, ग्रामीण स्वास्थ्य कार्यकर्ताओं, अस्पतालों और वाहन सेवाओं को जोड़ता है, ताकि विशेषज्ञ रेफ़रल एक पक्की अपॉइंटमेंट और योजनाबद्ध यात्रा बन सके।',
  'hero.start': 'शुरू करें', 'hero.demo': 'डेमो देखें', 'hero.experience': 'AccessCare आज़माएँ',
  'how.title': 'AccessCare कैसे काम करता है', 'how.sub': 'पाँच अलग फ़ोन कॉल की जगह एक जुड़ी हुई यात्रा।',
  'how.1': 'स्वास्थ्य कार्यकर्ता डिजिटल रेफ़रल बनाते हैं', 'how.1b': 'विभाग डॉक्टर चुनते हैं। AccessCare एक अनोखी रेफ़रल आईडी देता है।',
  'how.2': 'अस्पताल जाँच कर स्वीकार करता है', 'how.2b': 'भाग लेने वाले अस्पताल अपनी कतार में रेफ़रल देखकर अपॉइंटमेंट पक्की करते हैं।',
  'how.3': 'CareLink यात्रा की योजना बनाता है', 'how.3b': 'निकलने का समय अपॉइंटमेंट, यात्रा अवधि और पहले पहुँचने के समय से तय होता है।',
  'how.4': 'वाहन पक्का होता है', 'how.4b': 'वाहन सेवा अनुरोध स्वीकार करती है। अपॉइंटमेंट बदलने पर वाहन फिर से पुष्टि के लिए चिह्नित होता है।',
  'how.5': 'मरीज़ यात्रा पास के साथ जाते हैं', 'how.5b': 'छपने योग्य पास बिना इंटरनेट भी काम करता है और QR में केवल गुप्त संदर्भ होता है।',
  'feat.title': 'पूरी यात्रा के लिए बनाया गया',
  'who.title': 'एक मंच, यात्रा का हर व्यक्ति',
  'journey.title': 'एक उदाहरण यात्रा देखें', 'journey.sub': 'काल्पनिक उदाहरण: सुनीता के गाँव से ज़िला अस्पताल तक के रेफ़रल को कदम-दर-कदम देखें।',
  'faq.title': 'अक्सर पूछे जाने वाले प्रश्न', 'about.title': 'AccessCare के बारे में', 'contact.title': 'संपर्क और सहायता', 'privacy.title': 'गोपनीयता और सुरक्षा',
  'auth.signin': 'साइन इन', 'auth.signup': 'खाता बनाएँ', 'auth.forgot': 'पासवर्ड भूल गए?', 'auth.reset': 'पासवर्ड रीसेट करें',
  'auth.email': 'ईमेल पता', 'auth.password': 'पासवर्ड', 'auth.confirm': 'पासवर्ड दोबारा लिखें', 'auth.remember': 'इस डिवाइस पर याद रखें',
  'auth.name': 'पूरा नाम', 'auth.mobile': 'मोबाइल नंबर (ईमेल होने पर वैकल्पिक)', 'auth.lang': 'पसंदीदा भाषा', 'auth.village': 'गाँव या कस्बा',
  'auth.district': 'ज़िला', 'auth.state': 'राज्य', 'auth.consent': 'मैंने गोपनीयता सूचना पढ़ ली है और देखभाल के समन्वय हेतु इन विवरणों के उपयोग की सहमति देता/देती हूँ।',
  'auth.show': 'दिखाएँ', 'auth.hide': 'छिपाएँ', 'auth.noAccount': 'AccessCare पर नए हैं?', 'auth.haveAccount': 'पहले से पंजीकृत हैं?',
  'auth.notConfigured': 'इस संस्करण में असली साइन-इन चालू नहीं है',
  'auth.notConfiguredBody': 'कोई प्रमाणीकरण सेवा जुड़ी नहीं है, इसलिए खाते बनाए या सत्यापित नहीं किए जा सकते। आपका लिखा कुछ भी सहेजा नहीं जाता। काल्पनिक डेटा के साथ हर भूमिका देखने के लिए डेमो मोड का उपयोग करें।',
  'auth.useDemo': 'एक क्लिक डेमो चलाएँ', 'auth.patientOnly': 'सार्वजनिक पंजीकरण से केवल मरीज़ खाते बनते हैं। स्वास्थ्य कार्यकर्ता, अस्पताल, वाहन और प्रशासक खाते सत्यापन के बाद प्रशासक देते हैं।',
  'auth.sendReset': 'रीसेट लिंक भेजें',
  'pw.weak': 'कमज़ोर', 'pw.fair': 'ठीक', 'pw.good': 'अच्छा', 'pw.strong': 'मज़बूत', 'pw.label': 'पासवर्ड की मज़बूती',
  'err.required': 'यह जानकारी ज़रूरी है।', 'err.email': 'सही ईमेल लिखें, जैसे name@example.com।', 'err.mobile': '10 अंकों का मोबाइल नंबर लिखें।',
  'err.pwShort': 'कम से कम 8 अक्षर, जिनमें एक अंक और एक अक्षर हो।', 'err.pwMatch': 'दोनों पासवर्ड मेल नहीं खाते।', 'err.consent': 'आगे बढ़ने के लिए गोपनीयता सूचना स्वीकार करें।',
  'err.contact': 'ईमेल या मोबाइल नंबर में से एक दें।', 'err.fix': 'कृपया चिह्नित जानकारी ठीक करें।',
  'demo.title': 'डेमो भूमिका चुनें', 'demo.sub': 'कोई निजी जानकारी नहीं चाहिए। हर भूमिका में काल्पनिक रिकॉर्ड हैं जो केवल इसी ब्राउज़र में रहते हैं।',
  'demo.enter': 'इस रूप में प्रवेश', 'demo.reset': 'डेमो रीसेट करें', 'demo.resetConfirm': 'सारा डेमो डेटा शुरुआती स्थिति में लौटाएँ?', 'demo.resetDone': 'डेमो डेटा रीसेट हो गया।',
  'guide.title': 'निर्देशित डेमो', 'guide.step': 'कदम', 'guide.of': 'में से', 'guide.next': 'आगे', 'guide.doIt': 'वहाँ ले चलें', 'guide.end': 'गाइड बंद करें', 'guide.done': 'पूरा',
  'greet.morning': 'सुप्रभात', 'greet.afternoon': 'नमस्कार', 'greet.evening': 'शुभ संध्या',
  'q.where': 'मुझे कहाँ जाना है?', 'q.when': 'मुझे कब जाना है?', 'q.how': 'मैं वहाँ कैसे पहुँचूँगा/पहुँचूँगी?',
  'q.noWhere': 'अभी अस्पताल जाना तय नहीं है', 'q.noWhen': 'अस्पताल से समय की पुष्टि का इंतज़ार', 'q.noHow': 'अभी वाहन तय नहीं है',
  'q.leaveAt': 'घर से निकलें', 'q.arriveBy': 'अस्पताल पहुँचें',
  'btn.readAloud': 'पढ़कर सुनाएँ', 'btn.stop': 'रोकें', 'btn.print': 'प्रिंट करें', 'btn.download': 'डाउनलोड', 'btn.save': 'सहेजें', 'btn.cancel': 'रद्द करें', 'btn.close': 'बंद करें',
  'btn.view': 'देखें', 'btn.back': 'वापस', 'btn.submit': 'भेजें', 'btn.confirm': 'पुष्टि करें', 'btn.accept': 'स्वीकार करें', 'btn.decline': 'अस्वीकार करें',
  'btn.requestTransport': 'वाहन का अनुरोध करें', 'btn.viewPass': 'यात्रा पास', 'btn.callWorker': 'स्वास्थ्य कार्यकर्ता से संपर्क', 'btn.help': 'मदद लें',
  'btn.reschedule': 'समय बदलें', 'btn.cancelAppt': 'अपॉइंटमेंट रद्द करें', 'btn.markRead': 'सब पढ़ा हुआ करें', 'btn.search': 'खोजें', 'btn.reset': 'फ़िल्टर हटाएँ',
  'btn.saveDraft': 'ड्राफ़्ट सहेजें', 'btn.submitReferral': 'रेफ़रल भेजें', 'btn.next': 'आगे', 'btn.prev': 'पीछे', 'btn.edit': 'बदलें',
  'card.activeReferral': 'चालू रेफ़रल', 'card.appointment': 'आने वाली अपॉइंटमेंट', 'card.worker': 'आपकी स्वास्थ्य कार्यकर्ता', 'card.transport': 'यात्रा वाहन',
  'card.notifications': 'सूचनाएँ', 'card.quick': 'जल्दी के काम', 'card.journey': 'यात्रा की प्रगति', 'card.history': 'पिछली मुलाक़ातें', 'card.helpCentre': 'सहायता केंद्र', 'card.caregivers': 'परिवार और देखभालकर्ता',
  'empty.referrals': 'अभी कोई रेफ़रल नहीं', 'empty.referralsBody': 'जब आपकी स्वास्थ्य कार्यकर्ता आपको अस्पताल भेजेंगी, वह यहाँ दिखेगा।',
  'empty.notifications': 'कोई नई सूचना नहीं', 'empty.generic': 'अभी यहाँ कुछ नहीं है',
  'st.draft': 'ड्राफ़्ट', 'st.submitted': 'भेजा गया', 'st.under_review': 'जाँच में', 'st.accepted': 'स्वीकृत', 'st.appointment_requested': 'अपॉइंटमेंट का अनुरोध',
  'st.appointment_confirmed': 'अपॉइंटमेंट पक्की', 'st.transport_coordinated': 'वाहन तय', 'st.visit_completed': 'मुलाक़ात पूरी', 'st.follow_up_scheduled': 'फ़ॉलो-अप तय',
  'ap.requested': 'अस्पताल की मंज़ूरी का इंतज़ार', 'ap.confirmed': 'पक्की', 'ap.reschedule_requested': 'समय बदलने का अनुरोध', 'ap.cancelled': 'रद्द', 'ap.completed': 'पूरी',
  'tr.requested': 'अनुरोध भेजा', 'tr.confirmed': 'पक्का', 'tr.declined': 'अस्वीकृत', 'tr.needs_reconfirmation': 'दोबारा पुष्टि ज़रूरी', 'tr.pickup_confirmed': 'पिकअप पक्का',
  'tr.in_transit': 'रास्ते में', 'tr.arrived': 'पहुँच गए', 'tr.completed': 'पूरा', 'tr.cancelled': 'रद्द',
  'cat.shared': 'साझा सामुदायिक वाहन', 'cat.taxi': 'टैक्सी', 'cat.bus': 'बस / सार्वजनिक परिवहन', 'cat.wheelchair': 'व्हीलचेयर सुलभ वाहन', 'cat.hospital': 'अस्पताल द्वारा वाहन',
  'tf.title': 'वाहन का अनुरोध', 'tf.pickup': 'पिकअप स्थान (गाँव या पहचान की जगह)', 'tf.category': 'वाहन का प्रकार', 'tf.wheelchair': 'व्हीलचेयर सुलभ वाहन चाहिए',
  'tf.companions': 'साथी / देखभालकर्ता की सीटें', 'tf.shared': 'दूसरे मरीज़ों के साथ वाहन साझा कर सकते हैं', 'tf.return': 'वापसी यात्रा चाहिए', 'tf.returnTime': 'वापसी पिकअप समय',
  'tf.buffer': 'इतने मिनट पहले पहुँचें', 'tf.routine': 'यह तय अस्पताल मुलाक़ात के लिए है, आपातकाल के लिए नहीं।',
  'tf.estimate': 'अनुमान मात्र, किराया नहीं', 'tf.duration': 'यात्रा समय', 'tf.departure': 'सुझाया गया निकलने का समय', 'tf.cost': 'अनुमानित ख़र्च (आना-जाना)',
  'set.title': 'सुगमता और डिस्प्ले', 'set.lang': 'भाषा', 'set.theme': 'डार्क मोड', 'set.large': 'बड़े अक्षर', 'set.contrast': 'उच्च कंट्रास्ट', 'set.simple': 'सरल मोड',
  'set.lowbw': 'कम इंटरनेट मोड', 'set.motion': 'एनिमेशन कम करें', 'set.voice': 'आवाज़ से चलाएँ', 'set.notify': 'सूचना की पसंद',
  'voice.consentTitle': 'आवाज़ से चलाने की अनुमति दें?', 'voice.consentBody': 'चालू रहने पर आपका ब्राउज़र "होम", "वाहन" या "यात्रा पास" जैसे छोटे आदेश सुनेगा। AccessCare आवाज़ रिकॉर्ड या अपलोड नहीं करता। कुछ ब्राउज़र आवाज़ अपनी पहचान सेवा को भेजते हैं; अपने ब्राउज़र की गोपनीयता नीति देखें।',
  'voice.allow': 'अनुमति दें और शुरू करें', 'voice.listening': 'सुन रहे हैं… पेज का नाम बोलें', 'voice.unsupported': 'इस ब्राउज़र में आवाज़ से चलाना उपलब्ध नहीं है।',
  'offline.saved': 'इस डिवाइस पर ऑफ़लाइन उपयोग के लिए सहेजा गया', 'offline.banner': 'आप ऑफ़लाइन हैं। सहेजी गई जानकारी दिख रही है।',
  'toast.saved': 'सहेजा गया',
};

/** Simple-language overrides used when Simple mode is on. */
const simpleEn: Dict = {
  'card.activeReferral': 'Your hospital letter', 'card.appointment': 'Your hospital visit', 'card.transport': 'Your ride',
  'btn.requestTransport': 'Ask for a ride', 'st.under_review': 'Hospital is checking', 'st.appointment_confirmed': 'Visit is fixed',
  'st.transport_coordinated': 'Ride is fixed', 'nav.transport': 'Ride', 'nav.referrals': 'Hospital letters',
};
const simpleHi: Dict = {
  'card.activeReferral': 'आपकी अस्पताल पर्ची', 'card.appointment': 'आपकी अस्पताल मुलाक़ात', 'card.transport': 'आपकी गाड़ी',
  'btn.requestTransport': 'गाड़ी माँगें', 'st.under_review': 'अस्पताल देख रहा है', 'st.appointment_confirmed': 'मुलाक़ात तय',
  'st.transport_coordinated': 'गाड़ी तय', 'nav.transport': 'गाड़ी', 'nav.referrals': 'अस्पताल पर्ची',
};

export const LANGS: { code: Lang; label: string }[] = [
  { code: 'en', label: 'English' },
  { code: 'hi', label: 'हिन्दी' },
];

const dicts: Record<Lang, Dict> = { en, hi };
const simple: Record<Lang, Dict> = { en: simpleEn, hi: simpleHi };

let current: Lang = 'en';
let simpleMode = false;

export function setLang(l: Lang) { current = l; document.documentElement.lang = l === 'hi' ? 'hi' : 'en'; }
export function getLang(): Lang { return current; }
export function setSimple(s: boolean) { simpleMode = s; }

export function t(key: string, vars?: Record<string, string | number>): string {
  let s = (simpleMode && simple[current][key]) || dicts[current][key] || en[key] || key;
  if (vars) for (const [k, v] of Object.entries(vars)) s = s.replace(`{${k}}`, String(v));
  return s;
}

/** Inline bilingual helper for longer one-off copy. */
export function tx(enText: string, hiText: string): string {
  return current === 'hi' ? hiText : enText;
}
