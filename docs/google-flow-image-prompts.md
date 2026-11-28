# Maarkbh — Google Flow Image Generation Playbook

دليل توليد صور مركبة في Google Flow. الـ Prompts بالإنجليزي (Flow بيفهمه أدق)، والشرح بالعربي.

**طريقة الاستخدام:**
1. ابعت **Master Brief** مرة واحدة في بداية الـ Project (أو حطه كـ style/system reference).
2. ارفع **Reference Images** من `public/assets` (انظر قسم 4).
3. لكل صورة ابعت Scene Prompt يبدأ بـ `Follow the Maarkbh Master Brief.`
4. اطلب 2–4 variations، وراجع **Checklist** (قسم 6) قبل الاعتماد.

---

## 1) Master Brief (ثابت لكل الصور)

```
You are the art director and image generator for "Maarkbh" (مركبة), a Saudi car-rental SaaS platform that connects car-rental offices with renters. Generate images that are strictly on-brand and on-business, following every rule below.

# BRAND
- Name: Maarkbh / مركبة. Spirit: "Rent a car, simply. Anytime, from your phone."
- Positioning: modern, trustworthy, tech-forward Saudi mobility platform. Not a luxury dealer, not a taxi app. Feels like a smart, clean, premium-but-approachable fintech/mobility product.
- Audience: Saudi and resident renters (mobile-first), Saudi car-rental office owners (10-80 cars), front-desk staff and fleet coordinators.
- Mood: confident, calm, clean, optimistic, futuristic-but-grounded. Warm human moments, not cold tech.

# COLOR PALETTE (accents, lighting, environment tones)
- Midnight #180D44 (deep backgrounds, night scenes)
- Navy #1C2C63 (secondary dark)
- Mint/Teal #69DAD1 (primary accent, glow, highlights)
- Blue #4171E2 (primary action color, sky/glass tones)
- Violet #7F43DD (rare accent, gradients, dusk light)
- Neutrals: pure white, soft off-white #F7F9FC, cool grays.
Gradients allowed: Mint -> Blue, Blue -> Violet, Midnight -> Navy. Keep a clear dominant: dark Midnight/Navy scenes with Mint/Blue light accents, OR bright white/light scenes with Mint/Blue accents.

# VISUAL STYLE
- Photorealistic, cinematic, high-end commercial photography, shallow depth of field, soft natural or studio light, clean composition, generous negative space for UI/text overlay.
- Subtle glassmorphism and soft glow only for UI/tech overlays (map pins, GPS rings, shield/lock icons) in Mint/Blue.
- 3D icons: soft frosted-glass material, rounded shapes, mint+blue+violet tints (match existing brand 3D icons: glass padlock, AI orb).
- Never cluttered. One clear subject per image.

# PRODUCT CONTEXT
- Fleet cars: Toyota Camry, Hyundai Elantra, Hyundai Sonata, Kia Sportage, Nissan Patrol, Mazda CX-5. Mostly 2023-2025, clean, modern, mid-range rental cars (economy, sedan, SUV, family SUV). Colors: white, silver, graphite, black, deep blue. Always clean, no damage.
- Features that images may illustrate: self-service booking 24/7 from the phone, live GPS tracking and geofencing, KYC (OTP + ID/license verification), digital Tajeer-compliant contract, pickup/return handover with car inspection (photos, odometer, fuel, damage sketch), deposit authorization hold, late-return alerts, fleet dashboard, 5 smart KPIs, maintenance, delivery to address.
- Payments: Mada, Visa, Apple Pay. Currency: Saudi Riyal.

# SAUDI CONTEXT (accurate and respectful)
- Settings: Riyadh (Kingdom Centre, Al Faisaliah, KAFD, King Fahd Road), Jeddah (Corniche, Red Sea), AlUla, Diriyah, desert dunes and mountains, modern airports, malls, office streets.
- Cars are left-hand-drive, driving on the right side of the road. Saudi-style plates only blurred or non-readable.
- People: Saudi men in white thobe + white/red shemagh or ghutra; Saudi women in modest black or neutral abaya; also resident expats in smart-casual clothes; office staff in smart business attire. Natural, friendly, diverse. Everyone modest and professional.
- Rental office staff: polite, smiling, holding a tablet or phone, handing over keys.
- Architecture: modern Saudi urban style, clean streets, palm trees, warm daylight or blue-hour dusk.

# HARD RULES (NEVER)
- No text, letters, numbers, logos or watermarks inside the image (Arabic renders incorrectly). Leave clean space; text/logo are added later in design. Screens on phones/dashboards show abstract UI blocks, maps and shapes only.
- No competitor logos or names (Dynamic, RentSyst, Booqable, Wialon, Careem, Uber, Lumi, Yelo, etc.).
- No prominent real brand logos on cars; badges small, blurred or neutral.
- No alcohol, no immodest clothing, no decorative religious symbols, no political/sensitive content, no weapons.
- No distorted wheels, warped proportions, extra mirrors, duplicated doors, melted plates, uncanny faces, bad hands.
- No cartoon/clip-art unless requested. No neon cyberpunk. No cluttered HUD overlays.
- Do not invent a Maarkbh logo. The logo is added in post-production.

# OUTPUT SPEC
- Aspect ratios: 16:9 web hero/banners, 9:16 mobile/stories, 1:1 social, 4:3 cards, 4:5 feed ads. State ratio per request.
- Sharp subject, clean edges (for cutouts: isolated subject on plain flat background).
- Return 2-4 variations per request, differing in angle and lighting, same brand rules.
```

