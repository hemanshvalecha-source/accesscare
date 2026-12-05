// Plain-language, educational descriptions of hospital equipment (EN/HI). No three.js here, so the
// CareBot assistant can import it without loading the 3D engine.
export type EquipKind = 'xray' | 'ct' | 'mri' | 'usg' | 'ecg' | 'monitor' | 'bed';
export const EQUIP_TEXT: Record<EquipKind, { name: [string, string]; what: [string, string]; expect: [string, string]; safety: [string, string] }> = {
  xray: {
    name: ['Digital X-ray machine', 'डिजिटल एक्स-रे मशीन'],
    what: ['An X-ray machine passes a small, controlled amount of X-rays through the body to make a picture of bones and some organs, such as the chest.', 'एक्स-रे मशीन शरीर से थोड़ी, नियंत्रित मात्रा में एक्स-रे गुज़ारकर हड्डियों और छाती जैसे कुछ अंगों की तस्वीर बनाती है।'],
    expect: ['You may be asked to remove jewellery and to stand or lie still for a few seconds. The radiographer steps behind a protective screen while the picture is taken.', 'आपसे गहने उतारने और कुछ सेकंड स्थिर खड़े रहने या लेटने को कहा जा सकता है। तस्वीर लेते समय रेडियोग्राफ़र सुरक्षा स्क्रीन के पीछे जाते हैं।'],
    safety: ['Tell the staff if you are, or might be, pregnant.', 'अगर आप गर्भवती हैं या हो सकती हैं, तो स्टाफ़ को ज़रूर बताएँ।'],
  },
  ct: {
    name: ['CT scanner', 'सीटी स्कैनर'],
    what: ['A CT scanner takes many X-ray images from different angles while it rotates around you. A computer combines them into cross-section pictures of the body.', 'सीटी स्कैनर आपके चारों ओर घूमते हुए अलग-अलग कोणों से कई एक्स-रे तस्वीरें लेता है। कंप्यूटर इन्हें मिलाकर शरीर के अंदर की परतों वाली तस्वीरें बनाता है।'],
    expect: ['You lie on a table that moves slowly through the ring. Thin red guide lights help staff line you up; they are positioning lights, not X-rays. Keep still and follow the breathing instructions. Some scans use a contrast injection.', 'आप एक टेबल पर लेटते हैं जो धीरे-धीरे रिंग के अंदर जाती है। पतली लाल रोशनी की रेखाएँ सही स्थिति में लिटाने में मदद करती हैं; ये एक्स-रे नहीं हैं। स्थिर रहें और साँस के निर्देश मानें। कुछ स्कैन में कंट्रास्ट इंजेक्शन दिया जाता है।'],
    safety: ['Tell the staff about pregnancy, kidney problems or any allergy to contrast dye. Do not stare into the guide lights.', 'गर्भावस्था, गुर्दे की समस्या या कंट्रास्ट से एलर्जी के बारे में स्टाफ़ को बताएँ। गाइड लाइट में सीधे न देखें।'],
  },
  mri: {
    name: ['MRI scanner', 'एमआरआई स्कैनर'],
    what: ['An MRI scanner uses a very strong magnet and radio waves, not X-rays, to make detailed pictures of the brain, spine, joints and other soft tissues.', 'एमआरआई स्कैनर एक्स-रे नहीं, बल्कि बहुत शक्तिशाली चुंबक और रेडियो तरंगों से मस्तिष्क, रीढ़, जोड़ों और अन्य नरम ऊतकों की विस्तृत तस्वीरें बनाता है।'],
    expect: ['You lie still inside a tunnel, usually for 15 to 60 minutes depending on the scan. The machine makes loud knocking sounds, so ear protection is given. You can talk to the staff through an intercom.', 'आप एक सुरंग के अंदर स्थिर लेटते हैं, स्कैन के अनुसार आमतौर पर 15 से 60 मिनट। मशीन तेज़ खट-खट की आवाज़ करती है, इसलिए कान की सुरक्षा दी जाती है। इंटरकॉम से स्टाफ़ से बात कर सकते हैं।'],
    safety: ['The magnet is always on. Remove all metal objects and tell the staff about pacemakers, implants, metal fragments or pregnancy before entering the room.', 'चुंबक हमेशा चालू रहता है। कमरे में जाने से पहले सभी धातु की चीज़ें हटा दें और पेसमेकर, इम्प्लांट, धातु के टुकड़े या गर्भावस्था के बारे में स्टाफ़ को बताएँ।'],
  },
  usg: {
    name: ['Ultrasound machine', 'अल्ट्रासाउंड मशीन'],
    what: ['An ultrasound machine uses high-frequency sound waves, not radiation, to show organs, blood flow, or a baby during pregnancy.', 'अल्ट्रासाउंड मशीन विकिरण नहीं, बल्कि उच्च आवृत्ति की ध्वनि तरंगों से अंगों, रक्त प्रवाह या गर्भ में शिशु को दिखाती है।'],
    expect: ['A cool gel is put on the skin and a small hand-held probe is moved over it. It is usually painless and takes about 15 to 30 minutes.', 'त्वचा पर ठंडा जेल लगाकर एक छोटा प्रोब घुमाया जाता है। आमतौर पर दर्द नहीं होता और लगभग 15 से 30 मिनट लगते हैं।'],
    safety: ['Some scans need an empty stomach or a full bladder. Follow the instructions given with your appointment.', 'कुछ स्कैन के लिए खाली पेट या भरा मूत्राशय ज़रूरी होता है। अपॉइंटमेंट के साथ मिले निर्देश मानें।'],
  },
  ecg: {
    name: ['ECG machine', 'ईसीजी मशीन'],
    what: ['An ECG (electrocardiogram) records the electrical activity of the heart through small sticky pads called electrodes placed on the chest, arms and legs.', 'ईसीजी (इलेक्ट्रोकार्डियोग्राम) छाती, हाथों और पैरों पर लगे छोटे चिपकने वाले पैड (इलेक्ट्रोड) से दिल की विद्युत गतिविधि रिकॉर्ड करता है।'],
    expect: ['It takes a few minutes and is painless. You lie down, relax and stay still while the recording is made.', 'इसमें कुछ मिनट लगते हैं और दर्द नहीं होता। रिकॉर्डिंग के समय लेटकर आराम से स्थिर रहें।'],
    safety: ['Only a doctor can interpret an ECG. The waveform on this screen is a demonstration pattern, not anyone’s heart reading.', 'ईसीजी को केवल डॉक्टर ही समझ सकते हैं। इस स्क्रीन की तरंग केवल प्रदर्शन के लिए है, किसी की असली रीडिंग नहीं।'],
  },
  monitor: {
    name: ['Patient monitor', 'पेशेंट मॉनिटर'],
    what: ['A patient monitor shows measurements such as heart rate, oxygen level (SpO2), blood pressure and breathing rate, so nurses can watch a patient continuously.', 'पेशेंट मॉनिटर हृदय गति, ऑक्सीजन स्तर (SpO2), रक्तचाप और साँस की दर जैसी जानकारी दिखाता है, ताकि नर्स लगातार निगरानी कर सकें।'],
    expect: ['A clip on the finger and a cuff on the arm are common. Alarms help staff respond quickly; an alarm does not always mean something is wrong.', 'उंगली पर क्लिप और बाँह पर कफ़ आम हैं। अलार्म स्टाफ़ को जल्दी आने में मदद करते हैं; अलार्म का मतलब हमेशा कोई गड़बड़ी नहीं होता।'],
    safety: ['The numbers shown here are demonstration values, not a real patient’s readings.', 'यहाँ दिखे अंक केवल प्रदर्शन के लिए हैं, किसी असली मरीज़ की रीडिंग नहीं।'],
  },
  bed: {
    name: ['Adjustable hospital bed', 'एडजस्टेबल अस्पताल बिस्तर'],
    what: ['A hospital bed can raise the backrest and change height for comfort and care. Side rails help prevent falls, and the wheels have brakes.', 'अस्पताल का बिस्तर आराम और देखभाल के लिए पीठ का हिस्सा उठा सकता है और ऊँचाई बदल सकता है। साइड रेलिंग गिरने से बचाती है और पहियों में ब्रेक होते हैं।'],
    expect: ['Ask the staff to adjust the bed for you, and use the call button if you need help.', 'बिस्तर बदलवाने के लिए स्टाफ़ से कहें, और मदद चाहिए तो कॉल बटन दबाएँ।'],
    safety: ['Keep the side rails up if staff advise it, especially at night.', 'स्टाफ़ कहे तो, ख़ासकर रात में, साइड रेलिंग ऊपर रखें।'],
  },
};
export const EQUIP_DISCLAIMER: [string, string] = ['Educational simulation only. It does not diagnose, does not show real results, and does not teach how to operate medical equipment.', 'यह केवल शैक्षिक सिमुलेशन है। इससे निदान नहीं होता, असली परिणाम नहीं दिखते, और मेडिकल उपकरण चलाना नहीं सिखाया जाता।'];
/** Stages shown while a demonstration runs (simulation only; no images or results are produced). */
export const EQUIP_STAGES: Record<EquipKind, [string, string][]> = {
  xray: [['Patient positioning', 'मरीज़ को सही जगह लिटाना/खड़ा करना'], ['Light field shows the area', 'रोशनी से जगह दिखाना'], ['Exposure (simulation)', 'एक्सपोज़र (सिमुलेशन)'], ['Done — no image is produced', 'पूरा — कोई चित्र नहीं बनता']],
  ct: [['Positioning with guide lights', 'गाइड लाइट से सही जगह'], ['Table moves into the ring', 'टेबल रिंग में जाती है'], ['Rotating scan (simulation)', 'घूमता स्कैन (सिमुलेशन)'], ['Complete — no images are produced', 'पूरा — कोई चित्र नहीं बनता']],
  mri: [['Safety check: no metal', 'सुरक्षा जाँच: कोई धातु नहीं'], ['Table moves into the tunnel', 'टेबल सुरंग में जाती है'], ['Scanning (simulation) — loud knocking is normal', 'स्कैन (सिमुलेशन) — तेज़ खटखट सामान्य है'], ['Complete — no images are produced', 'पूरा — कोई चित्र नहीं बनता']],
  usg: [['Gel applied', 'जेल लगाया गया'], ['Probe moves over the skin', 'प्रोब त्वचा पर चलता है'], ['Simulated pattern on screen — not a scan', 'स्क्रीन पर नकली पैटर्न — असली स्कैन नहीं'], ['Done', 'पूरा']],
  ecg: [['Electrodes placed', 'इलेक्ट्रोड लगाए गए'], ['Recording demo signal', 'डेमो सिग्नल रिकॉर्ड'], ['Done — a doctor reads real ECGs', 'पूरा — असली ईसीजी डॉक्टर पढ़ते हैं']],
  monitor: [['Sensors connected', 'सेंसर जुड़े'], ['Showing demo values', 'डेमो मान दिख रहे हैं'], ['Done', 'पूरा']],
  bed: [['Backrest rising', 'पीठ का हिस्सा ऊपर'], ['Sitting position', 'बैठने की स्थिति'], ['Back to flat', 'वापस सीधा']],
};
