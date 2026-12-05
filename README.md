<div align="center">

# AccessCare

**Bridging distances. Connecting care.**

**Live demo:** https://accesscare-azure.vercel.app

*No sign-up needed. Click "Explore demo" and pick a role.*

</div>

> **This is a hackathon demo.** Every person, hospital, transport provider, phone number and figure in it is fictional and labelled as such. Patient data never leaves your browser. Please don't enter real patient data.

---

## The problem

When a village health worker refers a patient to a specialist in a district hospital, the hard part often starts *after* the referral is written. The patient and family have to work out:

- **Where** exactly to go, and whether the hospital has accepted the referral
- **When** the appointment is, and what to do if it changes
- **How** to get there: who drives, what time to leave, and whether a wheelchair vehicle is available

That information sits with different people: the health worker, the hospital desk and the transport provider. Usually nobody joins it up, and the patient carries the uncertainty.

## The idea

AccessCare puts all three on **one connected journey**. A referral turns into a confirmed appointment, and that appointment turns into a planned ride. Each person only sees what they need, and everyone is notified when something changes.

```
Health worker ──► Hospital ──► Patient ──► Transport provider
  refers          accepts &      sees        accepts the ride,
  the patient     confirms a     Where /     departure time is
                  time slot      When / How  worked out for them
                         ▲                       │
                         └──── CareLink keeps ◄──┘
                               them in sync
```

## What makes it different