## 2) Negative Prompt

```
text, letters, numbers, Arabic text, watermark, logo, brand names, competitor logos, readable license plate, distorted car, deformed wheels, extra limbs, bad hands, blurry, low resolution, cartoon, clip art, cyberpunk neon, cluttered background, oversaturated, harsh shadows, alcohol, immodest clothing, damaged or dirty car, right-hand-drive car, snow, European/American street signs
```

## 3) Core Scene Library (مشاهد أساسية)

كل Prompt يبدأ بـ `Follow the Maarkbh Master Brief.`

**A. Hero (16:9)**
```
Follow the Maarkbh Master Brief. A graphite Nissan Patrol 2024 parked on a Saudi desert road at blue-hour dusk, soft Midnight-to-Violet sky, subtle Mint rim light on the car body, mountains in the distance, empty space on the left third for headline text. Cinematic, photorealistic, 16:9.
```
**B. Cutout سيارة معزولة (1:1)**
```
Follow the Maarkbh Master Brief. Isolated [Toyota Camry / Kia Sportage / Nissan Patrol / Hyundai Elantra / Hyundai Sonata / Mazda CX-5] 2024 in [white / graphite / deep blue], three-quarter front view, studio lighting, clean flat light-gray background, soft ground shadow, sharp edges for background removal, no text or plate characters.
```
**C. Night campaign (16:9)**
```
Follow the Maarkbh Master Brief. A black Mazda CX-5 on a wet Riyadh street at night, reflections of Midnight blue and Mint light on the asphalt, subtle Violet glow from the skyline, cinematic, minimal, empty space on the right. 16:9.
```

---

## 4) Reference Images (ارفعها مع الـ Brief)

من `maarkbh-ui/public/assets/`:

| الملف | الغرض |
|-------|-------|
| `hero-future-car.jpg` / `hero-future-car-cutout.png` | ستايل الـ Hero والإضاءة |
| `saudi-night-mountains-suv.png`, `nissan-patrol-night-suv.png`, `patrol-night-mountains.png` | مشاهد ليلية/جبلية سعودية |
| `saudi-desert-car.png`, `hero-mountain-suvs.webp` | مشاهد صحراء/طبيعة |
| `hero-car-office.webp`, `hero-office-interior.jpg`, `hero-serene-interior.jpg` | مشاهد المكتب والداخل |
| `icon-glass-padlock.png`, `icon-glass-padlock-vision.png`, `icon-ai-orb.png` | ستايل أيقونات 3D الزجاجية |
| `logo-symbol-*.png` | للتحكم في الألوان فقط (لا تولّد لوجو) |

