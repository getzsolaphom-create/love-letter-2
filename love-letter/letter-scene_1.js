/* =====================================================================
   ฉากจดหมาย (Letter) — ตรรกะเปิดจดหมายเดิม
   กรีบฝาซอง → จดหมายเลื่อนขึ้น → ขยายกลางจอ → พิมพ์ข้อความทีละตัว
   (ตัดของตกแต่งด้านข้างออกแล้ว, เพิ่มการเลื่อนตามข้อความที่พิมพ์)
   ต้องโหลด GSAP ก่อนไฟล์นี้
   ===================================================================== */
(function () {

document.addEventListener("DOMContentLoaded", () => {
    const btn = document.getElementById('openBtn');
    const layerFlap = document.getElementById('layerFlap');
    const layerLetter = document.getElementById('layerLetter');
    const noteBody = document.querySelector('.note-body');
    const noteAnchor = document.getElementById('noteAnchor');
    const envelopeShadow = document.querySelector('.envelope-shadow');
    const letterTextElem = document.getElementById('letterText');
    const openHint = document.getElementById('openHint');
    const uiControls = document.querySelector('.ui');

    // อ่านค่าตำแหน่งและขนาดของจดหมายจาก :root ใน letter-scene.css
    const cssValue = (name, fallback) =>
        getComputedStyle(document.documentElement).getPropertyValue(name).trim() || fallback;

    const letterLayout = {
        closed: {
            x: cssValue('--letter-closed-x', '50%'),
            y: cssValue('--letter-closed-y', '-15%'),
            width: cssValue('--letter-closed-width', '120%')
        },
        mid: {
            x: cssValue('--letter-mid-x', '50%'),
            y: cssValue('--letter-mid-y', '-15%'),
            width: cssValue('--letter-mid-width', '120%')
        },
        open: {
            x: cssValue('--letter-open-x', '50%'),
            y: cssValue('--letter-open-y', '-69%'),
            width: cssValue('--letter-open-width', '396px')
        }
    };

    if (!btn || !layerFlap || !layerLetter) {
        console.error("ไม่พบ Element สำคัญสำหรับเล่น Animation จดหมาย");
        return;
    }

    // ข้อความจดหมาย
    const fullMessage = "Happy 4-month anniversary, baby. Thank you for being so sweet and for making everything between us feel easy. I'm sorry for pouting over small things, and thank you for being patient with me. You make me want to be a better person. Stay by my side for many more years. I love you.";

    // ปรับขนาดตัวอักษรให้ข้อความทั้งหมดพอดีกับกระดาษ (ไม่ต้องเลื่อนอ่าน บรรทัดบนจะไม่หายไป)
    const fitLetterText = () => {
        if (!letterTextElem) return;
        letterTextElem.textContent = fullMessage;
        let size = 18;
        letterTextElem.style.fontSize = size + 'px';
        while (letterTextElem.scrollHeight > letterTextElem.clientHeight && size > 9) {
            size -= 0.5;
            letterTextElem.style.fontSize = size + 'px';
        }
        letterTextElem.textContent = '';
    };
    if (document.fonts && document.fonts.ready) {
        document.fonts.ready.then(fitLetterText);
    } else {
        fitLetterText();
    }


    // ==================== ค่าของรูปตกแต่ง (ปรับตัวเลขตรงนี้) ====================
    // x      = ซ้าย(ค่าลบ) / ขวา(ค่าบวก)                 หน่วย %
    // y      = ขึ้น(ค่าลบ) / ลง(ค่าบวก)                   หน่วย %
    // width  = ค่ามาก = ใหญ่ขึ้น, ค่าน้อย = เล็กลง         หน่วย %
    // rotate = เอียงตามเข็มนาฬิกา(ค่าบวก) / ทวนเข็ม(ค่าลบ)  หน่วย องศา
    // z      = ลำดับชั้น (ค่ามาก = อยู่หน้า)
    const DECO = {
        arch:   { id: 'decoArch',   x: -1.6, y: 12.4, width: 54.5, rotate: 0, z: 3 },  // 4.png ซุ้มประตู
        strip:  { id: 'decoStrip',  x: -4.2, y: 32.8, width: 48.6, rotate: 0, z: 8 },  // 7.png แถบรูปถ่าย (อยู่เหนือซองและจดหมาย)
        heart:  { id: 'decoHeart',  x: 62, y: 22.2, width: 39.3, rotate: 0, z: 5 },  // 6.png หัวใจวันที่
        bear:   { id: 'decoBear',   x: 27, y: 41.9, width: 37.1, rotate: 0, z: 6 },  // 8.png หมีกับกระต่าย
        camera: { id: 'decoCamera', x: 57, y: 40.4, width: 39, rotate: 0, z: 6 }   // 9.png กล้อง
    };

    // ==================== ค่าของทั้งซองจดหมาย (a, b, c, d) ====================
    // x     = ซ้าย(ค่าลบ) / ขวา(ค่าบวก)   หน่วย พิกเซล
    // y     = ขึ้น(ค่าลบ) / ลง(ค่าบวก)     หน่วย พิกเซล
    // scale = ขยายทั้งซอง (1 = ขนาดเดิม, 0.9 = เล็กลง 10%)
    const ENVELOPE = { x: 0, y: 60, scale: 1 };

    const envelopeGroup = document.getElementById('envelopeGroup');
    if (envelopeGroup) {
        gsap.set(envelopeGroup, {
            x: ENVELOPE.x,
            y: ENVELOPE.y,
            scale: ENVELOPE.scale,
            transformOrigin: '50% 50%'
        });
    }

    // การลอยขึ้นลง: ซองและรูปตกแต่งใช้ค่าชุดเดียวกัน จึงขยับพร้อมกันเสมอ
    const FLOAT_DISTANCE = -15;  // ระยะขึ้น (px) ค่าลบ = ขึ้น
    const FLOAT_SECONDS = 5.5;   // เวลาหนึ่งรอบ (วินาที)

    // ตั้งตำแหน่งรูปตกแต่งจากค่าด้านบน (GSAP คุมทั้ง left/top/width/การเอียง และการลอย)
    const decoEls = [];
    Object.values(DECO).forEach(d => {
        const el = document.getElementById(d.id);
        if (!el) return;
        gsap.set(el, {
            left: d.x + '%',
            top: d.y + '%',
            width: d.width + '%',
            rotation: d.rotate,
            zIndex: d.z
        });
        decoEls.push(el);
    });

    // ซองและรูปตกแต่งลอยขึ้นลงพร้อมกันใน tween เดียว
    const floatTargets = [noteBody, ...decoEls].filter(Boolean);
    if (floatTargets.length) {
        gsap.to(floatTargets, {
            y: FLOAT_DISTANCE,
            duration: FLOAT_SECONDS,
            ease: "sine.inOut",
            yoyo: true,
            repeat: -1
        });
    }

    // สถานะเริ่มต้น
    gsap.set(layerLetter, {
        zIndex: 2,
        left: letterLayout.closed.x,
        top: letterLayout.closed.y,
        width: letterLayout.closed.width,
        xPercent: -50,
        x: 0
    });
    gsap.set(layerFlap, { zIndex: 4 });
    // ซองและปุ่มซ่อนไว้ก่อน จนกว่าฉากจะเปลี่ยนไปเป็นพื้นหลังใหม่
    if (noteAnchor)     gsap.set(noteAnchor, { opacity: 0 });
    if (envelopeShadow) gsap.set(envelopeShadow, { opacity: 0 });
    if (uiControls)     gsap.set(uiControls, { opacity: 0 });
    if (uiControls)     uiControls.style.pointerEvents = 'none';

    const textProgress = { count: 0 };

    // ============================================================
    // TIMELINE เปิด-ปิดจดหมาย
    // ============================================================
    const tl = gsap.timeline({ paused: true });

    // STEP 1: กรีบฝาซองเปิดออกกว้างสุด (180 องศา)
    tl.to(layerFlap, { rotateX: 180, duration: 0.8, ease: 'cubic.inOut' })
      .set(layerFlap, { zIndex: 1 })

    // STEP 2: ตัวจดหมายเลื่อนขึ้นพ้นปากซอง
      .to(layerLetter, {
          top: letterLayout.mid.y,
          width: letterLayout.mid.width,
          left: letterLayout.mid.x,
          xPercent: -50,
          duration: 0.8,
          ease: 'cubic.inOut'
      })

    // STEP 3: สลับ zIndex มาอยู่หน้าสุด
      .to(layerLetter, { opacity: 0, duration: 0.15, ease: 'power1.in' })
      .set(layerLetter, { zIndex: 5 })
      .to(layerLetter, { opacity: 1, duration: 0.15, ease: 'power1.out' })

    // STEP 4: เลื่อนและขยายจดหมายให้อยู่กลางจอ
      .to(layerLetter, {
          top: letterLayout.open.y,
          left: letterLayout.open.x,
          xPercent: -50,
          width: letterLayout.open.width,
          scale: 1,
          duration: 0.9,
          ease: "cubic.inOut"
      })

    // STEP 5: พิมพ์ข้อความแบบ Typewriter (เลื่อนตามบรรทัดล่าสุด)
      .to(textProgress, {
          count: fullMessage.length,
          duration: 20,
          ease: "none",
          onUpdate: () => {
              if (letterTextElem) {
                  letterTextElem.textContent = fullMessage.substring(0, Math.ceil(textProgress.count));
                  letterTextElem.scrollTop = letterTextElem.scrollHeight;
              }
          }
      });

    // ============================================================
    // MAGIC TRANSITION: ตะเกียงเรืองแสง → ขอบจอมืด → แสงวิบวับเต็มจอ
    // เปลี่ยนฉากขณะที่วิดีโอยังเล่นอยู่ ไม่รอให้คลิปจบ
    // ============================================================
    const bgVideo = document.getElementById('bgVideo');
    const bgStill = document.getElementById('bgStill');
    const lanternGlow = document.getElementById('lanternGlow');
    const lanternDim = document.getElementById('lanternDim');
    const lanternRays = document.getElementById('lanternRays');
    const lanternFlash = document.getElementById('lanternFlash');
    const sparkLayer = document.getElementById('lanternSparks');

    if (bgVideo && bgStill && lanternGlow && lanternDim && lanternRays && lanternFlash && sparkLayer) {
        gsap.set(lanternGlow, { xPercent: -50, yPercent: -50, scale: 0.35, opacity: 0 });
        gsap.set(lanternDim, { opacity: 0 });
        gsap.set(lanternRays, { opacity: 0, scale: 0.65, rotation: 0 });
        gsap.set(lanternFlash, { scale: 0.04, opacity: 0 });

        // สร้างประกายเวทมนตร์รอบตะเกียง
        const sparks = [];
        for (let i = 0; i < 28; i++) {
            const d = document.createElement('div');
            d.className = 'spark';
            sparkLayer.appendChild(d);
            sparks.push(d);
        }

        // เสียงจะเล่นตอนแสงวาบเริ่มระเบิดออก ไม่ใช่ตอนเริ่มเรืองแสง
        const sparkle = new Audio('sound/liecio-magic-sparkle-190030.mp3');
        sparkle.preload = 'auto';
        sparkle.volume = 0.8;

        // ปลดล็อกเสียงไว้จากการแตะ/คลิกครั้งแรกของผู้ใช้
        const unlockSparkle = () => {
            sparkle.play().then(() => {
                sparkle.pause();
                sparkle.currentTime = 0;
            }).catch(() => {});
            ['pointerdown', 'keydown', 'touchstart'].forEach(ev =>
                document.removeEventListener(ev, unlockSparkle)
            );
        };
        ['pointerdown', 'keydown', 'touchstart'].forEach(ev =>
            document.addEventListener(ev, unlockSparkle, { once: true })
        );

        const LEAD_SECONDS = 5.5; // เริ่มเอฟเฟกต์ก่อนวิดีโอจบ 5.5 วินาที
        const GLOW_SECONDS = 2.7;
        const FLASH_SECONDS = 1.05;
        let sceneStarted = false;

               const SOUND_PLAY_SECONDS = 2; // เล่นเสียงแค่ 2 วินาทีแรก
        let soundStopTimer = null;

        const playMagicSound = () => {
            sparkle.pause();
            sparkle.currentTime = 0;
            clearTimeout(soundStopTimer);

            sparkle.play().catch(err =>
                console.warn('เล่นเสียง Magic Sparkle ไม่ได้:', err)
            );

            // หยุดเสียงและย้อนไปจุดเริ่มต้นหลังครบ 2 วินาที
            soundStopTimer = setTimeout(() => {
                sparkle.pause();
                sparkle.currentTime = 0;
            }, SOUND_PLAY_SECONDS * 1000);
        };

        // ==================== เพลงประกอบตอนสลับฉาก ====================
        const BGM_VOLUME = 0.6;   // ความดังสูงสุด (0 ถึง 1)
        const BGM_FADE_IN = 2;    // เวลาที่ค่อย ๆ ดังขึ้น (วินาที)

        const bgm = new Audio('sound/28_December_BE_2569.mp3');
        bgm.preload = 'auto';
        bgm.loop = false;         // เล่นจนจบเพลงแล้วหยุด
        bgm.volume = 0;

        // ปลดล็อกเสียงจากการแตะครั้งแรก (มือถือจะไม่ให้เล่นเสียงเองถ้าไม่เคยมีการแตะ)
        const unlockBgm = () => {
            // ถ้ายังไม่เล่น ให้เริ่มเล่น (เสียงเป็น 0 อยู่แล้ว) แต่ห้าม pause เด็ดขาด
            if (bgm.paused) {
                bgm.play().catch(() => {});
            }
            ['pointerdown', 'keydown', 'touchstart'].forEach(ev =>
                document.removeEventListener(ev, unlockBgm)
            );
        };
        ['pointerdown', 'keydown', 'touchstart'].forEach(ev =>
            document.addEventListener(ev, unlockBgm, { once: true })
        );

        const playBgm = () => {
            bgm.currentTime = 0;
            bgm.volume = 0;
            if (bgm.paused) {
                bgm.play().catch(err =>
                    console.warn('เล่นเพลงประกอบไม่ได้:', err)
                );
            }
            gsap.to(bgm, { volume: BGM_VOLUME, duration: BGM_FADE_IN, ease: 'sine.out' });
        };

        const buildSceneTl = () => {
            const tl = gsap.timeline();

            // ช่วงที่ 1: ตะเกียงค่อย ๆ เรืองแสง และขอบจอมืดลง
            tl.to(lanternGlow, {
                opacity: 1,
                scale: 2.5,
                duration: GLOW_SECONDS,
                ease: 'sine.inOut'
            }, 0)
            .to(lanternDim, {
                opacity: 1,
                duration: GLOW_SECONDS,
                ease: 'sine.inOut'
            }, 0)
            .to(lanternRays, {
                opacity: 0.85,
                scale: 1.25,
                rotation: 35,
                duration: GLOW_SECONDS,
                ease: 'sine.inOut'
            }, 0);

            // ช่วงที่ 2: แสงและประกายพุ่งออกจากตะเกียง
            const flashAt = GLOW_SECONDS;
            tl.to(lanternGlow, {
                scale: 38,
                opacity: 1,
                duration: FLASH_SECONDS,
                ease: 'power3.in'
            }, flashAt)
            .to(lanternRays, {
                scale: 4.2,
                rotation: 190,
                opacity: 1,
                duration: FLASH_SECONDS,
                ease: 'power2.in'
            }, flashAt)
            .to(lanternFlash, {
                scale: 3.5,
                opacity: 1,
                duration: FLASH_SECONDS,
                ease: 'power3.in',
                onStart: playMagicSound
            }, flashAt);

            // ประกายเล็ก ๆ กระจายออกในจังหวะเดียวกับแสงวาบ
            sparks.forEach((d, i) => {
                const angle = (Math.PI * 2 * i / sparks.length) + (Math.random() * 0.18);
                const distance = 100 + Math.random() * 230;
                const delay = flashAt + Math.random() * 0.22;

                tl.fromTo(d,
                    { x: 0, y: 0, opacity: 0, scale: 0.2 },
                    {
                        x: Math.cos(angle) * distance,
                        y: Math.sin(angle) * distance,
                        opacity: 1,
                        scale: 1.1 + Math.random() * 1.2,
                        duration: 0.8,
                        ease: 'power3.out'
                    },
                    delay
                ).to(d, {
                    opacity: 0,
                    scale: 0.1,
                    duration: 0.65,
                    ease: 'sine.in'
                }, delay + 0.55);
            });

            // จุดเปลี่ยนฉาก: ทำตอนแสงสว่างบังเต็มจอ และวิดีโอยังเล่นอยู่
            const switchAt = flashAt + FLASH_SECONDS * 0.82;
            tl.set(bgStill, { opacity: 1, scale: 1.04 }, switchAt)
              .call(() => {
                  // หยุดภาพเดิมหลังภาพใหม่ขึ้นมาบังแล้ว
                  bgVideo.pause();
              }, [], switchAt)
              // แสงค่อย ๆ จาง เผยฉากใหม่ที่อยู่ด้านหลัง
              .to(lanternFlash, {
                  opacity: 0,
                  duration: 1.15,
                  ease: 'sine.inOut'
              }, switchAt + 0.08)
              .to(lanternGlow, {
                  opacity: 0,
                  duration: 1.25,
                  ease: 'sine.inOut'
              }, switchAt + 0.12)
              .to(lanternRays, {
                  opacity: 0,
                  duration: 1.1,
                  ease: 'sine.inOut'
              }, switchAt + 0.08)
              .to(lanternDim, {
                  opacity: 0,
                  duration: 1.2,
                  ease: 'sine.inOut'
              }, switchAt + 0.1)
              .to(bgStill, {
                  scale: 1,
                  duration: 3.5,
                  ease: 'sine.out'
              }, switchAt)
              // ซองและปุ่มค่อย ๆ ปรากฏหลังแสงเริ่มจาง
              .to([noteAnchor, envelopeShadow], {
                  opacity: 1,
                  duration: 1.5,
                  ease: 'sine.out'
              }, switchAt + 1.0)
              .to(uiControls, {
                  opacity: 1,
                  duration: 1.2,
                  ease: 'sine.out',
                  onStart: () => {
                      if (uiControls) uiControls.style.pointerEvents = 'auto';
                  }
              }, switchAt + 1.8);

            // เพลงประกอบเริ่มพร้อมจุดเปลี่ยนฉาก
            tl.call(playBgm, [], switchAt);

            // รูปตกแต่งรอบซอง: จางขึ้นพร้อมกับซองและจดหมาย (เวลาเริ่มและระยะเวลาเดียวกัน)
            tl.to('.deco', {
                opacity: 1,
                duration: 1.5,
                ease: 'sine.out'
            }, switchAt + 1.0);

            return tl;
        };

        const startScene = () => {
            if (sceneStarted) return;
            sceneStarted = true;
            buildSceneTl().play();
        };

        // เริ่มเอฟเฟกต์ก่อนคลิปจบตามเวลาที่กำหนด
        const checkVideoTime = () => {
            if (
                !sceneStarted &&
                Number.isFinite(bgVideo.duration) &&
                bgVideo.duration > 0 &&
                bgVideo.currentTime >= bgVideo.duration - LEAD_SECONDS
            ) {
                startScene();
            }
        };

        bgVideo.addEventListener('timeupdate', checkVideoTime);

        // สำรองกรณีวิดีโอสั้นมากหรือ timeupdate มาไม่ทัน
        bgVideo.addEventListener('ended', startScene);

        // เล่นวิดีโออัตโนมัติ
        bgVideo.play().catch(() => {
            bgVideo.muted = true;
            bgVideo.play().catch(err =>
                console.warn('เล่นวิดีโอไม่ได้:', err)
            );
        });
    }

    // ================= Button Controller =================
    let opened = false;

    btn.addEventListener('click', () => {
        opened = !opened;
        btn.textContent = opened ? 'Close Letter' : 'Open Letter';
        if (openHint) {
            openHint.textContent = opened ? 'Click to close the letter' : 'Click to open the letter';
        }

        if (opened) {
            tl.timeScale(1).play();
        } else {
            // ย้อนกลับ Timeline เพื่อปิดจดหมาย
            tl.timeScale(2).reverse();
        }
    });

    console.log("Letter scene loaded successfully.");
});

})();