| | |
|---|---|
| 🔗 **CareLink** | Referral, appointment and transport are linked. If the hospital reschedules, the ride is flagged for reconfirmation and its departure time is recalculated. If the appointment is cancelled, the ride is cancelled too, and everyone is told. |
| 🎫 **Journey Pass** | One printable pass with the appointment, the ride and a QR reference to show at reception. It still works offline once saved. |
| 🏥 **3D Hospital Explorer** | Walk through an illustrative hospital *before* the visit. Glowing arrows lead to your department, a step-free route is available for wheelchair users, staff give directions, and you can see what an X-ray, CT, MRI or ultrasound room looks like. |
| 🤖 **CareBot** | A help assistant on every page, in English and Hindi, with voice input and read-aloud. It answers "Where is my referral?", "How do I book a ride?" or "मुझे अस्पताल कैसे जाना है?" using only the data you're allowed to see. It never gives medical advice, and it points emergencies to 112. |
| 👪 **Six roles, right-sized views** | Patient, caregiver (only with the patient's permission), health worker, hospital, transport provider and admin. A transport driver, for example, never sees medical details. |
| ♿ **Built for rural users** | Hindi and English, simple-language mode, large text, high contrast, read-aloud, voice navigation, low-bandwidth mode and a 2D map fallback. |

## Try it in 3 minutes

**Option A: the guided tour.** Open the [live demo](https://accesscare-azure.vercel.app) and click **Experience AccessCare**. An 11-step guide takes you through every role: health worker → hospital → patient → transport → Journey Pass → analytics.

**Option B: explore on your own.**

1. Click **Explore demo**, choose **Patient** and pick **Gopal Singh**. He has referrals, an appointment and a ride.
2. The home screen answers **Where / When / How**.
3. Click **Ask CareBot** (bottom-right) and try:
   - *What is the status of my referral?*
   - *How do I get to the hospital?*
   - *Take me to the radiology department.* CareBot marks the room in 3D and asks before starting the route.
   - *Explain what an MRI scanner does.*
4. Open **3D Hospital Explorer**. Walk with W A S D (or the on-screen stick on a phone), press **E** near staff or equipment, press **T** for a guided tour, and use the graphics menu to change quality.
5. Switch to **Admin** to see analytics computed from the demo records.

> Tip: **Reset demo** in the sidebar restores the original data at any time.

## Built with

- **Vite + TypeScript**, plain DOM: no UI framework, so it's fast on slow phones
- **three.js** for the 3D explorer. It loads only when opened, and everything is generated in code (no downloaded 3D models).
- **localStorage** as the demo database, so there's no server and no account
- **Vercel** hosting, with security headers set in `vercel.json`

## Honest limitations

- It's a **demo**: there's no real login, backend, SMS or email, and permissions are enforced only in the browser. A real deployment needs server-side security (see [Privacy and security](#privacy-and-security)).
- Distances, travel times and costs are **illustrative estimates**.
- The 3D hospital is a **generic model**, not the layout of any real hospital.
- CareBot is a **rule-based demo assistant, not AI**. It understands a fixed set of topics. No AI service or API key is connected.

---

## For developers

1. [Quick start](#quick-start)
2. [Demo script (5 minutes)](#demo-script-5-minutes)
3. [Features](#features)
4. [3D Hospital Explorer](#3d-hospital-explorer)
5. [CareBot assistant](#carebot-assistant)
6. [Architecture](#architecture)
7. [Data model](#data-model)
8. [CareLink rules](#carelink-rules)
9. [Accessibility](#accessibility)
10. [Privacy and security](#privacy-and-security)
11. [Deployment](#deployment)
12. [Testing](#testing)
13. [Known limitations](#known-limitations)

## Quick start

Requirements: Node.js 18 or newer.

```bash
npm install
npm run dev            # http://localhost:5173
npm run build          # type-check + production build into dist/
npm run preview        # serve dist/
npm run build:single   # one self-contained HTML file in dist-single/
```

No environment variables are needed for demo mode. `.env.example` lists placeholders for a future real auth and database provider.

## Demo script (5 minutes)

1. Open the landing page and click **Experience AccessCare**. An 11-step guide panel appears.
2. **Health worker (Meena):** create a referral for Sunita Devi to Cardiology. CareLink suggests hospitals and explains why each was ranked.
3. **Hospital:** review and accept the referral, then confirm an appointment slot. Double-booking within 3 hours is refused.
4. **Patient (Sunita):** the home page now answers *Where / When / How*. Request transport.
5. **Transport provider:** accept the request. The departure time is computed automatically.
6. **Patient:** download the **Journey Pass** (works offline, opaque QR token, printable).
7. **Patient:** click **Explore your hospital** to open the 3D explorer with Cardiology highlighted and a route drawn.
8. **Admin:** open analytics. Every number is computed from the demo records.
9. Try a reschedule by the hospital: the transport is flagged **needs reconfirmation**. A cancellation cascades to the transport.
10. **Reset demo** (sidebar or sign-in page) restores the original data.

## Features

| Area | What it does |
|---|---|
| Landing | Hero journey illustration, how it works, features, roles, interactive example journey, FAQ, About, Contact (stored locally only), Privacy |
| Auth | Sign in, sign up and forgot password with validation, strength meter and show/hide. With no provider configured these screens say so and route to a labelled **demo role picker**. Registration can only create patients (no privilege escalation). |
| Roles | Patient, caregiver, health worker, hospital, transport provider, admin, each with its own dashboard and navigation |
| Referrals | 9 status stages with an animated timeline, request-info loop, printable summary |
| Hospital finder | Filters (department, distance, availability, type, wheelchair access), card and illustrative map views |
| Appointments | Hospital approval, reschedule proposals, cancellation, conflict prevention, slot management |
| Transport hub | Request-and-confirm (not ride-hailing), alternatives when declined, provider availability, clear emergency disclaimer pointing to 112 |
| CareLink | Links referral, appointment and transport (see rules below) |
| Journey Pass | Printable, downloadable as a standalone offline HTML file, opaque QR token |
| Caregivers | Scoped permissions (appointments, transport, reminders, referrals, preparation), revocable by the patient |
| Notifications | In-app centre with filters; SMS and email are shown as *Not configured* |
| Admin analytics | KPIs, funnel, weekly trend, villages, bottlenecks; table view, CSV export and printable summary |
| Guided demo | 11-step "Experience AccessCare" walkthrough and a Reset Demo button |

## 3D Hospital Explorer

Route: `#/app/explorer/<hospitalId>/<departmentId>`. Opened from a confirmed appointment ("Explore your hospital"), from the hospital finder, or from the sidebar.

The hospital is an **illustrative virtual model**. It is not the layout of any real hospital, and the explorer says so on its loading screen, intro card, facade sign and a permanent banner.

**Building:** two storeys at real-world scale (3.0 m suspended ceilings, 4.2 m floor-to-floor), entrance plinth with three steps and a handrailed ramp, drop-off canopy, parking with accessible bays, reception and registration, waiting lounge, OPD and specialist clinics with consultation cubicles, laboratory, a radiology wing (X-ray, ultrasound, CT and MRI rooms with control areas), pharmacy, cafeteria, accessible washrooms, elevator, stairs, landscaping and a gradient sky.

**Realism:** physically based materials made procedurally in code: veined marble in public areas, sheet vinyl in clinical areas, tiled washrooms, painted walls with a bump map, brushed aluminium and steel, chrome, wood, quartz counters, fabric seating, and glass doors and window bands with mullions. Ceilings have tiles, recessed LED panels and air vents (instanced). Corridors have handrails and wall protection, doors have frames, kick plates and vision panels, and signs come in three types: hanging corridor signs, door-top signs and nameplates beside doors, all bilingual. Lighting combines sun and sky light, image-based reflections, soft shadows and, on High and Ultra, ambient occlusion (GTAO) and interior point lights.

**People:** original, procedurally built characters (no downloaded models) with jointed hips, knees, shoulders and elbows, a natural walk cycle (stride, knee flexion, arm swing, hip bob and torso twist), idle breathing and level of detail. Outfits include doctors' coats, nurses' scrubs, saree, salwar kameez, kurta and shirts. Visitors walk the corridors, slow down and step aside for you, and you cannot walk through them. Reception, pharmacy and three wayfinding staff stand at their posts and turn to face you.

**Medical equipment (educational simulation):** X-ray machine, ultrasound machine, CT scanner, MRI scanner, ECG carts, a patient monitor and an adjustable hospital bed. Press E near one for a plain English or Hindi explanation (what it does, what to expect, safety), then Start demo: the X-ray tube head descends with a light field, the CT cradle slides into the gantry while the rotor spins and thin red positioning guides show only during positioning, the MRI table slides into the bore with knocking sounds, the ultrasound screen shows a pattern labelled "Simulated pattern — not a scan", the ECG shows a demo signal and the bed raises its backrest. Consoles show the demo stage. No images or results are produced, nothing is presented as a real reading, and nothing explains how to operate the equipment. X-rays and magnetic fields are never drawn as visible beams.

**Controls**

| Input | Action |
|---|---|
| W A S D / arrow keys | Move |
| Mouse (click to lock), Esc to release | Look around; drag-to-look works where pointer lock is blocked |
| Shift | Run |
| E | Interact (help desk, staff, equipment, signs, elevator, stairs, accessibility points) |
| 1–6 or C | First person, third person, bird's-eye, isometric, floor plan, exterior orbit |
| N / T / M / F | CarePath navigation / guided tour / mini-map / fullscreen |
| Touch | Left joystick to move, drag to look, pinch to zoom, E and Run buttons |

**CarePath navigation:** choose a destination or search; glowing animated arrows on the floor, destination beacon and room highlight, distance and walking time, step-by-step directions, mini-map, step-free routing that avoids stairs, automatic recalculation when you leave the route, optional spoken directions.

**Interactions:** wayfinding staff who give simulated spoken directions to any destination with a "Guide me there" button, automatic sliding doors, a working elevator with a floor panel and chime, stairs, a hospital directory, department information with "Navigate here", accessibility information points, and a **simulated help-desk assistant** with scripted answers. It is labelled as not a real person and not medical advice.

**Guided tour:** 7 stops (arrival, reception, your department, waiting area, consultation room, pharmacy, going home) with English or Hindi narration through the browser's speech engine, and pause, resume, skip and exit controls.

**Performance and fallbacks:** three.js is loaded only when the explorer opens. All geometry and textures are generated in code and merged per material to keep draw calls low. Static geometry is merged per material, ceiling fixtures and route arrows are instanced, people use level of detail, and screens on equipment only redraw when you are close. Graphics can be set to Low, Medium, High, Ultra or Auto, and the frames-per-second reading sits next to the selector:

| Level | Resolution scale | Shadows | Extras |
|---|---|---|---|
| Low | 0.75× | off | fewer people, no small details |
| Medium | 1.25× | 1024 px | reflections, details |
| High | 1.5× | 2048 px soft | ambient occlusion, some interior lights |
| Ultra | 2× | 4096 px soft | ambient occlusion, all interior lights, farthest detail |

Auto starts at Low on phones and low-core devices (Medium otherwise) and steps down when the frame rate stays below about 28 fps. There is a loading progress bar, fullscreen, sound that is off by default (ventilation hum, footsteps, door whoosh, lift chime, an occasional PA chime, CT and MRI sounds during demos), and a **2D floor-plan fallback** that is used when low-bandwidth mode is on, WebGL is unavailable, or the WebGL context is lost.

## CareBot assistant

A floating CareBot button sits on every page, including the landing page and the 3D explorer. It opens a chat window with suggested questions, a typing indicator, Hindi and English (it replies in Hindi when you type in Devanagari), voice input where the browser supports speech recognition (with a notice that the browser's speech service may process the audio), read-aloud for every reply and an auto-read toggle, clear, expand and minimise, and loading and error states with a retry button.

**It is a knowledge-based demo, not AI.** No AI service is connected and no API key exists anywhere in the code; the window says so in its header. Answers come from rules in `src/carebot/brain.ts` and from the data the signed-in role is already allowed to see: patients see their own referrals, caregivers only what the patient granted, health workers their patients, hospitals their queue, and transport providers no referrals at all.

It can answer: referral status (by ID too), your next appointment and how booking works, your ride and how to book transport, how to download the Journey Pass, "how do I get to the hospital?" (date, time, pickup and pass in one answer), where a place is in the illustrative hospital, what a department or a piece of equipment does, and how to use the explorer and accessibility settings.

**Navigation needs your confirmation.** For "Take me to radiology" CareBot opens the explorer (or, if it is already open, sends the request to it), puts an orange marker on the room and asks "Start navigation?". The route only starts when you press Start navigation.

**Safety:** CareBot never diagnoses, suggests medicines, or reads reports or scans; it points you to your doctor or health worker. Emergency words (for example chest pain, unconscious, breathing problems, self-harm) get an immediate "call 112" reply with a call button and its source, the Ministry of Home Affairs page on the Emergency Response Support System: https://www.mha.gov.in/en/commoncontent/emergency-response-support-system-erss

**History:** only general questions and answers are kept in this browser (`accesscare.carebot.v1`, last 30). Anything containing personal details, such as referral IDs or appointment times, is shown but not saved. Clear removes the history.

**Connecting a real AI model later:** keep the key on the server. Add a Vercel serverless function (for example `api/carebot.ts`) that reads the key from a Vercel environment variable, applies the same safety rules and role checks on the server, and returns a reply; the frontend would call `/api/carebot` and never see the key. This is not included because no key is configured.

## Architecture

```
index.html            theme is applied before first paint
src/main.ts           routing, role guard, render loop, explorer mount, reveal animations, service worker
src/router.ts         hash router
src/store.ts          localStorage database, permissions, every workflow action (CareLink cascades live here)
src/carelink.ts       distance, travel time, departure time, cost estimate, hospital matching, provider assignment
src/seed.ts           fictional seed data (6 hospitals, 10 patients, 5 providers, ~24 historical referrals)
src/types.ts          data models
src/i18n.ts           English and Hindi dictionaries, simple-language overrides
src/a11y.ts           read-aloud, consent-gated voice navigation, display settings, keyboard shortcuts
src/ui/               icons, components, modal and toast, app shell and guide
src/views/            one module per screen
src/explorer/         layout.ts (plan and nav graph), world.ts (3D build and materials), people.ts (characters and walk cycle),
                      equipment.ts (3D equipment and demos), equip-text.ts (EN/HI explanations), explorer.ts (controls, HUD,
                      CarePath, tour, graphics levels, sound), fallback.ts (2D plan)
src/carebot/          brain.ts (rule-based answers, safety rules, role-scoped data), carebot.ts (floating chat UI, voice, read-aloud)
public/sw.js          offline cache (registered on https only)
```

- **Stack:** Vite 6, TypeScript (strict), plain DOM templates, three.js for the explorer, `qrcode` for the pass. No UI framework.
- **State:** one JSON document in `localStorage` (`accesscare.demo.db`) with a subscribe/emit store; other tabs sync through the `storage` event.
- **Events:** a single delegated listener dispatches `data-act`, `data-form`, `data-change` and `data-input` handlers.

## Data model

Defined in `src/types.ts`: `User`, `Role`, `Patient`, `Caregiver` (scoped permissions), `HealthWorker`, `Hospital`, `Department`, `Slot`, `Referral` (9 statuses), `Appointment`, `TransportProvider`, `TransportRequest`, `JourneyPass`, `AppNotification`, `ActivityLog`, `Reminder`, `Settings`, `Session`.

Referral statuses: `draft → submitted → under_review → accepted → appointment_requested → appointment_confirmed → transport_coordinated → visit_completed → follow_up_scheduled`. A hospital can also ask for more information while reviewing.

## CareLink rules

- **Departure time** = appointment time − estimated travel time − buffer, rounded down to 5 minutes.
- **Travel time** uses straight-line distance × a road factor of 1.35 and an assumed speed per vehicle category. These are illustrative constants, not measured data.
- **Reschedule:** the confirmed transport becomes *needs reconfirmation*, its departure is recalculated, and the patient, worker and provider are notified.
- **Cancellation:** the linked transport is cancelled and the referral returns to *accepted*.
- **Decline / no provider:** alternatives are offered (other providers or categories), and the patient, worker and admin are notified.

## Accessibility

English and Hindi throughout; large text; simple-language mode; high contrast; dark mode; reduced motion (also honours the OS setting); low-bandwidth mode; read-aloud; voice navigation that asks for consent first and records nothing; full keyboard support with visible focus; offline Journey Pass. The explorer adds step-free routing, an accessible 2D plan, spoken directions and large touch controls.

Emergency number shown in the app: **112**, India's Emergency Response Support System. Source: Ministry of Home Affairs, <https://www.mha.gov.in/en/commoncontent/emergency-response-support-system-erss>.

## Privacy and security

- Demo mode stores everything in the browser's `localStorage`. Nothing leaves the device. Reset Demo erases it.
- Passwords typed into the sign-in or sign-up forms are validated and then discarded; they are never stored.
- Transport providers see only the pickup point, timing and mobility needs, not clinical details.
- Caregivers see only the scopes the patient granted.
- **Permissions are enforced on the client only in this demo.** A production version must enforce the same rules on the server (for example with row-level security in the database) and must add real authentication, audit logging, encryption at rest and consent records.
- `vercel.json` sets security headers: `X-Content-Type-Options`, `Referrer-Policy`, and a `Permissions-Policy` that blocks camera and geolocation and limits the microphone to this site. A Content-Security-Policy is not set yet and should be added for production.

## Deployment

**Vercel:** live at https://accesscare-azure.vercel.app and redeployed automatically on every push to `main`. To deploy your own copy, import the repository; the included `vercel.json` sets the build command (`npm run build`) and output directory (`dist`). No environment variables are required for demo mode.

**Any static host:** run `npm run build` and upload `dist/`.

**Single file:** `npm run build:single` produces `dist-single/index.html`, which contains everything (including three.js) and can be opened directly or shared as one file.

## Testing

End-to-end checks were run with Playwright against the production build:

- Full guided journey (referral → acceptance → appointment → transport → provider confirmation → Journey Pass download → analytics), reschedule and cancellation cascades, persistence after reload, Hindi, dark mode, sign-up validation, every role's pages, and a mobile viewport: 24 of 24 checks passed with no console errors.
- 3D explorer: load, walking, collision, help-desk interaction, all six camera modes, floor change, graphics levels, search, the full 7-stop tour, exit, the low-bandwidth 2D fallback, and touch joystick, tour and plan on a phone viewport: all checks passed with no console errors.
- Explorer upgrade: wayfinding staff directions, equipment panels and demos for X-ray, CT, MRI and ultrasound, High and Ultra graphics with the FPS reading: passed with no console errors.
- CareBot: the example questions in English and Hindi, emergency and medical-advice refusals, answers for patient, caregiver, health worker and transport roles, the explorer highlight-then-confirm flow from outside and inside the explorer, history not storing personal details, and a phone viewport: passed with no console errors.

Run the type check with `npm run typecheck`.

## Known limitations

- Demo mode only: there is no real authentication, backend, SMS or email.
- Client-side permissions only (see above).
- Map positions, distances, travel times and costs are illustrative.
- The 3D hospital is a generic illustrative model built from procedural geometry and canvas textures; it does not use photogrammetry or compressed texture formats.
- Read-aloud and narration depend on the voices installed in the browser; Hindi voices may be missing on some devices.
- The explorer needs WebGL; without it, the 2D floor plan is shown instead.
- CareBot understands a fixed set of topics through keyword rules; unusual wording may get the "I don't know that yet" reply with suggestions.
- Voice input depends on the browser (for example Chrome and Edge); it is hidden where unsupported and blocked inside some embedded previews.
- Ambient occlusion and 4096 px shadows need a capable GPU; Auto mode steps down on slower devices.