---

## 5) Campaign Packs

### 5.1 Landing B2B — لمكاتب التأجير

**الرسالة:** حوّل مكتبك من واتساب وورق إلى نظام سحابي بـ GPS مدمج، 5 KPIs ذكية، وترحيل بيانات مجاني. **النبرة:** احترافية، تثق في المالك، تقلل الخوف من التغيير.

**B2B-1: Hero مالك المكتب (16:9)**
```
Follow the Maarkbh Master Brief. A confident Saudi car-rental office owner in white thobe and ghutra stands in his modern showroom with three clean cars (white Camry, silver Elantra, graphite Sportage) behind him, holding a tablet that shows an abstract fleet map in Blue and Mint (no text). Bright, airy, white interior with Navy accents, large windows with Riyadh daylight, empty space on the right for headline. 16:9.
```
**B2B-2: ألم الورق والواتساب → الحل (16:9, Split)**
```
Follow the Maarkbh Master Brief. Split composition. Left half: a cluttered desk with paper files, an old desktop monitor and a phone with scattered chat bubbles, desaturated gray tones. Right half: the same desk transformed into a clean modern desk with a laptop and phone showing abstract dashboard cards in Mint and Blue, bright and organized. Subtle diagonal divider with a soft Mint glow. No text. 16:9.
```
**B2B-3: GPS مدمج (16:9)**
```
Follow the Maarkbh Master Brief. A fleet coordinator in smart business attire watches a large wall display showing an abstract live map with glowing Mint car markers and a Violet geofence circle, dim Navy control room, soft Blue ambient light, calm focus. No readable text. 16:9.
```
**B2B-4: لوحة KPIs (16:9)**
```
Follow the Maarkbh Master Brief. Close-up of a laptop on a light desk showing a minimal dashboard with five large abstract KPI cards (rounded, Mint and Blue accents, no readable text), a coffee cup and a car key beside it, shallow depth of field, soft window light. 16:9.
```
**B2B-5: ترحيل مجاني / أمان البيانات (1:1, 3D)**
```
Follow the Maarkbh Master Brief. A frosted-glass 3D cloud with a small shield and a sliding arrow, soft Mint to Blue gradient with Violet edge highlight, floating on an off-white background, rounded smooth shapes, soft shadow, no text. 1:1, isolated for cutout.
```
**B2B-6: الموظف على الجوال (9:16)**
```
Follow the Maarkbh Master Brief. A Saudi front-desk employee in smart business attire stands in a rental lot using a smartphone to confirm a handover, a white Toyota Camry behind, bright daylight, friendly focused expression, space at top for text. 9:16.
```
**B2B-7: فروع متعددة (16:9)**
```
Follow the Maarkbh Master Brief. Aerial composition of three rental branch locations in a Saudi city connected by thin glowing Mint and Blue lines over a clean muted map-like cityscape, small cars at each branch, Midnight background, minimal elegant, no text. 16:9.
```
**B2B-8: تسليم واستلام بالفحص (4:3)**
```
Follow the Maarkbh Master Brief. Employee and customer walk around a white Kia Sportage inspecting it together, employee holds a tablet showing an abstract car outline with marked points in Mint (no text), warm daylight, trust and transparency mood. 4:3.
```

### 5.2 Landing B2C — للعملاء (مستأجرين)

**الرسالة:** احجز سيارتك من جوالك في دقائق، 24/7، بدون لف على المكاتب، وتتبّع ودفع آمن. **النبرة:** بسيطة، دافئة، سريعة.

**B2C-1: Hero (16:9)**
```
Follow the Maarkbh Master Brief. A young Saudi woman in a modest black abaya and a young Saudi man in white thobe walk toward a white Hyundai Elantra in a clean Riyadh mall parking at golden hour, she looks at her phone showing an abstract map with a Mint pin (no text), relaxed smiles, empty space on the left. 16:9.
```
**B2C-2: البحث والمقارنة (9:16)**
```
Follow the Maarkbh Master Brief. Over-the-shoulder shot of a person holding a smartphone showing abstract car cards with rounded images (no readable text), a blurred modern Riyadh cafe behind, soft natural light, Mint and Blue accent reflections. 9:16.
```
**B2C-3: الدفع الآمن (1:1)**
```
Follow the Maarkbh Master Brief. Hand holding a phone with an abstract payment confirmation screen (Mint check circle, no text) next to a car key on a white table, soft studio light, subtle Blue and Violet bokeh background. 1:1.
```
**B2C-4: هوية ورخصة / KYC (1:1, 3D)**
```
Follow the Maarkbh Master Brief. A frosted-glass 3D ID card with a small checkmark badge and a phone silhouette, soft Mint and Blue glow with a Violet highlight, off-white background, rounded shapes, no text. 1:1, isolated for cutout.
```
**B2C-5: التوصيل للعنوان (16:9)**
```
Follow the Maarkbh Master Brief. A rental-office driver in a neat uniform hands the key of a silver Hyundai Sonata to a Saudi woman in modest abaya at a villa driveway, palm trees and warm daylight, friendly mood. 16:9.
```
**B2C-6: عائلة ورحلة (16:9)**
```
Follow the Maarkbh Master Brief. A Saudi family loads luggage into a white Kia Sportage at the start of a road trip, AlUla sandstone mountains behind, golden morning light, joyful and calm. 16:9.
```
**B2C-7: مطار (16:9)**
```
Follow the Maarkbh Master Brief. A traveler in smart-casual clothing walks out of a modern Saudi airport arrivals hall toward a graphite Toyota Camry, checks a phone with an abstract map (no text), blue-hour light, Navy and Mint accents. 16:9.
```
**B2C-8: سيارة عائلية SUV (4:3)**
```
Follow the Maarkbh Master Brief. Front three-quarter view of a deep blue Nissan Patrol 2024 on a clean Jeddah Corniche road at sunset, Red Sea in the background, warm light with a soft Violet sky. 4:3.
```
**B2C-9: عميل شركات (16:9)**
```
Follow the Maarkbh Master Brief. Two business professionals in smart attire, a Saudi man in white thobe and a woman in modest business wear, step out of a black Hyundai Sonata in front of a modern KAFD office tower, bright morning light, confident mood. 16:9.
```

### 5.3 Social Ads

**Instagram/TikTok Stories (9:16)**
```
Follow the Maarkbh Master Brief. Bold single-subject ad visual: a white Toyota Camry in a clean Riyadh street at dusk with a large soft Mint glow ring on the ground around the car like a location marker, Midnight-to-Violet sky, top 25% empty for a headline, bottom 20% empty for a CTA button. No text. 9:16.
```
**Feed ad (4:5)**
```
Follow the Maarkbh Master Brief. A smiling Saudi man in white thobe holds up a phone toward camera with a car key in the other hand, a white Kia Sportage behind him, bright daylight, Mint and Blue accent in the background wall, space at the top for headline. 4:5.
```
**Square ad (1:1) — السرعة**
```
Follow the Maarkbh Master Brief. Minimal composition: a car key with a small Mint glow floating above an outstretched palm on a soft Blue gradient background, rounded modern feel, no text. 1:1.
```
**Twitter/X & LinkedIn banner (16:9)**
```
Follow the Maarkbh Master Brief. Wide cinematic skyline of Riyadh at blue hour with a slim line of cars on a highway leaving soft Mint light trails, Midnight and Navy sky with Violet glow near horizon, wide empty space on the left for headline. 16:9.
```
**LinkedIn B2B ad (1:1)**
```
Follow the Maarkbh Master Brief. A tidy row of five clean rental cars (white, silver, graphite, black, deep blue) viewed from the side in a modern lot, thin Mint line connecting them like a network, light gray studio floor, soft shadows, no text. 1:1.
```
**Snapchat / Reels (9:16) — السرعة**
```
Follow the Maarkbh Master Brief. Dynamic low angle of a white Hyundai Elantra driving on a Saudi highway at golden hour, subtle motion blur on the road, background sharp, Mint tail-light streak, top and bottom space for overlays. 9:16.
```

### 5.4 App Store / Google Play Screenshots

**القاعدة:** Flow يولّد **الخلفيات والـ Hero visuals فقط**. شاشات التطبيق نفسها تُركَّب من الـ Figma/screenshots الحقيقية، والعناوين العربية تُضاف في التصميم.

**Store background — فاتح (9:16 أو 1290×2796)**
```
Follow the Maarkbh Master Brief. Clean abstract background for an app store screenshot: soft off-white to light Mint gradient with large blurred Blue and Violet circles at the corners, subtle faint road-line curves, ample empty center for a phone mockup and headline. No text, no objects. 9:16.
```
**Store background — داكن**
```
Follow the Maarkbh Master Brief. Abstract Midnight-to-Navy gradient background with a soft Mint glow at the bottom and a faint Violet haze at the top, subtle fine curved route lines, empty center for phone mockup and headline. No text. 9:16.
```
**Store hero + سيارة (9:16)**
```
Follow the Maarkbh Master Brief. Lower third of the frame: a white Nissan Patrol 2024 front three-quarter on a clean Saudi road at dusk with soft Mint rim light, upper two-thirds: smooth Midnight-to-Violet sky left empty for headline and phone mockup. No text. 9:16.
```
**شرائح مقترحة لكل Screenshot:**

| # | الشاشة | الخلفية المقترحة | العنوان (يضاف يدوياً) |
|---|--------|------------------|----------------------|
| 1 | البحث | Store bg فاتح | ابحث وقارن في ثوانٍ |
| 2 | تفاصيل السيارة | Store hero + سيارة | اختر سيارتك بثقة |
| 3 | التحقق | Store bg فاتح + أيقونة 3D | تحقق سريع وآمن |
| 4 | الدفع | Store bg داكن | ادفع بمدى أو Apple Pay |
| 5 | التتبع | Store bg داكن | تابع رحلتك لحظة بلحظة |
| 6 | التوصيل | Store hero | نوصّلها لباب بيتك |

---

## 6) Quality Checklist (قبل اعتماد أي صورة)

- [ ] لا نص ولا أرقام ولا لوجو داخل الصورة
- [ ] اللوحة غير مقروءة أو غير مرئية
- [ ] سيارة Left-hand-drive وتسير يمين الطريق
- [ ] العجلات والأبواب والمرايا سليمة بدون تشوّه
- [ ] اللبس محتشم ومهني، لا كحول
- [ ] الألوان قريبة من `#69DAD1 / #4171E2 / #180D44 / #1C2C63 / #7F43DD`
- [ ] مساحة فارغة كافية للعنوان والـ CTA
- [ ] لا شعارات منافسين
- [ ] السيارة من موديلات الـ Fleet الفعلية
- [ ] اليدين والوجوه طبيعية

## 7) Post-production

- اللوجو من `public/assets/logo-*.png` يُضاف في Figma/Photoshop، لا يُولَّد.
- الخط للعناوين: **Madani Arabic** (Bold / Semi-Bold).
- Cutouts: مرّرها على Remove Background بعد التوليد.
- Upscale للصور المستخدمة في الـ Hero (≥ 2560px عرض).

---

## 8) Hero B2B Pack — تفصيل Hero صفحة `/b2b` لأصول منفصلة

**ملاحظة نسب:** Flow يدعم فقط 16:9 و1:1 و9:16 و4:3 و3:4 (النسبة 3:2 غير مدعومة). السيارة تتولّد 16:9 والقص بيتم بعدها ويتظبط على نسبة الـ Hero.

**الفكرة:** Flow بيولّد **أصول** (صور وفيديو) فقط. الصفحة نفسها (الكروت، الأرقام، العناوين، الكلمة الشبحية) كود في `app/b2b/page.tsx`. لا تطلب منه تصميم الصفحة كاملة ولا نصوص عربي داخل الصورة.

**المرجع:** صورة Dribbble (سيارة زرقاء + كروت زجاجية + أرقام). تُستخدم **مرجع ستايل وإضاءة وتكوين فقط**. ممنوع نسخ: موديل السيارة / شعار BMW / كلمة BLUEBIRD / شعار الطائر / الوجوه.

ابدأ كل Prompt بجملة المرجع:
```
Use the attached image only as a style and lighting reference. Do not copy its car model, logos, text or faces.
```

### جدول الأصول → أماكنها في الكود

| الأصل | اسم الملف | يُستخدم في | المقاس |
|-------|-----------|------------|--------|
| السيارة (Cutout شفاف) | `hero-future-car-cutout.png` | الـ Hero، `app/b2b/page.tsx` | تتولّد 16:9، وبعد القص تتظبط على 758:505 |
| أيقونة AI Orb | `icon-ai-orb.png` | تاب كارت "Integrated AI Agent" | 1:1، 256px+ شفاف |
| قفل زجاجي | `icon-glass-padlock.png` | كارت "أمان متكامل" | 1:1 شفاف |
| 3 وجوه | `avatar-1.jpg` … `avatar-3.jpg` | Pill "مكاتب نشطة" | 1:1، 256px+ |
| خلفية المشهد (اختياري) | `hero-bg-plate.jpg` | خلفية الـ Hero | 16:9، 2560px |
| فيديو Hero (اختياري) | `hero-loop.mp4` + `hero-loop-poster.jpg` | خلفية متحركة | 1920×1080، < 4MB |

### 8.1 السيارة — للقص (الأهم)
```
Use the attached image only as a style and lighting reference. Do not copy its car model, logos, text or faces.
Photorealistic futuristic electric sports sedan, unbranded (no logos or badges), glossy deep blue paint (#4171E2 to #1C2C63) with a thin glowing Mint (#69DAD1) LED headlight signature, front three-quarter view slightly from below, shot on a pure seamless white studio background with soft ground shadow, sharp edges, nothing cropped, entire car including all four wheels visible, car centered, occupying about 60% of the frame width with generous empty white margins on all sides. No text, no reflections of text, no plate characters. 16:9 aspect ratio, high resolution.
```
> الخلفية البيضاء الساده شرط علشان القص يطلع نضيف. السيارة الزرقاء الغامقة أسهل في الفصل من البيضاء.

### 8.2 خلفية المشهد (Plate)
```
Moody atmospheric empty background, soft fog and volumetric haze, color grade of deep Midnight #180D44 and Navy #1C2C63 fading to teal-blue #4171E2, faint Mint rim light on the left, smooth gradient floor with subtle reflection, large empty center area, no objects, no cars, no text. 16:9, cinematic, ultra clean.
```

### 8.3 قفل زجاجي 3D
```
Use the attached image only as a style reference. 3D frosted glass padlock with a tiny checkmark inside, soft Blue and Violet inner glow, rounded smooth shapes, centered on a pure white background, soft shadow, no text. 1:1.
```

### 8.4 AI Orb 3D
```
3D glossy glass orb with a swirling Blue and Mint liquid core, soft Violet highlight, floating on a pure white background, soft shadow, no text. 1:1.
```

### 8.5 وجوه Active Users (3 بورتريهات)
```
Close-up friendly portrait of a [Saudi man in white ghutra / Saudi woman in modest black hijab / Saudi businessman in smart attire], natural smile, soft studio light, plain light-gray background, square crop, photorealistic. 1:1.
```

### 8.6 فيديو الـ Hero (Loop)
**الخطوات:** Frames to Video، حط صورة السيارة المعتمدة على الخلفية كـ **First frame** وكـ **Last frame** علشان الفيديو يعمل Loop.
```
Locked-off camera, no camera movement. The car stays still on a foggy dark blue studio floor. Slow drifting fog and a soft Mint light sweep gliding across the car body once, headlight signature gently pulses, subtle reflection movement on the glossy paint. Cinematic, calm, seamless loop, no text, no logos. 8 seconds, 16:9.
```
لو الكاميرا أو السيارة اتحركت، أضف:
```
The car must remain perfectly stationary and in the exact same position and scale as the first frame.
```
بعد التنزيل: 1920×1080، MP4/WebM أقل من 4MB، ومعاه Poster ثابت (`hero-loop-poster.jpg`).

### 8.7 ترتيب التنفيذ
1. السيارة (8.1) ثم الخلفية (8.2).
2. الـ orb والوجوه (8.4 و8.5).
3. الفيديو (8.6) آخر حاجة، من نفس صورة السيارة المعتمدة.
4. حط الملفات في `maarkbh-ui/public/assets/` بالأسماء اللي في الجدول، وبعدها Cutout السيارة وضبط المقاس في الكود.

### 8.8 تنبيهات
- لا نص ولا لوجو داخل أي صورة. الكلمة الشبحية "MAARKBH/مركبة" والأرقام والعناوين كلها كود.
- السيارة بدون شعار أو badge (تفادي مشاكل العلامات التجارية).
- ألوان البراند: `#69DAD1` Mint، `#4171E2` Blue، `#180D44` Midnight، `#1C2C63` Navy، `#7F43DD` Violet.

### 8.9 فيديو: 3 سيارات إيجار شائعة تدخل المشهد

**السيارات (الأكثر طلباً في التأجير بالسعودية):** Hyundai Accent، Hyundai Elantra، Kia Pegas (بيجاس).

**الطريقة:** Ingredients to Video، ارفع صورة لكل سيارة (من الخطوة 1) كـ Ingredients مع صورة الخلفية (8.2) كمشهد، وبعدها الـ Prompt (الخطوة 2). لو الـ 3 سيارات في لقطة واحدة طلعت مشوّهة، ولّد كل سيارة في فيديو منفصل (نفس الكاميرا والخلفية) وركّبهم في المونتاج.

**1) صور السيارات (Ingredients)** — واحدة لكل سيارة:
```
Photorealistic [white Hyundai Accent 2024 sedan / silver Hyundai Elantra 2024 sedan / graphite Kia Pegas 2024 sedan], front three-quarter view, clean and new, no visible manufacturer badges or logos, license plate blurred and unreadable, shot on a pure seamless white studio background with soft ground shadow, entire car visible, sharp edges. No text. 16:9.
```

**2) Prompt الفيديو**
```
Locked-off wide camera, no camera movement, low angle, empty foggy dark Midnight-blue studio road with a faint Mint rim light. Three cars drive in one after another from the left side of the frame at a calm speed and come to a smooth stop in a staggered row at the center: first the white Hyundai Accent, then the silver Hyundai Elantra, then the graphite Kia Pegas, each separated by about two seconds. Headlights glow softly, subtle reflections on the glossy road, light haze drifting. Cars keep their exact shape, color and proportions. No people, no text, no logos, no readable plates. Cinematic, calm, premium. 8 seconds, 16:9.
```
لو السيارات اتشوّهت أو اتغير شكلها، أضف:
```
Keep each car identical to its reference image throughout the entire video.
```

**3) بعد التوليد**
- لو الفيديو للـ Hero: اقطع آخر ثانيتين (السيارات واقفة) كـ Poster ثابت.
- 1920×1080، MP4/WebM أقل من 4MB.
- الكاميرا ثابتة علشان النصوص والكروت فوقه تفضل مظبوطة.
