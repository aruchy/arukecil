/* AruKecil PWA main controller */
(function () {
  "use strict";

  const ACTIVE_CHILD_ID = "child-1";
  const NAV_SCREENS = ["home", "growth", "milestones", "immunization", "memories"];
  const MONTHS_ID = ["Jan", "Feb", "Mar", "Apr", "Mei", "Jun", "Jul", "Agu", "Sep", "Okt", "Nov", "Des"];

  const SCREEN_META = {
    home: { label: "Beranda", fabAction: "growth" },
    growth: { label: "Tumbuh", fabAction: "growth" },
    milestones: { label: "Kembang", fabAction: "milestone" },
    immunization: { label: "Sehat dan imunisasi", fabAction: "health" },
    memories: { label: "Memori", fabAction: "memory" },
    daily: { label: "Harian dan kebutuhan", fabAction: "daily-add" },
    profile: { label: "Profil dan pengaturan", fabAction: "growth" }
  };

  const DAILY_CAT_LABELS = {
    tidur: "Tidur",
    makan: "Makan",
    toilet: "Toilet training",
    screen: "Screen time",
    aktivitas: "Aktivitas"
  };

  const state = {
    screen: "home",
    navInitialized: false,
    theme: window.AruDB.getSavedTheme(),
    chartMetric: "weight",
    selectedGrowthId: null,
    animateGrowthChart: false,
    kembangTab: "milestone",
    ageBand: "24-30",
    domainFilter: "all",
    stimAgeBand: "24-30",
    stimDomain: "all",
    healthTab: "vaccines",
    vacFilter: "all",
    expandedVaccines: {},
    memFilter: "all",
    dailyTab: "logs",
    dailyFilter: "all",
    modalMode: "quick",
    activeLogTab: "growth",
    editingId: null,
    tempPhotoDataUrl: "",
    profileTempPhoto: "",
    lastFocusEl: null,
    pendingConfirmFn: null,
    waitingSw: null,
    justCheckedMsId: null,
    justAddedId: null,
    data: {
      children: [],
      measurements: [],
      milestones: [],
      vaccines: [],
      healthLogs: [],
      dailyLogs: [],
      needs: [],
      memories: [],
      stimulations: []
    }
  };

  /* ---------- Utilities ---------- */
  function esc(str) {
    return String(str === null || str === undefined ? "" : str)
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;")
      .replace(/'/g, "&#39;");
  }

  function safeImgSrc(url) {
    return window.AruDB.safePhotoDataUrl(url);
  }

  function fmtNum(n, decimals) {
    const d = decimals === undefined ? 1 : decimals;
    const v = Number(n);
    if (!Number.isFinite(v)) return "-";
    return v.toFixed(d).replace(".", ",");
  }

  function uid(prefix) {
    return (prefix || "id") + "-" + Date.now().toString(36) + "-" + Math.random().toString(36).slice(2, 7);
  }

  function todayIso() {
    const d = new Date();
    return (
      d.getFullYear() + "-" +
      String(d.getMonth() + 1).padStart(2, "0") + "-" +
      String(d.getDate()).padStart(2, "0")
    );
  }

  function parseIsoLocal(str) {
    if (!str || typeof str !== "string") return null;
    const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(str.trim());
    if (!m) return null;
    const y = Number(m[1]);
    const mo = Number(m[2]) - 1;
    const d = Number(m[3]);
    const dt = new Date(y, mo, d);
    if (dt.getFullYear() !== y || dt.getMonth() !== mo || dt.getDate() !== d) return null;
    return dt;
  }

  function formatDateId(str) {
    const dt = parseIsoLocal(str);
    if (!dt) return str || "Belum diisi";
    return dt.getDate() + " " + MONTHS_ID[dt.getMonth()] + " " + dt.getFullYear();
  }

  function calcAgeParts(birthDateStr, refDate) {
    const dob = parseIsoLocal(birthDateStr);
    if (!dob) return null;
    const now = refDate || new Date();
    const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
    if (dob > today) return null;

    let years = today.getFullYear() - dob.getFullYear();
    let months = today.getMonth() - dob.getMonth();
    let days = today.getDate() - dob.getDate();

    if (days < 0) {
      const prevMonthDays = new Date(today.getFullYear(), today.getMonth(), 0).getDate();
      days += prevMonthDays;
      months -= 1;
    }
    if (months < 0) {
      months += 12;
      years -= 1;
    }
    const totalMonths = Number((years * 12 + months + days / 30.4375).toFixed(1));
    return { years: years, months: months, days: days, totalMonths: totalMonths };
  }

  function calcBirthdayCountdown(birthDateStr) {
    const dob = parseIsoLocal(birthDateStr);
    if (!dob) return null;
    const now = new Date();
    const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
    let nextYear = today.getFullYear();
    let nextBday = new Date(nextYear, dob.getMonth(), dob.getDate());
    if (nextBday < today) {
      nextYear += 1;
      nextBday = new Date(nextYear, dob.getMonth(), dob.getDate());
    }
    const diffDays = Math.round((nextBday - today) / 86400000);
    const turningAge = nextYear - dob.getFullYear();
    return { days: diffDays, turningAge: turningAge };
  }

  function ageBandForMonths(m) {
    if (m === null || m === undefined || !Number.isFinite(m)) return "24-30";
    if (m < 18) return "12-18";
    if (m < 24) return "18-24";
    if (m < 30) return "24-30";
    if (m < 36) return "30-36";
    if (m < 48) return "36-48";
    return "48-60";
  }

  function stimBandForMonths(m) {
    if (m === null || m === undefined || !Number.isFinite(m)) return "24-30";
    if (m < 24) return "18-24";
    if (m < 30) return "24-30";
    if (m < 36) return "30-36";
    return "36-48";
  }

  function calcBmi(weightKg, heightCm) {
    const hm = Number(heightCm) / 100;
    if (!hm || !Number.isFinite(hm)) return 0;
    return Number(weightKg) / (hm * hm);
  }

  function getActiveChild() {
    const found = state.data.children.find(function (c) { return c.id === ACTIVE_CHILD_ID; }) || state.data.children[0];
    return found || {
      id: ACTIVE_CHILD_ID,
      nickname: "",
      fullName: "",
      birthDate: "",
      gender: "",
      bloodType: "",
      allergy: "",
      clinic: "",
      emergencyContact: "",
      notes: "",
      clothingSize: "",
      shoeSize: "",
      diaperSize: "",
      photoDataUrl: "",
      isDemo: false
    };
  }

  function hasAnyData() {
    const c = getActiveChild();
    const hasProfile = Boolean(c.nickname || c.fullName || c.birthDate || c.photoDataUrl);
    return (
      hasProfile ||
      state.data.measurements.length > 0 ||
      state.data.milestones.length > 0 ||
      state.data.vaccines.length > 0 ||
      state.data.healthLogs.length > 0 ||
      state.data.dailyLogs.length > 0 ||
      state.data.needs.length > 0 ||
      state.data.memories.length > 0
    );
  }

  function blobSvg(label) {
    return (
      '<svg width="96" height="84" viewBox="0 0 96 84" fill="none" aria-hidden="true">' +
      '<path d="M23 15C38 4 64 5 77 19C90 33 91 58 76 70C61 82 32 82 17 69C2 56 8 26 23 15Z" fill="var(--accent-tint)" stroke="var(--accent)" stroke-width="2"/>' +
      '<circle cx="48" cy="42" r="14" fill="var(--accent)" opacity="0.9"/>' +
      '<path d="M43 42h10M48 37v10" stroke="var(--on-accent)" stroke-width="2.4" stroke-linecap="round"/>' +
      '<title>' + esc(label) + '</title></svg>'
    );
  }

  let toastTimer = null;
  function showToast(msg) {
    const toast = document.getElementById("toast");
    const msgEl = document.getElementById("toast-msg");
    msgEl.textContent = msg;
    toast.hidden = true;
    void toast.offsetWidth;
    toast.hidden = false;
    clearTimeout(toastTimer);
    toastTimer = setTimeout(function () {
      toast.hidden = true;
    }, 3000);
  }

  function animateCountUp(el, targetVal, suffix, decimals) {
    if (!el) return;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      el.textContent = fmtNum(targetVal, decimals) + suffix;
      return;
    }
    const start = performance.now();
    const duration = 300;
    function step(now) {
      const p = Math.min(1, (now - start) / duration);
      const eased = 1 - Math.pow(1 - p, 3);
      el.textContent = fmtNum(targetVal * eased, decimals) + suffix;
      if (p < 1) {
        window.requestAnimationFrame(step);
      } else {
        el.textContent = fmtNum(targetVal, decimals) + suffix;
      }
    }
    window.requestAnimationFrame(step);
  }

  function triggerConfettiBurst(anchorEl) {
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const layer = document.getElementById("confetti-layer");
    if (!layer || !anchorEl) return;
    const rect = anchorEl.getBoundingClientRect();
    const cx = rect.left + rect.width / 2;
    const cy = rect.top + rect.height / 2;
    const colors = ["#FF7A59", "#1FB6A6", "#FFB020", "#8B7CF0", "#F06BA8"];
    for (let i = 0; i < 16; i++) {
      const dot = document.createElement("span");
      dot.className = "confetti-dot";
      const angle = (Math.PI * 2 * i) / 16 + (Math.random() * 0.3 - 0.15);
      const dist = 42 + Math.random() * 54;
      dot.style.left = cx + "px";
      dot.style.top = cy + "px";
      dot.style.background = colors[i % colors.length];
      dot.style.setProperty("--cx", (Math.cos(angle) * dist).toFixed(1) + "px");
      dot.style.setProperty("--cy", (Math.sin(angle) * dist - 14).toFixed(1) + "px");
      dot.style.setProperty("--cr", Math.round(Math.random() * 360 - 180) + "deg");
      layer.appendChild(dot);
      setTimeout(function () { dot.remove(); }, 620);
    }
  }

  /* ---------- Theme Toggle ---------- */
  function applyTheme(nextTheme) {
    state.theme = nextTheme === "dark" ? "dark" : "light";
    document.documentElement.setAttribute("data-theme", state.theme);
    window.AruDB.saveTheme(state.theme);
    const metaTheme = document.getElementById("meta-theme-color");
    if (metaTheme) {
      metaTheme.setAttribute("content", state.theme === "dark" ? "#1E1E2A" : "#FF7A59");
    }
    const btn = document.getElementById("btn-theme");
    const isDark = state.theme === "dark";
    btn.setAttribute("aria-pressed", String(isDark));
    btn.setAttribute("aria-label", "Ganti tema");
    btn.setAttribute("title", isDark ? "Ganti ke tema terang" : "Ganti ke tema gelap");
  }

  /* ---------- Floating Bottom Nav Auto-Hide ---------- */
  const mainNavEl = document.getElementById("main-nav");
  const navListEl = document.getElementById("nav-list");
  const fabEl = document.getElementById("btn-fab");
  const desktopMq = window.matchMedia("(min-width: 768px)");
  let navHidden = false;
  let lastScrollY = 0;
  let scrollAnchorY = 0;
  let lastScrollDir = 0;
  let scrollRafPending = false;

  function setNavHidden(hidden) {
    const next = !desktopMq.matches && Boolean(hidden);
    if (next === navHidden) return;
    navHidden = next;
    mainNavEl.classList.toggle("is-nav-hidden", next);
    fabEl.classList.toggle("is-nav-hidden", next);
  }

  function resetScrollNav() {
    const y = Math.max(0, window.scrollY || window.pageYOffset || 0);
    lastScrollY = y;
    scrollAnchorY = y;
    lastScrollDir = 0;
    setNavHidden(false);
  }

  function updateNavOnScroll() {
    scrollRafPending = false;
    if (desktopMq.matches) {
      setNavHidden(false);
      return;
    }
    const currentY = Math.max(0, window.scrollY || window.pageYOffset || 0);
    if (currentY < 40) {
      setNavHidden(false);
      lastScrollY = currentY;
      scrollAnchorY = currentY;
      lastScrollDir = 0;
      return;
    }
    const delta = currentY - lastScrollY;
    if (delta === 0) return;
    const dir = delta > 0 ? 1 : -1;
    if (dir !== lastScrollDir) {
      lastScrollDir = dir;
      scrollAnchorY = lastScrollY;
    }
    const travel = Math.abs(currentY - scrollAnchorY);
    if (dir === 1 && travel >= 12) {
      setNavHidden(true);
    } else if (dir === -1 && travel >= 8) {
      setNavHidden(false);
    }
    lastScrollY = currentY;
  }

  function syncNavIndicator(screenName) {
    const idx = NAV_SCREENS.indexOf(screenName);
    if (idx >= 0) {
      navListEl.style.setProperty("--nav-index", String(idx));
      navListEl.setAttribute("data-has-active", "true");
    } else {
      navListEl.setAttribute("data-has-active", "false");
    }
  }

  function goScreen(screenName) {
    if (!SCREEN_META[screenName]) return;
    const prevIdx = NAV_SCREENS.indexOf(state.screen);
    const nextIdx = NAV_SCREENS.indexOf(screenName);
    const slideDir = (prevIdx >= 0 && nextIdx >= 0 && prevIdx !== nextIdx)
      ? (nextIdx > prevIdx ? "12px" : "-12px")
      : "0px";

    const shouldAnimate = state.navInitialized && state.screen !== screenName;
    state.screen = screenName;
    document.body.setAttribute("data-screen", screenName);
    document.getElementById("header-screen-label").textContent = SCREEN_META[screenName].label;

    document.querySelectorAll(".screen").forEach(function (sec) {
      const isTarget = sec.id === "screen-" + screenName;
      sec.hidden = !isTarget;
      sec.classList.remove("is-entering");
      if (isTarget && shouldAnimate) {
        sec.style.setProperty("--slide-x", slideDir);
        void sec.offsetWidth;
        sec.classList.add("is-entering");
      }
    });

    document.querySelectorAll(".nav-item").forEach(function (btn) {
      if (btn.dataset.goScreen === screenName) {
        btn.setAttribute("aria-current", "page");
      } else {
        btn.removeAttribute("aria-current");
      }
    });
    syncNavIndicator(screenName);

    const profBtn = document.getElementById("btn-profile");
    if (screenName === "profile") {
      profBtn.setAttribute("aria-current", "page");
    } else {
      profBtn.removeAttribute("aria-current");
    }

    if (screenName === "growth") {
      state.animateGrowthChart = true;
    }

    renderActiveScreen();
    window.scrollTo({ top: 0, behavior: "auto" });
    resetScrollNav();
    state.navInitialized = true;
  }

  /* ---------- Merged Catalog Helpers ---------- */
  function getSortedMeasurements() {
    const child = getActiveChild();
    return state.data.measurements
      .slice()
      .sort(function (a, b) {
        return String(a.date || "").localeCompare(String(b.date || ""));
      })
      .map(function (m) {
        let ageM = Number(m.ageMonths);
        if (child.birthDate && m.date) {
          const parts = calcAgeParts(child.birthDate, parseIsoLocal(m.date) || new Date());
          if (parts) ageM = parts.totalMonths;
        }
        return Object.assign({}, m, { computedAgeMonths: Number.isFinite(ageM) ? ageM : 0 });
      });
  }

  function getMergedMilestones(ageBand) {
    const byCatalog = {};
    const customList = [];
    state.data.milestones.forEach(function (rec) {
      if (rec.isCustom) {
        if (rec.ageBand === ageBand) customList.push(rec);
      } else if (rec.catalogId) {
        byCatalog[rec.catalogId] = rec;
      }
    });

    const baseList = window.AruData.MILESTONE_CATALOG
      .filter(function (c) { return c.ageBand === ageBand; })
      .map(function (c) {
        const saved = byCatalog[c.id];
        return {
          id: saved ? saved.id : ACTIVE_CHILD_ID + "::" + c.id,
          catalogId: c.id,
          ageBand: c.ageBand,
          domain: c.domain,
          title: c.title,
          ref: c.ref,
          status: saved ? saved.status : "belum",
          date: saved ? (saved.date || "") : "",
          note: saved ? (saved.note || "") : "",
          photoDataUrl: saved ? safeImgSrc(saved.photoDataUrl) : "",
          isCustom: false
        };
      });

    return customList.concat(baseList);
  }

  function getMergedVaccines() {
    const child = getActiveChild();
    const ageParts = child.birthDate ? calcAgeParts(child.birthDate) : null;
    const ageMonths = ageParts ? ageParts.totalMonths : null;
    const byCatalog = {};
    const customList = [];

    state.data.vaccines.forEach(function (v) {
      if (v.isCustom) customList.push(v);
      else if (v.catalogId) byCatalog[v.catalogId] = v;
    });

    const merged = window.AruData.VACCINE_CATALOG.map(function (cat) {
      const saved = byCatalog[cat.id];
      let status = saved ? saved.status : "pending";
      if (!saved || (status !== "done" && status !== "next")) {
        if (ageMonths !== null) {
          if (ageMonths > cat.maxMonth + 1.5) status = "overdue";
          else if (ageMonths >= cat.minMonth - 1) status = "next";
          else status = "pending";
        }
      }
      return {
        id: saved ? saved.id : ACTIVE_CHILD_ID + "::" + cat.id,
        catalogId: cat.id,
        group: cat.group,
        name: cat.name,
        dose: cat.dose,
        ageLabel: cat.ageLabel,
        minMonth: cat.minMonth,
        maxMonth: cat.maxMonth,
        program: cat.program,
        status: status,
        date: saved ? (saved.date || "") : "",
        place: saved ? (saved.place || "") : "",
        kipi: saved ? (saved.kipi || "") : "",
        isCustom: false
      };
    });

    return merged.concat(customList);
  }

  function getMergedStimulations(ageBand) {
    const byCat = {};
    state.data.stimulations.forEach(function (s) {
      if (s.catalogId) byCat[s.catalogId] = s;
    });
    return window.AruData.STIMULATION_CATALOG
      .filter(function (c) { return c.ageBand === ageBand; })
      .map(function (c) {
        const saved = byCat[c.id];
        return Object.assign({}, c, {
          tried: saved ? Boolean(saved.tried) : false,
          reaction: saved ? (saved.reaction || "") : "",
          note: saved ? (saved.note || "") : ""
        });
      });
  }

  /* ---------- Screen 1: Beranda ---------- */
  function renderHome() {
    const child = getActiveChild();
    const demoBanner = document.getElementById("demo-banner");
    demoBanner.hidden = !child.isDemo;

    const initial = (child.nickname || child.fullName || "A").trim().charAt(0).toUpperCase() || "A";
    document.getElementById("header-initial").textContent = initial;

    const photoSrc = safeImgSrc(child.photoDataUrl);
    const ageParts = child.birthDate ? calcAgeParts(child.birthDate) : null;
    const bday = child.birthDate ? calcBirthdayCountdown(child.birthDate) : null;

    let heroTopMedia = "";
    if (photoSrc) {
      heroTopMedia =
        '<div class="hero-photo-wrap">' +
        '<img class="hero-photo-img" width="640" height="400" fetchpriority="high" alt="Foto ' + esc(child.nickname || "anak") + '" src="' + photoSrc + '">' +
        (child.isDemo ? '<span class="hero-photo-tag">Data contoh</span>' : '') +
        '</div>';
    } else {
      heroTopMedia =
        '<div class="hero-photo-wrap">' +
        '<div class="hero-photo-empty">' +
        blobSvg("Foto anak belum diunggah") +
        '<p style="font-size:0.86rem;font-weight:600;">' +
        (child.nickname ? 'Foto ' + esc(child.nickname) + ' bisa ditambahkan lewat Ubah profil.' : 'Selamat datang di AruKecil. Isi profil anak untuk memulai.') +
        '</p></div></div>';
    }

    let ageText = "Tanggal lahir belum diisi";
    if (ageParts) {
      const segs = [];
      if (ageParts.years > 0) segs.push(ageParts.years + " tahun");
      if (ageParts.months > 0 || ageParts.years > 0) segs.push(ageParts.months + " bulan");
      segs.push(ageParts.days + " hari");
      ageText = "Usia: " + segs.join(" ");
    }

    let countdownHtml = "";
    if (bday) {
      const msg = bday.days === 0
        ? "Hari ini ulang tahun ke-" + bday.turningAge
        : bday.days + " hari menuju ulang tahun ke-" + bday.turningAge;
      countdownHtml =
        '<div class="hero-countdown tabular">' +
        '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="3" y="5" width="18" height="16" rx="3"/><path d="M16 3v4M8 3v4M3 10h18"/></svg>' +
        '<span>' + esc(msg) + '</span>' +
        '</div>';
    } else if (!hasAnyData()) {
      countdownHtml =
        '<div class="chip-row">' +
        '<button type="button" class="btn btn-primary btn-sm" id="btn-hero-onboard">Isi profil anak</button>' +
        '<button type="button" class="btn btn-quiet btn-sm" id="btn-hero-demo">Muat data contoh</button>' +
        '</div>';
    }

    const displayName = child.nickname ? "Halo, " + child.nickname : "Profil anak belum diisi";
    document.getElementById("home-hero-card").innerHTML =
      heroTopMedia +
      '<div class="hero-body">' +
      '<div class="hero-top">' +
      '<div>' +
      '<h1 id="h1-home">' + esc(displayName) + '</h1>' +
      '<p class="hero-age tabular">' + esc(ageText) + '</p>' +
      '</div>' +
      '<button type="button" class="btn btn-secondary btn-sm" data-edit-profile-trigger="1">' + (child.nickname ? "Ubah profil" : "Isi profil") + '</button>' +
      '</div>' +
      countdownHtml +
      '</div>';

    const measurements = getSortedMeasurements();
    const latestG = measurements[measurements.length - 1];
    const vaccines = getMergedVaccines();
    const nextVac = vaccines.find(function (v) { return v.status === "overdue" || v.status === "next"; }) ||
      vaccines.find(function (v) { return v.status === "pending"; });
    const currentBand = ageParts ? ageBandForMonths(ageParts.totalMonths) : state.ageBand;
    const msItems = getMergedMilestones(currentBand);
    const msDone = msItems.filter(function (m) { return m.status === "bisa"; }).length;
    const sortedMems = state.data.memories.slice().sort(function (a, b) {
      return String(b.date || "").localeCompare(String(a.date || ""));
    });
    const latestMem = sortedMems[0];

    document.getElementById("home-summary-grid").innerHTML =
      '<button type="button" class="summary-tile" data-go-screen="growth">' +
      '<span class="summary-label">Pertumbuhan terakhir</span>' +
      '<span class="summary-value tabular">' +
      (latestG
        ? '<span id="stat-bb" data-count-val="' + latestG.weight + '">-</span> kg / <span id="stat-tb" data-count-val="' + latestG.height + '">-</span> cm'
        : 'Belum ada ukur') +
      '</span>' +
      '<span class="summary-meta tabular">' + (latestG ? esc(formatDateId(latestG.date) + " (" + (latestG.source || "Lokal") + ")") : "Ketuk untuk mencatat") + '</span>' +
      '</button>' +

      '<button type="button" class="summary-tile" data-go-screen="immunization">' +
      '<span class="summary-label">Imunisasi berikutnya</span>' +
      '<span class="summary-value">' + esc(nextVac ? nextVac.name : "Semua tercatat") + '</span>' +
      '<span class="summary-meta">' + esc(nextVac ? (nextVac.status === "overdue" ? "Terlewat jadwal: " : "Jadwal: ") + nextVac.ageLabel : "Cek ulang Buku KIA") + '</span>' +
      '</button>' +

      '<button type="button" class="summary-tile" data-go-screen="milestones">' +
      '<span class="summary-label">Milestone ' + esc(currentBand) + ' bln</span>' +
      '<span class="summary-value tabular"><span id="stat-ms-done" data-count-val="' + msDone + '">0</span> dari ' + msItems.length + ' bisa</span>' +
      '<span class="summary-meta">Ketuk untuk checklist &amp; stimulasi</span>' +
      '</button>' +

      '<button type="button" class="summary-tile" data-go-screen="memories">' +
      '<span class="summary-label">Momen terakhir</span>' +
      '<span class="summary-value">' + esc(latestMem ? latestMem.title : "Belum ada momen") + '</span>' +
      '<span class="summary-meta tabular">' + esc(latestMem ? formatDateId(latestMem.date) : "Ketuk untuk tulis cerita") + '</span>' +
      '</button>';

    if (latestG) {
      animateCountUp(document.getElementById("stat-bb"), latestG.weight, "", 1);
      animateCountUp(document.getElementById("stat-tb"), latestG.height, "", 1);
    }
    animateCountUp(document.getElementById("stat-ms-done"), msDone, "", 0);

    const todayStr = todayIso();
    const todayLogs = state.data.dailyLogs.filter(function (l) { return l.date === todayStr; }).length;
    const lowStock = state.data.needs.filter(function (n) { return n.kind === "stok" && (n.status === "menipis" || n.status === "habis"); }).length;
    const openWish = state.data.needs.filter(function (n) { return n.kind === "wishlist" && !n.bought; }).length;

    document.getElementById("home-daily-wrap").innerHTML =
      '<button type="button" class="agenda-row" data-go-screen="daily" style="border-color:var(--border);">' +
      '<span class="agenda-main">' +
      '<span class="agenda-title">Harian, stok &amp; ukuran</span>' +
      '<span class="agenda-desc tabular">' +
      todayLogs + ' log hari ini, ' + lowStock + ' stok perlu dibeli, ' + openWish + ' wishlist' +
      '</span></span>' +
      '<span class="chip chip-accent">Buka</span>' +
      '</button>';

    const startedMs = msItems.find(function (m) { return m.status === "mulai"; }) ||
      msItems.find(function (m) { return m.status === "belum"; });
    const lowStockItem = state.data.needs.find(function (n) { return n.kind === "stok" && (n.status === "habis" || n.status === "menipis"); });
    const agenda = [];

    if (nextVac) {
      agenda.push({
        screen: "immunization",
        tag: nextVac.status === "overdue" ? "Terlewat" : "Imunisasi",
        title: nextVac.name,
        desc: "Anjuran usia " + nextVac.ageLabel + ". Cocokkan dengan Buku KIA."
      });
    }
    if (startedMs) {
      agenda.push({
        screen: "milestones",
        tag: "Kembang",
        title: startedMs.title,
        desc: "Status saat ini: " + startedMs.status + " (rentang " + currentBand + " bln)."
      });
    }
    if (lowStockItem) {
      agenda.push({
        screen: "daily",
        tag: "Stok",
        title: lowStockItem.title,
        desc: "Status stok: " + lowStockItem.status + (lowStockItem.qty ? " (" + lowStockItem.qty + ")" : "")
      });
    } else {
      agenda.push({
        screen: "growth",
        tag: "Tumbuh",
        title: latestG ? "Pantau timbang rutin berikutnya" : "Catat berat dan tinggi badan pertama",
        desc: latestG ? "Terakhir tercatat " + formatDateId(latestG.date) + "." : "Bandingkan terhadap pita referensi WHO."
      });
    }

    document.getElementById("home-agenda").innerHTML = agenda.map(function (item) {
      return (
        '<button type="button" class="agenda-row" data-go-screen="' + esc(item.screen) + '">' +
        '<span class="agenda-main">' +
        '<span class="agenda-title">' + esc(item.title) + '</span>' +
        '<span class="agenda-desc">' + esc(item.desc) + '</span>' +
        '</span>' +
        '<span class="chip chip-accent">' + esc(item.tag) + '</span>' +
        '</button>'
      );
    }).join("");
  }

  /* ---------- Screen 2: Tumbuh (Growth + SVG WHO Chart) ---------- */
  function renderGrowth() {
    const child = getActiveChild();
    const records = getSortedMeasurements();
    const chartWrap = document.getElementById("growth-chart-wrap");
    const legend = document.getElementById("growth-legend");
    const readout = document.getElementById("growth-readout");
    const strip = document.getElementById("growth-latest-strip");
    const historyEl = document.getElementById("growth-history");

    document.getElementById("tab-bb").setAttribute("aria-selected", String(state.chartMetric === "weight"));
    document.getElementById("tab-tb").setAttribute("aria-selected", String(state.chartMetric === "height"));

    if (!records.length) {
      chartWrap.innerHTML =
        '<div class="state-panel">' +
        blobSvg("Belum ada data pengukuran") +
        '<h2>Belum ada data ukur</h2>' +
        '<p>Tambahkan berat atau tinggi badan pertama dari posyandu, dokter, atau rumah untuk menggambar kurva pertumbuhan.</p>' +
        '<button type="button" class="btn btn-primary" data-open-log="growth">+ Catat ukur pertama</button>' +
        '</div>';
      legend.hidden = true;
      readout.hidden = true;
      strip.innerHTML = "";
      historyEl.innerHTML = "";
      return;
    }

    legend.hidden = false;
    readout.hidden = false;

    if (!records.some(function (r) { return r.id === state.selectedGrowthId; })) {
      state.selectedGrowthId = records[records.length - 1].id;
    }

    const whoPtsAll = window.AruData.getWhoPoints(state.chartMetric, child.gender);
    const minRecM = Math.min.apply(null, records.map(function (r) { return r.computedAgeMonths; }));
    const maxRecM = Math.max.apply(null, records.map(function (r) { return r.computedAgeMonths; }));
    const minM = Math.max(0, Math.floor(Math.max(0, minRecM - 3) / 3) * 3);
    const maxM = Math.min(60, Math.max(minM + 12, Math.ceil((maxRecM + 3) / 3) * 3));

    const visibleBandPts = [];
    for (let m = minM; m <= maxM; m += 3) {
      const ref = window.AruData.getWhoRef(state.chartMetric, child.gender, m);
      visibleBandPts.push({ m: m, low: ref.low, med: ref.med, high: ref.high });
    }
    if (visibleBandPts[visibleBandPts.length - 1].m < maxM) {
      const ref = window.AruData.getWhoRef(state.chartMetric, child.gender, maxM);
      visibleBandPts.push({ m: maxM, low: ref.low, med: ref.med, high: ref.high });
    }

    const metricVals = records.map(function (r) { return Number(r[state.chartMetric]) || 0; })
      .concat(visibleBandPts.map(function (p) { return p.low; }))
      .concat(visibleBandPts.map(function (p) { return p.high; }));

    const rawMinY = Math.min.apply(null, metricVals);
    const rawMaxY = Math.max.apply(null, metricVals);
    const stepY = state.chartMetric === "weight" ? 2 : 5;
    const minY = Math.max(0, Math.floor((rawMinY - stepY * 0.6) / stepY) * stepY);
    const maxY = Math.ceil((rawMaxY + stepY * 0.6) / stepY) * stepY;

    const W = 340;
    const H = 208;
    const padL = 38;
    const padR = 20;
    const padT = 18;
    const padB = 30;
    const plotW = W - padL - padR;
    const plotH = H - padT - padB;

    function xPos(m) {
      return padL + ((m - minM) / Math.max(1, maxM - minM)) * plotW;
    }
    function yPos(val) {
      const clamped = Math.max(minY, Math.min(maxY, val));
      return padT + plotH - ((clamped - minY) / Math.max(1, maxY - minY)) * plotH;
    }

    const upperPts = visibleBandPts.map(function (p) { return xPos(p.m).toFixed(1) + "," + yPos(p.high).toFixed(1); });
    const lowerPts = visibleBandPts.slice().reverse().map(function (p) { return xPos(p.m).toFixed(1) + "," + yPos(p.low).toFixed(1); });
    const bandPath = "M" + upperPts.join(" L") + " L" + lowerPts.join(" L") + " Z";
    const medPath = "M" + visibleBandPts.map(function (p) { return xPos(p.m).toFixed(1) + "," + yPos(p.med).toFixed(1); }).join(" L");
    const childPath = "M" + records.map(function (r) {
      return xPos(r.computedAgeMonths).toFixed(1) + "," + yPos(Number(r[state.chartMetric]) || 0).toFixed(1);
    }).join(" L");

    const tickCount = 5;
    const ticksY = [];
    for (let i = 0; i <= tickCount; i++) {
      ticksY.push(Math.round((minY + ((maxY - minY) * i) / tickCount) * 10) / 10);
    }
    const gridSvg = ticksY.map(function (tick) {
      const y = yPos(tick).toFixed(1);
      return (
        '<line x1="' + padL + '" y1="' + y + '" x2="' + (W - padR) + '" y2="' + y + '" stroke="var(--border)" stroke-width="1"/>' +
        '<text x="' + (padL - 8) + '" y="' + (Number(y) + 4) + '" text-anchor="end" font-size="10.5" fill="var(--sub)" class="tabular">' + tick + '</text>'
      );
    }).join("");

    const xTicks = [];
    const xStep = maxM - minM <= 18 ? 3 : 6;
    for (let m = minM; m <= maxM; m += xStep) xTicks.push(m);
    if (xTicks[xTicks.length - 1] !== maxM) xTicks.push(maxM);
    const xAxisSvg = xTicks.map(function (m) {
      return '<text x="' + xPos(m).toFixed(1) + '" y="' + (H - 8) + '" text-anchor="middle" font-size="10.5" fill="var(--sub)" class="tabular">' + m + ' bln</text>';
    }).join("");

    const unit = state.chartMetric === "weight" ? "kg" : "cm";
    const animCls = state.animateGrowthChart ? " is-animated" : "";
    const pointsSvg = records.map(function (r, idx) {
      const val = Number(r[state.chartMetric]) || 0;
      const cx = xPos(r.computedAgeMonths).toFixed(1);
      const cy = yPos(val).toFixed(1);
      const isSel = r.id === state.selectedGrowthId;
      return (
        '<g class="chart-point-hit' + animCls + '" style="--dot-i:' + idx + '" tabindex="0" role="button" data-select-growth="' + esc(r.id) + '" aria-label="Titik usia ' + fmtNum(r.computedAgeMonths) + ' bulan, ' + fmtNum(val) + ' ' + unit + '">' +
        '<circle cx="' + cx + '" cy="' + cy + '" r="16" fill="transparent"/>' +
        (isSel
          ? '<circle class="chart-point-ring" cx="' + cx + '" cy="' + cy + '" r="9" fill="var(--accent-band)" stroke="var(--accent)" stroke-width="2"/>'
          : '<circle class="chart-point-ring" cx="' + cx + '" cy="' + cy + '" r="6" fill="transparent"/>') +
        '<circle cx="' + cx + '" cy="' + cy + '" r="' + (isSel ? 5.2 : 4) + '" fill="var(--accent)" stroke="var(--surface)" stroke-width="2"/>' +
        '</g>'
      );
    }).join("");

    const unitTitle = state.chartMetric === "weight" ? "Berat badan (kg)" : "Tinggi badan (cm)";
    chartWrap.innerHTML =
      '<svg class="chart-svg" viewBox="0 0 ' + W + ' ' + H + '" role="img" aria-label="Grafik ' + esc(unitTitle) + ' terhadap kurva referensi WHO">' +
      '<text x="' + padL + '" y="11" font-size="10.5" font-weight="600" fill="var(--sub)">' + unit + '</text>' +
      gridSvg +
      xAxisSvg +
      '<path d="' + bandPath + '" fill="var(--accent-band)"/>' +
      '<path d="' + medPath + '" fill="none" stroke="var(--sub)" stroke-width="1.4" stroke-dasharray="4 4"/>' +
      '<path id="chart-child-path" class="chart-child-line' + animCls + '" d="' + childPath + '" fill="none" stroke="var(--accent)" stroke-width="2.8" stroke-linecap="round" stroke-linejoin="round"/>' +
      pointsSvg +
      '</svg>';

    if (state.animateGrowthChart) {
      const pathEl = document.getElementById("chart-child-path");
      if (pathEl && typeof pathEl.getTotalLength === "function") {
        const len = Math.max(40, Math.ceil(pathEl.getTotalLength()));
        pathEl.style.setProperty("--path-len", String(len));
      }
      state.animateGrowthChart = false;
    }

    const sel = records.find(function (r) { return r.id === state.selectedGrowthId; }) || records[records.length - 1];
    const selVal = Number(sel[state.chartMetric]) || 0;
    const ref = window.AruData.getWhoRef(state.chartMetric, child.gender, sel.computedAgeMonths);
    let bandNote = "Dalam pita referensi WHO (-2 SD s/d +2 SD).";
    if (selVal < ref.low) bandNote = "Di bawah batas bawah pita referensi WHO (-2 SD). Diskusikan saat kontrol.";
    else if (selVal > ref.high) bandNote = "Di atas batas atas pita referensi WHO (+2 SD). Diskusikan saat kontrol.";

    const bmi = calcBmi(sel.weight, sel.height);
    readout.innerHTML =
      '<div class="chart-readout-top">' +
      '<span class="chart-readout-val tabular">' + fmtNum(selVal) + " " + unit + '</span>' +
      '<span class="chip chip-muted tabular">Usia ' + fmtNum(sel.computedAgeMonths) + ' bln</span>' +
      '</div>' +
      '<div class="chart-readout-sub tabular">' +
      esc(formatDateId(sel.date)) + " (" + esc(sel.source || "Lokal") + "). BB " + fmtNum(sel.weight) + " kg, TB " + fmtNum(sel.height) +
      " cm" + (sel.head ? ", LK " + fmtNum(sel.head) + " cm" : "") + ", IMT " + fmtNum(bmi) + ". " + esc(bandNote) +
      '</div>';

    const latest = records[records.length - 1];
    const latestBmi = calcBmi(latest.weight, latest.height);
    strip.innerHTML = [
      { label: "BB terakhir", val: fmtNum(latest.weight) + " kg" },
      { label: "TB terakhir", val: fmtNum(latest.height) + " cm" },
      { label: "Lingkar kepala", val: latest.head ? fmtNum(latest.head) + " cm" : "-" },
      { label: "IMT", val: fmtNum(latestBmi) }
    ].map(function (m) {
      return '<div class="metric-box"><div class="metric-box-label">' + esc(m.label) + '</div><div class="metric-box-val tabular">' + esc(m.val) + '</div></div>';
    }).join("");

    historyEl.innerHTML = records.slice().reverse().map(function (r) {
      const isSel = r.id === state.selectedGrowthId;
      const enterCls = r.id === state.justAddedId ? " is-item-enter" : "";
      return (
        '<article class="history-row' + (isSel ? " is-selected" : "") + enterCls + '" data-item-id="' + esc(r.id) + '">' +
        '<div class="history-top">' +
        '<strong class="tabular">' + esc(formatDateId(r.date)) + ' (' + fmtNum(r.computedAgeMonths) + ' bln)</strong>' +
        '<span class="chip chip-muted">' + esc(r.source || "Rumah") + '</span>' +
        '</div>' +
        '<div class="history-stats tabular">' +
        '<span>BB: <strong>' + fmtNum(r.weight) + ' kg</strong></span>' +
        '<span>TB: <strong>' + fmtNum(r.height) + ' cm</strong></span>' +
        '<span>LK: <strong>' + (r.head ? fmtNum(r.head) + ' cm' : '-') + '</strong></span>' +
        '</div>' +
        '<div class="history-actions">' +
        '<button type="button" class="btn btn-secondary btn-sm" data-select-growth="' + esc(r.id) + '">' + (isSel ? "Sedang disorot" : "Sorot") + '</button>' +
        '<button type="button" class="btn btn-quiet btn-sm" data-edit-growth="' + esc(r.id) + '">Ubah</button>' +
        '<button type="button" class="btn btn-quiet btn-sm" data-delete-growth="' + esc(r.id) + '">Hapus</button>' +
        '</div>' +
        '</article>'
      );
    }).join("");
    state.justAddedId = null;
  }

  /* ---------- Screen 3: Kembang & Stimulasi ---------- */
  function renderMilestones() {
    document.querySelectorAll("[data-kembang-tab]").forEach(function (btn) {
      btn.setAttribute("aria-selected", String(btn.dataset.kembangTab === state.kembangTab));
    });
    document.getElementById("kembang-milestone-panel").hidden = state.kembangTab !== "milestone";
    document.getElementById("kembang-stimulasi-panel").hidden = state.kembangTab !== "stimulasi";

    if (state.kembangTab === "milestone") {
      document.getElementById("ms-age-band-bar").innerHTML = window.AruData.AGE_BANDS.map(function (band) {
        return '<button type="button" class="segment-btn" data-age-band="' + band + '" aria-pressed="' + String(band === state.ageBand) + '">' + band + ' bln</button>';
      }).join("");

      document.querySelectorAll("[data-domain-filter]").forEach(function (btn) {
        btn.setAttribute("aria-pressed", String(btn.dataset.domainFilter === state.domainFilter));
      });

      const items = getMergedMilestones(state.ageBand);
      const doneCount = items.filter(function (i) { return i.status === "bisa"; }).length;
      const pct = items.length ? Math.round((doneCount / items.length) * 100) : 0;

      const domainKeys = ["motorik-kasar", "motorik-halus", "bahasa", "sosial"];
      const domainBars = domainKeys.map(function (k) {
        const list = items.filter(function (i) { return i.domain === k; });
        const done = list.filter(function (i) { return i.status === "bisa"; }).length;
        const dpct = list.length ? Math.round((done / list.length) * 100) : 0;
        return (
          '<div>' +
          '<div class="domain-bar-head"><span>' + esc(window.AruData.DOMAIN_LABELS[k]) + '</span><span class="tabular"><strong>' + done + '/' + list.length + '</strong></span></div>' +
          '<div class="progress-bar-track"><div class="progress-bar-fill" style="width:' + dpct + '%"></div></div>' +
          '</div>'
        );
      }).join("");

      document.getElementById("milestone-progress-card").innerHTML =
        '<div class="section-head" style="margin-bottom:8px;">' +
        '<h2>Progress usia ' + esc(state.ageBand) + ' bulan</h2>' +
        '<span class="chip chip-accent tabular">' + doneCount + ' dari ' + items.length + ' bisa (' + pct + '%)</span>' +
        '</div>' +
        '<div class="progress-bar-track"><div class="progress-bar-fill" style="width:' + pct + '%"></div></div>' +
        '<div class="domain-bars">' + domainBars + '</div>';

      const filtered = state.domainFilter === "all"
        ? items
        : items.filter(function (i) { return i.domain === state.domainFilter; });

      const listEl = document.getElementById("milestone-list");
      if (!filtered.length) {
        listEl.innerHTML =
          '<div class="state-panel">' +
          blobSvg("Belum ada poin di filter ini") +
          '<h2>Belum ada poin di filter ini</h2>' +
          '<p>Pilih domain lain atau tambahkan catatan kemampuan sendiri.</p>' +
          '</div>';
        return;
      }

      const statusLabel = { belum: "Belum", mulai: "Mulai", bisa: "Bisa" };
      listEl.innerHTML = filtered.map(function (m) {
        const isJust = state.justCheckedMsId === m.id;
        const checkIcon = m.status === "bisa"
          ? '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path class="ms-check-path" d="m5 12 4.5 4.5L19 7"/></svg>'
          : "";
        const imgHtml = m.photoDataUrl
          ? '<img class="milestone-thumb" src="' + m.photoDataUrl + '" alt="Foto ' + esc(m.title) + '">'
          : "";
        return (
          '<article class="milestone-item" data-item-id="' + esc(m.id) + '">' +
          '<div class="milestone-body">' +
          '<p class="milestone-title">' + esc(m.title) + '</p>' +
          '<div class="milestone-meta">' +
          '<span class="chip chip-muted">' + esc(window.AruData.DOMAIN_LABELS[m.domain] || m.domain) + '</span>' +
          (m.date ? '<span class="tabular">Bisa: ' + esc(formatDateId(m.date)) + '</span>' : '') +
          (m.note ? '<span>' + esc(m.note) + '</span>' : '') +
          '<button type="button" class="btn btn-quiet btn-sm" data-edit-milestone="' + esc(m.id) + '" style="min-height:36px;padding:4px 10px;font-size:0.78rem;">Catatan / foto</button>' +
          '</div>' +
          imgHtml +
          '</div>' +
          '<button type="button" class="status-cycle-btn' + (isJust ? " is-just-checked" : "") + '" data-cycle-milestone="' + esc(m.id) + '" data-status="' + esc(m.status) + '" aria-label="Status ' + esc(m.title) + ': ' + esc(statusLabel[m.status]) + '. Ketuk untuk mengubah">' +
          checkIcon +
          '<span>' + esc(statusLabel[m.status]) + '</span>' +
          '</button>' +
          '</article>'
        );
      }).join("");
      state.justCheckedMsId = null;
    } else {
      const stimBands = ["18-24", "24-30", "30-36", "36-48"];
      document.getElementById("stim-age-band-bar").innerHTML = stimBands.map(function (b) {
        return '<button type="button" class="segment-btn" data-stim-band="' + b + '" aria-pressed="' + String(b === state.stimAgeBand) + '">' + b + ' bln</button>';
      }).join("");

      document.querySelectorAll("[data-stim-domain]").forEach(function (btn) {
        btn.setAttribute("aria-pressed", String(btn.dataset.stimDomain === state.stimDomain));
      });

      const items = getMergedStimulations(state.stimAgeBand);
      const filtered = state.stimDomain === "all"
        ? items
        : items.filter(function (s) { return s.domain === state.stimDomain; });

      document.getElementById("stimulation-list").innerHTML = filtered.map(function (s) {
        return (
          '<article class="card">' +
          '<div class="screen-head" style="margin-bottom:8px;">' +
          '<div>' +
          '<span class="chip chip-accent" style="margin-bottom:6px;">' + esc(window.AruData.DOMAIN_LABELS[s.domain]) + '</span>' +
          '<h3>' + esc(s.title) + '</h3>' +
          '</div>' +
          '<button type="button" class="status-cycle-btn" data-toggle-stim="' + esc(s.id) + '" data-status="' + (s.tried ? "bisa" : "belum") + '">' +
          (s.tried ? "Dicoba" : "Tandai coba") +
          '</button>' +
          '</div>' +
          '<ol class="stim-steps">' +
          s.steps.map(function (st) { return '<li>' + esc(st) + '</li>'; }).join("") +
          '</ol>' +
          '<p class="screen-sub" style="margin-top:8px;"><strong>Alat:</strong> ' + esc(s.tools) + '</p>' +
          (s.tried || s.reaction || s.note
            ? '<div class="chip-row" style="margin-top:10px;align-items:center;">' +
              (s.reaction ? '<span class="chip chip-muted">Reaksi: ' + esc(s.reaction) + '</span>' : '') +
              (s.note ? '<span class="screen-sub" style="margin:0;">' + esc(s.note) + '</span>' : '') +
              '<button type="button" class="btn btn-quiet btn-sm" data-edit-stim="' + esc(s.id) + '">Ubah reaksi</button>' +
              '</div>'
            : '') +
          '</article>'
        );
      }).join("");
    }
  }

  /* ---------- Screen 4: Sehat & Imunisasi ---------- */
  function renderImmunization() {
    document.querySelectorAll("[data-health-tab]").forEach(function (btn) {
      btn.setAttribute("aria-selected", String(btn.dataset.healthTab === state.healthTab));
    });
    document.getElementById("health-vaccines-panel").hidden = state.healthTab !== "vaccines";
    document.getElementById("health-sicklog-panel").hidden = state.healthTab !== "sicklog";
    document.getElementById("health-teeth-panel").hidden = state.healthTab !== "teeth";

    if (state.healthTab === "vaccines") {
      document.querySelectorAll("[data-vac-filter]").forEach(function (btn) {
        btn.setAttribute("aria-pressed", String(btn.dataset.vacFilter === state.vacFilter));
      });

      const vaccines = getMergedVaccines();
      const nextVac = vaccines.find(function (v) { return v.status === "overdue"; }) ||
        vaccines.find(function (v) { return v.status === "next"; }) ||
        vaccines.find(function (v) { return v.status === "pending"; });

      const spot = document.getElementById("vaccine-spotlight");
      if (nextVac) {
        spot.innerHTML =
          '<div class="screen-head">' +
          '<div>' +
          '<span class="chip chip-muted" style="margin-bottom:8px;">' + (nextVac.status === "overdue" ? "Perlu cek Buku KIA" : "Berikutnya") + '</span>' +
          '<h2>' + esc(nextVac.name) + '</h2>' +
          '<p class="screen-sub" style="color:var(--accent-ink);">Anjuran: ' + esc(nextVac.ageLabel) + ". " + esc(nextVac.dose) + '.</p>' +
          '</div>' +
          '<button type="button" class="btn btn-primary btn-sm" data-edit-vac="' + esc(nextVac.id) + '">Catat imunisasi</button>' +
          '</div>';
      } else {
        spot.innerHTML =
          '<h2>Semua jadwal dasar &amp; lanjutan tercatat</h2>' +
          '<p class="screen-sub" style="color:var(--accent-ink);">Cocokkan kembali dengan halaman imunisasi Buku KIA fisik saat kontrol.</p>';
      }

      const filtered = state.vacFilter === "all"
        ? vaccines
        : vaccines.filter(function (v) { return v.status === state.vacFilter; });

      const groupsWrap = document.getElementById("vaccine-groups");
      if (!filtered.length) {
        groupsWrap.innerHTML =
          '<div class="state-panel">' +
          blobSvg("Tidak ada jadwal di status ini") +
          '<h2>Tidak ada jadwal di filter ini</h2>' +
          '<p>Ganti filter ke Semua untuk melihat seluruh jadwal referensi IDAI/Kemenkes.</p>' +
          '</div>';
      } else {
        const grouped = {};
        filtered.forEach(function (v) {
          if (!grouped[v.group]) grouped[v.group] = [];
          grouped[v.group].push(v);
        });

        const statusMap = {
          done: { text: "Sudah", cls: "chip-muted" },
          next: { text: "Berikutnya", cls: "chip-accent" },
          overdue: { text: "Terlewat", cls: "chip-outline" },
          pending: { text: "Belum diisi", cls: "chip-outline" }
        };

        groupsWrap.innerHTML = Object.keys(grouped).map(function (groupName) {
          const rows = grouped[groupName].map(function (v) {
            const st = statusMap[v.status] || statusMap.pending;
            const isExp = Boolean(state.expandedVaccines[v.id]);
            return (
              '<article class="vaccine-item' + (v.status === "next" || v.status === "overdue" ? " is-next" : "") + '">' +
              '<div class="vaccine-top">' +
              '<div class="vaccine-info">' +
              '<span class="vaccine-name">' + esc(v.name) + '</span>' +
              '<span class="vaccine-age">' + esc(v.ageLabel) + " (" + esc(v.dose) + ')</span>' +
              '<div class="chip-row" style="margin-top:6px;">' +
              '<span class="chip ' + st.cls + '">' + esc(st.text) + '</span>' +
              '<button type="button" class="btn btn-quiet btn-sm" data-expand-vac="' + esc(v.id) + '" aria-expanded="' + String(isExp) + '">' + (isExp ? "Tutup" : "Detail") + '</button>' +
              '<button type="button" class="btn btn-quiet btn-sm" data-edit-vac="' + esc(v.id) + '">Ubah</button>' +
              '</div></div>' +
              '<button type="button" class="status-cycle-btn" data-toggle-vac="' + esc(v.id) + '" data-status="' + (v.status === "done" ? "bisa" : (v.status === "next" ? "mulai" : "belum")) + '">' +
              (v.status === "done" ? "Sudah" : "Tandai") +
              '</button>' +
              '</div>' +
              '<div class="vaccine-details" ' + (isExp ? "" : "hidden") + '>' +
              '<span><strong>Tanggal:</strong> ' + esc(v.date ? formatDateId(v.date) : "Belum diisi") + '</span>' +
              '<span><strong>Tempat:</strong> ' + esc(v.place || "Belum diisi") + '</span>' +
              '<span><strong>Catatan KIPI:</strong> ' + esc(v.kipi || "Tidak ada catatan") + '</span>' +
              '</div>' +
              '</article>'
            );
          }).join("");
          return '<div><h2 class="vaccine-group-title">' + esc(groupName) + '</h2><div class="vaccine-list">' + rows + '</div></div>';
        }).join("") +
        '<div style="margin-top:6px;"><button type="button" class="btn btn-secondary" id="btn-add-custom-vac">+ Tambah vaksin lain</button></div>';
      }
    } else if (state.healthTab === "sicklog") {
      const child = getActiveChild();
      const allergyBox =
        '<div class="notice-box"><strong>Alergi tercatat:</strong> ' + esc(child.allergy || "Belum ada catatan alergi") +
        ' <button type="button" class="btn btn-quiet btn-sm" data-edit-profile-trigger="1" style="margin-left:8px;min-height:36px;">Ubah di profil</button></div>';
      const sickItems = state.data.healthLogs
        .filter(function (l) { return l.kind === "sakit"; })
        .sort(function (a, b) { return String(b.date || "").localeCompare(String(a.date || "")); });

      const sickEl = document.getElementById("health-sicklog-panel");
      if (!sickItems.length) {
        sickEl.innerHTML =
          allergyBox +
          '<div class="state-panel">' +
          blobSvg("Belum ada catatan sakit") +
          '<h2>Belum ada catatan sakit</h2>' +
          '<p>Catat gejala, suhu tubuh, obat dan dosisnya saat dibutuhkan agar mudah ditunjukkan ke dokter.</p>' +
          '<button type="button" class="btn btn-primary" data-open-log="health">+ Catat sakit</button>' +
          '</div>';
      } else {
        sickEl.innerHTML = allergyBox + sickItems.map(function (s) {
          return (
            '<article class="card card-tight" data-item-id="' + esc(s.id) + '">' +
            '<div class="history-top"><strong>' + esc(s.title) + '</strong><span class="chip chip-accent tabular">' +
            esc(formatDateId(s.date)) + (s.endDate ? " s/d " + esc(formatDateId(s.endDate)) : "") +
            '</span></div>' +
            '<p style="margin-top:8px;font-size:0.88rem;">' +
            (s.temp ? 'Suhu: <strong class="tabular">' + esc(s.temp) + ' C</strong>. ' : '') +
            (s.medicine ? 'Obat: ' + esc(s.medicine) + '. ' : '') +
            (s.doctorVisit ? 'Ke dokter: ' + esc(s.doctorVisit) + '. ' : '') +
            '</p>' +
            (s.note ? '<p class="screen-sub" style="margin-top:4px;">' + esc(s.note) + '</p>' : '') +
            '<div class="history-actions" style="margin-top:10px;">' +
            '<button type="button" class="btn btn-quiet btn-sm" data-delete-health="' + esc(s.id) + '">Hapus</button>' +
            '</div></article>'
          );
        }).join("");
      }
    } else {
      const items = state.data.healthLogs
        .filter(function (l) { return l.kind === "gigi" || l.kind === "kontrol"; })
        .sort(function (a, b) { return String(b.date || "").localeCompare(String(a.date || "")); });

      const teethEl = document.getElementById("health-teeth-panel");
      const topRow =
        '<div class="section-head"><h2>Gigi tumbuh &amp; kontrol rutin</h2>' +
        '<button type="button" class="btn btn-primary btn-sm" id="btn-add-tooth">+ Catat gigi / kontrol</button></div>';

      if (!items.length) {
        teethEl.innerHTML = topRow +
          '<div class="state-panel">' +
          blobSvg("Belum ada catatan gigi dan kontrol") +
          '<h2>Belum ada catatan gigi atau kontrol</h2>' +
          '<p>Catat tanggal gigi tumbuh atau kunjungan kontrol rutin dokter dan posyandu.</p>' +
          '<button type="button" class="btn btn-primary" id="btn-add-tooth-empty">+ Catat gigi / kontrol</button>' +
          '</div>';
      } else {
        teethEl.innerHTML = topRow + items.map(function (it) {
          return (
            '<article class="card card-tight" data-item-id="' + esc(it.id) + '">' +
            '<div class="history-top">' +
            '<span class="chip chip-accent">' + (it.kind === "gigi" ? "Tumbuh gigi" : "Kontrol rutin") + '</span>' +
            '<span class="memory-date tabular">' + esc(formatDateId(it.date)) + '</span>' +
            '</div>' +
            '<p style="margin-top:8px;font-weight:700;">' + esc(it.title) + '</p>' +
            (it.note ? '<p class="screen-sub">' + esc(it.note) + '</p>' : '') +
            '<div class="history-actions" style="margin-top:10px;">' +
            '<button type="button" class="btn btn-quiet btn-sm" data-delete-health="' + esc(it.id) + '">Hapus</button>' +
            '</div></article>'
          );
        }).join("");
      }
    }
  }

  /* ---------- Screen 5: Memori ---------- */
  function renderMemories() {
    document.querySelectorAll("[data-mem-filter]").forEach(function (btn) {
      btn.setAttribute("aria-pressed", String(btn.dataset.memFilter === state.memFilter));
    });

    let list = state.data.memories.slice().sort(function (a, b) {
      return String(b.date || "").localeCompare(String(a.date || ""));
    });
    if (state.memFilter === "first") {
      list = list.filter(function (m) { return m.isFirst; });
    }

    const el = document.getElementById("memories-timeline");
    if (!list.length) {
      el.innerHTML =
        '<div class="state-panel">' +
        blobSvg("Belum ada momen tersimpan") +
        '<h2>Belum ada momen tersimpan</h2>' +
        '<p>Tulis satu cerita singkat atau simpan foto momen pertama kali agar tidak lupa nanti.</p>' +
        '<button type="button" class="btn btn-primary" data-open-log="memory">+ Tambah momen</button>' +
        '</div>';
      return;
    }

    el.innerHTML = list.map(function (m) {
      const photoSrc = safeImgSrc(m.photoDataUrl);
      const enterCls = m.id === state.justAddedId ? " is-item-enter" : "";
      return (
        '<article class="memory-card' + enterCls + '" data-item-id="' + esc(m.id) + '">' +
        '<span class="memory-dot" aria-hidden="true"></span>' +
        '<div class="memory-head">' +
        '<span class="memory-date tabular">' + esc(formatDateId(m.date)) + '</span>' +
        (m.isFirst ? '<span class="chip chip-accent">Pertama kali</span>' : '<span class="chip chip-muted">Momen</span>') +
        '</div>' +
        '<h2>' + esc(m.title) + '</h2>' +
        '<p class="memory-story">' + esc(m.story) + '</p>' +
        (photoSrc
          ? '<button type="button" data-zoom-photo="' + esc(m.id) + '" style="border:0;padding:0;background:transparent;width:100%;" aria-label="Perbesar foto ' + esc(m.title) + '">' +
            '<img class="memory-photo-img" src="' + photoSrc + '" alt="Foto momen ' + esc(m.title) + '">' +
            '</button>'
          : '') +
        '<div class="history-actions">' +
        '<button type="button" class="btn btn-quiet btn-sm" data-edit-memory="' + esc(m.id) + '">Ubah</button>' +
        '<button type="button" class="btn btn-quiet btn-sm" data-delete-memory="' + esc(m.id) + '">Hapus</button>' +
        '</div>' +
        '</article>'
      );
    }).join("");
    state.justAddedId = null;
  }

  /* ---------- Screen 6: Harian & Kebutuhan ---------- */
  function renderDaily() {
    document.querySelectorAll("[data-daily-tab]").forEach(function (btn) {
      btn.setAttribute("aria-selected", String(btn.dataset.dailyTab === state.dailyTab));
    });
    document.getElementById("daily-logs-panel").hidden = state.dailyTab !== "logs";
    document.getElementById("daily-needs-panel").hidden = state.dailyTab !== "needs";

    if (state.dailyTab === "logs") {
      document.querySelectorAll("[data-daily-filter]").forEach(function (btn) {
        btn.setAttribute("aria-pressed", String(btn.dataset.dailyFilter === state.dailyFilter));
      });
      let logs = state.data.dailyLogs.slice().sort(function (a, b) {
        return String(b.date || "").localeCompare(String(a.date || ""));
      });
      if (state.dailyFilter !== "all") {
        logs = logs.filter(function (l) { return l.category === state.dailyFilter; });
      }
      const listEl = document.getElementById("daily-log-list");
      if (!logs.length) {
        listEl.innerHTML =
          '<div class="state-panel">' +
          blobSvg("Belum ada log harian") +
          '<h2>Belum ada catatan harian</h2>' +
          '<p>Log ringan ini opsional. Catat jam tidur, makan, toilet training, atau screen time seperlunya.</p>' +
          '<button type="button" class="btn btn-primary" data-open-mode="daily-add">+ Catat harian</button>' +
          '</div>';
      } else {
        listEl.innerHTML = logs.map(function (l) {
          return (
            '<article class="history-row" data-item-id="' + esc(l.id) + '">' +
            '<div class="history-top">' +
            '<span class="chip chip-accent">' + esc(DAILY_CAT_LABELS[l.category] || l.category) + '</span>' +
            '<span class="memory-date tabular">' + esc(formatDateId(l.date)) + '</span>' +
            '</div>' +
            '<strong>' + esc(l.detail) + '</strong>' +
            (l.note ? '<p class="screen-sub" style="margin:0;">' + esc(l.note) + '</p>' : '') +
            '<div class="history-actions">' +
            '<button type="button" class="btn btn-quiet btn-sm" data-delete-daily="' + esc(l.id) + '">Hapus</button>' +
            '</div></article>'
          );
        }).join("");
      }
    } else {
      const child = getActiveChild();
      const stocks = state.data.needs.filter(function (n) { return n.kind === "stok"; });
      const wishes = state.data.needs.filter(function (n) { return n.kind === "wishlist"; });
      const stockStatusLabel = { aman: "Aman", menipis: "Menipis", habis: "Habis" };

      const sizeCard =
        '<article class="card">' +
        '<div class="screen-head" style="margin-bottom:10px;">' +
        '<h2>Ukuran sekarang</h2>' +
        '<button type="button" class="btn btn-quiet btn-sm" data-open-mode="sizes-edit">Ubah ukuran</button>' +
        '</div>' +
        '<div class="metrics-strip">' +
        '<div class="metric-box"><div class="metric-box-label">Baju</div><div class="metric-box-val">' + esc(child.clothingSize || "-") + '</div></div>' +
        '<div class="metric-box"><div class="metric-box-label">Sepatu</div><div class="metric-box-val">' + esc(child.shoeSize || "-") + '</div></div>' +
        '<div class="metric-box"><div class="metric-box-label">Popok</div><div class="metric-box-val">' + esc(child.diaperSize || "-") + '</div></div>' +
        '</div></article>';

      const stockCard =
        '<article class="card">' +
        '<div class="screen-head" style="margin-bottom:12px;">' +
        '<h2>Stok kebutuhan (susu, popok, vitamin)</h2>' +
        '<button type="button" class="btn btn-primary btn-sm" data-open-mode="stock-add">+ Tambah stok</button>' +
        '</div>' +
        (stocks.length
          ? '<div class="milestone-list">' + stocks.map(function (s) {
              const stKey = s.status || "aman";
              const btnStatus = stKey === "aman" ? "bisa" : (stKey === "menipis" ? "mulai" : "belum");
              return (
                '<div class="milestone-item" data-item-id="' + esc(s.id) + '">' +
                '<div class="milestone-body">' +
                '<span class="milestone-title">' + esc(s.title) + '</span>' +
                '<div class="milestone-meta">' +
                (s.qty ? '<span>' + esc(s.qty) + '</span>' : '') +
                '<button type="button" class="btn btn-quiet btn-sm" data-delete-need="' + esc(s.id) + '" style="min-height:34px;padding:3px 9px;font-size:0.78rem;">Hapus</button>' +
                '</div></div>' +
                '<button type="button" class="status-cycle-btn" data-cycle-stock="' + esc(s.id) + '" data-status="' + btnStatus + '">' + esc(stockStatusLabel[stKey] || stKey) + '</button>' +
                '</div>'
              );
            }).join("") + '</div>'
          : '<p class="screen-sub">Belum ada stok dicatat.</p>') +
        '</article>';

      const wishCard =
        '<article class="card">' +
        '<div class="screen-head" style="margin-bottom:12px;">' +
        '<h2>Wishlist (mainan, buku, baju)</h2>' +
        '<button type="button" class="btn btn-secondary btn-sm" data-open-mode="wishlist-add">+ Tambah wishlist</button>' +
        '</div>' +
        (wishes.length
          ? '<div class="milestone-list">' + wishes.map(function (w) {
              return (
                '<div class="milestone-item" data-item-id="' + esc(w.id) + '">' +
                '<div class="milestone-body">' +
                '<span class="milestone-title" style="' + (w.bought ? "text-decoration:line-through;opacity:0.65;" : "") + '">' + esc(w.title) + '</span>' +
                '<div class="milestone-meta">' +
                (w.size ? '<span class="chip chip-muted">Ukuran ' + esc(w.size) + '</span>' : '') +
                '<button type="button" class="btn btn-quiet btn-sm" data-delete-need="' + esc(w.id) + '" style="min-height:34px;padding:3px 9px;font-size:0.78rem;">Hapus</button>' +
                '</div></div>' +
                '<button type="button" class="status-cycle-btn" data-toggle-wish="' + esc(w.id) + '" data-status="' + (w.bought ? "bisa" : "belum") + '">' + (w.bought ? "Dibeli" : "Belum") + '</button>' +
                '</div>'
              );
            }).join("") + '</div>'
          : '<p class="screen-sub">Belum ada wishlist dicatat.</p>') +
        '</article>';

      document.getElementById("daily-needs-panel").innerHTML = sizeCard + stockCard + wishCard;
    }
  }

  /* ---------- Screen 7: Profil ---------- */
  function renderProfile() {
    const p = getActiveChild();
    const initial = (p.nickname || p.fullName || "A").trim().charAt(0).toUpperCase() || "A";
    const avatarBox = document.getElementById("profile-avatar-box");
    const photoSrc = safeImgSrc(p.photoDataUrl);
    avatarBox.innerHTML = photoSrc ? '<img src="' + photoSrc + '" alt="Foto profil anak">' : esc(initial);

    document.getElementById("profile-display-name").textContent = p.nickname || "Belum diisi";
    document.getElementById("profile-fullname-sub").textContent = p.fullName || "Nama lengkap belum diisi";

    function dlRows(pairs) {
      return pairs.map(function (pair) {
        return '<div class="dl-row"><dt>' + esc(pair[0]) + '</dt><dd>' + esc(pair[1] || "Belum diisi") + '</dd></div>';
      }).join("");
    }

    const genderLabel = p.gender === "P" ? "Perempuan" : (p.gender === "L" ? "Laki-laki" : "Belum diisi");
    const ageParts = p.birthDate ? calcAgeParts(p.birthDate) : null;
    const dobText = p.birthDate
      ? formatDateId(p.birthDate) + (ageParts ? " (" + ageParts.years + " thn " + ageParts.months + " bln)" : "")
      : "Belum diisi";

    document.getElementById("profile-basic-list").innerHTML = dlRows([
      ["Nama panggilan", p.nickname],
      ["Nama lengkap", p.fullName],
      ["Tanggal lahir", dobText],
      ["Jenis kelamin", genderLabel]
    ]);
    document.getElementById("profile-health-list").innerHTML = dlRows([
      ["Golongan darah", p.bloodType],
      ["Alergi", p.allergy],
      ["Dokter, RS, atau posyandu", p.clinic],
      ["Kontak darurat", p.emergencyContact]
    ]);
    document.getElementById("profile-notes-list").innerHTML = dlRows([
      ["Catatan penting", p.notes],
      ["Ukuran baju / sepatu / popok", [p.clothingSize || "-", p.shoeSize || "-", p.diaperSize || "-"].join(" / ")]
    ]);

    updatePwaStatusText();
  }

  function updatePwaStatusText() {
    const el = document.getElementById("pwa-status-text");
    if (!el) return;
    const online = navigator.onLine ? "Online" : "Offline";
    const swActive = navigator.serviceWorker && navigator.serviceWorker.controller ? "Service worker aktif (siap offline)" : "Mempersiapkan cache offline";
    el.textContent = "Status koneksi: " + online + ". " + swActive + ".";
  }

  function renderActiveScreen() {
    if (state.screen === "home") renderHome();
    else if (state.screen === "growth") renderGrowth();
    else if (state.screen === "milestones") renderMilestones();
    else if (state.screen === "immunization") renderImmunization();
    else if (state.screen === "memories") renderMemories();
    else if (state.screen === "daily") renderDaily();
    else if (state.screen === "profile") renderProfile();
  }

  /* ---------- Dialog Helpers ---------- */
  function openDialog(dialogId, triggerEl) {
    state.lastFocusEl = triggerEl || document.activeElement;
    const dlg = document.getElementById(dialogId);
    dlg.classList.remove("is-closing");
    if (typeof dlg.showModal === "function") {
      if (!dlg.open) dlg.showModal();
    } else {
      dlg.setAttribute("open", "");
    }
    if (dialogId === "quick-log-dialog") {
      fabEl.classList.add("is-expanded");
    }
  }

  function closeDialog(dialogId) {
    const dlg = document.getElementById(dialogId);
    if (!dlg) return;
    if (dialogId === "quick-log-dialog") {
      fabEl.classList.remove("is-expanded");
    }
    function finishClose() {
      dlg.classList.remove("is-closing");
      if (typeof dlg.close === "function" && dlg.open) {
        dlg.close();
      } else {
        dlg.removeAttribute("open");
      }
      if (state.lastFocusEl && typeof state.lastFocusEl.focus === "function") {
        state.lastFocusEl.focus();
      }
    }
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches || !dlg.open) {
      finishClose();
      return;
    }
    dlg.classList.add("is-closing");
    setTimeout(finishClose, 160);
  }

  function openConfirm(title, msg, okLabel, onConfirm) {
    document.getElementById("confirm-dialog-title").textContent = title;
    document.getElementById("confirm-dialog-msg").textContent = msg;
    document.getElementById("confirm-dialog-ok").textContent = okLabel || "Lanjutkan";
    state.pendingConfirmFn = onConfirm;
    openDialog("confirm-dialog");
  }

  /* ---------- Contextual Quick Log & Detail Modal ---------- */
  function renderQuickLogFields(mode, tab, itemId) {
    state.modalMode = mode;
    if (tab) state.activeLogTab = tab;
    state.editingId = itemId || null;

    const tabsEl = document.getElementById("quick-log-tabs");
    const err = document.getElementById("quick-log-error");
    err.hidden = true;
    err.textContent = "";

    const showQuickTabs = mode === "quick";
    tabsEl.hidden = !showQuickTabs;
    if (showQuickTabs) {
      document.querySelectorAll("[data-log-tab]").forEach(function (btn) {
        btn.setAttribute("aria-selected", String(btn.dataset.logTab === state.activeLogTab));
      });
    }

    const titleMap = {
      "growth-edit": "Ubah pengukuran",
      "milestone-detail": "Catatan milestone",
      "vaccine-edit": "Catat imunisasi",
      "vaccine-custom": "Tambah vaksin lain",
      "stim-detail": "Reaksi stimulasi",
      "daily-add": "Catat harian",
      "stock-add": "Tambah stok kebutuhan",
      "wishlist-add": "Tambah wishlist",
      "tooth-add": "Catat gigi atau kontrol",
      "sizes-edit": "Ubah ukuran sekarang",
      "memory-edit": "Ubah momen"
    };
    document.getElementById("quick-log-title").textContent = titleMap[mode] || "Catat cepat";

    const wrap = document.getElementById("quick-log-fields");
    const child = getActiveChild();
    const effectiveKind = mode === "quick" ? state.activeLogTab : mode;

    if (effectiveKind === "growth" || effectiveKind === "growth-edit") {
      const rec = itemId ? state.data.measurements.find(function (r) { return r.id === itemId; }) : null;
      const ageParts = child.birthDate ? calcAgeParts(child.birthDate) : null;
      const defaultAge = rec ? rec.ageMonths : (ageParts ? ageParts.totalMonths : "");
      wrap.innerHTML =
        '<div class="form-grid">' +
        '<div class="field"><label for="ql-date">Tanggal ukur</label><input id="ql-date" name="date" type="date" value="' + esc(rec ? rec.date : todayIso()) + '" required></div>' +
        '<div class="field"><label for="ql-age">Usia (bulan' + (child.birthDate ? ", otomatis" : "") + ')</label><input id="ql-age" name="ageMonths" type="number" step="0.1" min="0" max="72" value="' + esc(defaultAge) + '" ' + (child.birthDate ? "" : "required") + '></div>' +
        '<div class="field"><label for="ql-weight">Berat badan (kg)</label><input id="ql-weight" name="weight" type="number" step="0.1" min="1" max="40" value="' + esc(rec ? rec.weight : "") + '" required></div>' +
        '<div class="field"><label for="ql-height">Tinggi badan (cm)</label><input id="ql-height" name="height" type="number" step="0.1" min="35" max="150" value="' + esc(rec ? rec.height : "") + '" required></div>' +
        '<div class="field"><label for="ql-head">Lingkar kepala (cm, opsional)</label><input id="ql-head" name="head" type="number" step="0.1" min="25" max="65" value="' + esc(rec && rec.head ? rec.head : "") + '"></div>' +
        '<div class="field"><label for="ql-source">Sumber ukur</label><select id="ql-source" name="source">' +
        '<option value="Posyandu"' + (!rec || rec.source === "Posyandu" ? " selected" : "") + '>Posyandu</option>' +
        '<option value="Rumah"' + (rec && rec.source === "Rumah" ? " selected" : "") + '>Rumah</option>' +
        '<option value="Dokter"' + (rec && rec.source === "Dokter" ? " selected" : "") + '>Dokter</option>' +
        '</select></div></div>';
    } else if (effectiveKind === "milestone") {
      wrap.innerHTML =
        '<div class="form-grid">' +
        '<div class="field field-full"><label for="ql-ms-title">Kemampuan baru yang diamati</label><input id="ql-ms-title" name="title" type="text" required></div>' +
        '<div class="field"><label for="ql-ms-band">Rentang usia</label><select id="ql-ms-band" name="ageBand">' +
        window.AruData.AGE_BANDS.map(function (b) {
          return '<option value="' + b + '"' + (b === state.ageBand ? " selected" : "") + '>' + b + ' bln</option>';
        }).join("") +
        '</select></div>' +
        '<div class="field"><label for="ql-ms-domain">Domain</label><select id="ql-ms-domain" name="domain">' +
        '<option value="motorik-kasar">Motorik kasar</option><option value="motorik-halus">Motorik halus</option><option value="bahasa">Bahasa</option><option value="sosial">Sosial</option></select></div>' +
        '<div class="field"><label for="ql-ms-status">Status</label><select id="ql-ms-status" name="status">' +
        '<option value="mulai">Mulai</option><option value="bisa">Bisa</option><option value="belum">Belum</option></select></div>' +
        '<div class="field"><label for="ql-ms-date">Tanggal (opsional)</label><input id="ql-ms-date" name="date" type="date" value="' + esc(todayIso()) + '"></div>' +
        '<div class="field field-full"><label for="ql-ms-note">Catatan singkat (opsional)</label><input id="ql-ms-note" name="note" type="text"></div>' +
        '</div>';
    } else if (effectiveKind === "milestone-detail") {
      const items = getMergedMilestones(state.ageBand);
      const item = items.find(function (m) { return m.id === itemId; }) ||
        state.data.milestones.find(function (m) { return m.id === itemId; });
      if (!item) return;
      state.tempPhotoDataUrl = safeImgSrc(item.photoDataUrl);
      wrap.innerHTML =
        '<div class="form-grid">' +
        '<p class="field-full" style="font-weight:700;">' + esc(item.title) + '</p>' +
        '<div class="field"><label for="ql-ms-dstat">Status</label><select id="ql-ms-dstat" name="status">' +
        '<option value="belum"' + (item.status === "belum" ? " selected" : "") + '>Belum</option>' +
        '<option value="mulai"' + (item.status === "mulai" ? " selected" : "") + '>Mulai</option>' +
        '<option value="bisa"' + (item.status === "bisa" ? " selected" : "") + '>Bisa</option>' +
        '</select></div>' +
        '<div class="field"><label for="ql-ms-ddate">Tanggal bisa</label><input id="ql-ms-ddate" name="date" type="date" value="' + esc(item.date || "") + '"></div>' +
        '<div class="field field-full"><label for="ql-ms-dnote">Catatan</label><textarea id="ql-ms-dnote" name="note">' + esc(item.note || "") + '</textarea></div>' +
        '<div class="field field-full"><label for="ql-photo-file">Foto pendukung (opsional)</label>' +
        '<div class="photo-preview-box">' +
        '<img id="ql-photo-preview" class="photo-preview-thumb" src="' + esc(state.tempPhotoDataUrl) + '" alt="Pratinjau foto" ' + (state.tempPhotoDataUrl ? "" : "hidden") + '>' +
        '<input id="ql-photo-file" type="file" accept="image/*" style="flex:1;min-width:170px;">' +
        '<button type="button" class="btn btn-quiet btn-sm" id="btn-remove-ql-photo" ' + (state.tempPhotoDataUrl ? "" : "hidden") + '>Hapus foto</button>' +
        '</div></div></div>';
    } else if (effectiveKind === "health") {
      wrap.innerHTML =
        '<div class="form-grid">' +
        '<div class="field field-full"><label for="ql-h-sym">Keluhan atau gejala</label><input id="ql-h-sym" name="title" type="text" placeholder="Contoh: demam atau batuk pilek" required></div>' +
        '<div class="field"><label for="ql-h-date">Tanggal mulai</label><input id="ql-h-date" name="date" type="date" value="' + esc(todayIso()) + '" required></div>' +
        '<div class="field"><label for="ql-h-end">Tanggal selesai (opsional)</label><input id="ql-h-end" name="endDate" type="date"></div>' +
        '<div class="field"><label for="ql-h-temp">Suhu tubuh C (opsional)</label><input id="ql-h-temp" name="temp" type="text" placeholder="37.5"></div>' +
        '<div class="field"><label for="ql-h-doc">Kunjungan dokter</label><select id="ql-h-doc" name="doctorVisit"><option value="Tidak">Belum ke dokter</option><option value="Ya">Sudah ke dokter</option></select></div>' +
        '<div class="field field-full"><label for="ql-h-med">Obat dan dosis</label><input id="ql-h-med" name="medicine" type="text" placeholder="Contoh: parasetamol 5 ml"></div>' +
        '<div class="field field-full"><label for="ql-h-note">Catatan tambahan</label><textarea id="ql-h-note" name="note"></textarea></div>' +
        '</div>';
    } else if (effectiveKind === "memory" || effectiveKind === "memory-edit") {
      const mem = itemId ? state.data.memories.find(function (m) { return m.id === itemId; }) : null;
      state.tempPhotoDataUrl = mem ? safeImgSrc(mem.photoDataUrl) : "";
      wrap.innerHTML =
        '<div class="form-grid">' +
        '<div class="field"><label for="ql-m-date">Tanggal momen</label><input id="ql-m-date" name="date" type="date" value="' + esc(mem ? mem.date : todayIso()) + '" required></div>' +
        '<div class="field"><label for="ql-m-title">Judul momen</label><input id="ql-m-title" name="title" type="text" value="' + esc(mem ? mem.title : "") + '" required></div>' +
        '<div class="field field-full"><label for="ql-m-story">Cerita singkat</label><textarea id="ql-m-story" name="story" required>' + esc(mem ? mem.story : "") + '</textarea></div>' +
        '<div class="field field-full"><label for="ql-photo-file">Foto momen (opsional, dikompres otomatis)</label>' +
        '<div class="photo-preview-box">' +
        '<img id="ql-photo-preview" class="photo-preview-thumb" src="' + esc(state.tempPhotoDataUrl) + '" alt="Pratinjau foto" ' + (state.tempPhotoDataUrl ? "" : "hidden") + '>' +
        '<input id="ql-photo-file" type="file" accept="image/*" style="flex:1;min-width:170px;">' +
        '<button type="button" class="btn btn-quiet btn-sm" id="btn-remove-ql-photo" ' + (state.tempPhotoDataUrl ? "" : "hidden") + '>Hapus foto</button>' +
        '</div></div>' +
        '<div class="field field-full"><label style="display:inline-flex;align-items:center;gap:8px;min-height:44px;"><input type="checkbox" name="isFirst" value="1"' + (mem && mem.isFirst ? " checked" : "") + '> Tandai sebagai "Pertama kali"</label></div>' +
        '</div>';
    } else if (effectiveKind === "vaccine-edit") {
      const vac = getMergedVaccines().find(function (v) { return v.id === itemId; });
      if (!vac) return;
      wrap.innerHTML =
        '<div class="form-grid">' +
        '<p class="field-full" style="font-weight:700;">' + esc(vac.name) + ' (' + esc(vac.dose) + ')</p>' +
        '<div class="field"><label for="ql-v-stat">Status</label><select id="ql-v-stat" name="status">' +
        '<option value="pending"' + (vac.status === "pending" ? " selected" : "") + '>Belum diisi</option>' +
        '<option value="next"' + (vac.status === "next" || vac.status === "overdue" ? " selected" : "") + '>Berikutnya</option>' +
        '<option value="done"' + (vac.status === "done" ? " selected" : "") + '>Sudah</option>' +
        '</select></div>' +
        '<div class="field"><label for="ql-v-date">Tanggal diberikan</label><input id="ql-v-date" name="date" type="date" value="' + esc(vac.date || "") + '"></div>' +
        '<div class="field field-full"><label for="ql-v-place">Tempat (RS / klinik / posyandu)</label><input id="ql-v-place" name="place" type="text" value="' + esc(vac.place || "") + '"></div>' +
        '<div class="field field-full"><label for="ql-v-kipi">Catatan KIPI / reaksi</label><textarea id="ql-v-kipi" name="kipi">' + esc(vac.kipi || "") + '</textarea></div>' +
        '</div>';
    } else if (effectiveKind === "vaccine-custom") {
      wrap.innerHTML =
        '<div class="form-grid">' +
        '<div class="field field-full"><label for="ql-vc-name">Nama vaksin</label><input id="ql-vc-name" name="name" type="text" required></div>' +
        '<div class="field"><label for="ql-vc-dose">Dosis</label><input id="ql-vc-dose" name="dose" type="text" value="Dosis tambahan"></div>' +
        '<div class="field"><label for="ql-vc-age">Usia anjuran</label><input id="ql-vc-age" name="ageLabel" type="text" value="Sesuai dokter"></div>' +
        '<div class="field"><label for="ql-vc-date">Tanggal diberikan</label><input id="ql-vc-date" name="date" type="date" value="' + esc(todayIso()) + '"></div>' +
        '<div class="field"><label for="ql-vc-place">Tempat</label><input id="ql-vc-place" name="place" type="text"></div>' +
        '<div class="field field-full"><label for="ql-vc-kipi">Catatan KIPI</label><input id="ql-vc-kipi" name="kipi" type="text"></div>' +
        '</div>';
    } else if (effectiveKind === "stim-detail") {
      const s = getMergedStimulations(state.stimAgeBand).find(function (x) { return x.id === itemId; });
      if (!s) return;
      wrap.innerHTML =
        '<div class="form-grid">' +
        '<p class="field-full" style="font-weight:700;">' + esc(s.title) + '</p>' +
        '<div class="field"><label for="ql-st-react">Reaksi anak</label><select id="ql-st-react" name="reaction">' +
        '<option value="Suka"' + (s.reaction === "Suka" ? " selected" : "") + '>Suka</option>' +
        '<option value="Biasa"' + (s.reaction === "Biasa" ? " selected" : "") + '>Biasa</option>' +
        '<option value="Kurang"' + (s.reaction === "Kurang" ? " selected" : "") + '>Kurang minat</option>' +
        '</select></div>' +
        '<div class="field"><label style="display:inline-flex;align-items:center;gap:8px;min-height:44px;margin-top:20px;"><input type="checkbox" name="tried" value="1"' + (s.tried ? " checked" : "") + '> Sudah dicoba</label></div>' +
        '<div class="field field-full"><label for="ql-st-note">Catatan reaksi</label><textarea id="ql-st-note" name="note">' + esc(s.note || "") + '</textarea></div>' +
        '</div>';
    } else if (effectiveKind === "daily-add") {
      wrap.innerHTML =
        '<div class="form-grid">' +
        '<div class="field"><label for="ql-d-cat">Kategori</label><select id="ql-d-cat" name="category">' +
        '<option value="tidur">Tidur</option><option value="makan">Makan</option><option value="toilet">Toilet training</option><option value="screen">Screen time</option><option value="aktivitas">Aktivitas</option>' +
        '</select></div>' +
        '<div class="field"><label for="ql-d-date">Tanggal</label><input id="ql-d-date" name="date" type="date" value="' + esc(todayIso()) + '" required></div>' +
        '<div class="field field-full"><label for="ql-d-det">Ringkasan (jam tidur, menu makan, durasi)</label><input id="ql-d-det" name="detail" type="text" placeholder="Contoh: Tidur 21:00 - 06:15" required></div>' +
        '<div class="field field-full"><label for="ql-d-note">Catatan (opsional)</label><input id="ql-d-note" name="note" type="text"></div>' +
        '</div>';
    } else if (effectiveKind === "stock-add") {
      wrap.innerHTML =
        '<div class="form-grid">' +
        '<div class="field field-full"><label for="ql-sk-title">Nama barang (susu, popok, vitamin)</label><input id="ql-sk-title" name="title" type="text" required></div>' +
        '<div class="field"><label for="ql-sk-qty">Jumlah / sisa</label><input id="ql-sk-qty" name="qty" type="text" placeholder="Contoh: Sisa 1 kaleng"></div>' +
        '<div class="field"><label for="ql-sk-stat">Status stok</label><select id="ql-sk-stat" name="status"><option value="aman">Aman</option><option value="menipis">Menipis</option><option value="habis">Habis</option></select></div>' +
        '</div>';
    } else if (effectiveKind === "wishlist-add") {
      wrap.innerHTML =
        '<div class="form-grid">' +
        '<div class="field field-full"><label for="ql-w-title">Nama mainan, buku, atau baju</label><input id="ql-w-title" name="title" type="text" required></div>' +
        '<div class="field field-full"><label for="ql-w-size">Ukuran / catatan (opsional)</label><input id="ql-w-size" name="size" type="text" placeholder="Contoh: 3T atau usia 2+ tahun"></div>' +
        '</div>';
    } else if (effectiveKind === "tooth-add") {
      wrap.innerHTML =
        '<div class="form-grid">' +
        '<div class="field"><label for="ql-t-kind">Jenis catatan</label><select id="ql-t-kind" name="kind"><option value="gigi">Tumbuh gigi</option><option value="kontrol">Kontrol rutin</option></select></div>' +
        '<div class="field"><label for="ql-t-date">Tanggal</label><input id="ql-t-date" name="date" type="date" value="' + esc(todayIso()) + '" required></div>' +
        '<div class="field field-full"><label for="ql-t-title">Gigi / nama klinik</label><input id="ql-t-title" name="title" type="text" placeholder="Contoh: Gigi taring kanan atas / Kontrol dr. anak" required></div>' +
        '<div class="field field-full"><label for="ql-t-note">Catatan (opsional)</label><textarea id="ql-t-note" name="note"></textarea></div>' +
        '</div>';
    } else if (effectiveKind === "sizes-edit") {
      wrap.innerHTML =
        '<div class="form-grid">' +
        '<div class="field"><label for="ql-sz-cloth">Ukuran baju</label><input id="ql-sz-cloth" name="clothingSize" type="text" value="' + esc(child.clothingSize || "") + '"></div>' +
        '<div class="field"><label for="ql-sz-shoe">Ukuran sepatu</label><input id="ql-sz-shoe" name="shoeSize" type="text" value="' + esc(child.shoeSize || "") + '"></div>' +
        '<div class="field field-full"><label for="ql-sz-diaper">Ukuran popok</label><input id="ql-sz-diaper" name="diaperSize" type="text" value="' + esc(child.diaperSize || "") + '"></div>' +
        '</div>';
    }
  }

  function openQuickLog(tab, triggerEl, mode, itemId) {
    renderQuickLogFields(mode || "quick", tab || "growth", itemId);
    openDialog("quick-log-dialog", triggerEl);
  }

  function openProfileEditor(triggerEl) {
    const p = getActiveChild();
    state.profileTempPhoto = safeImgSrc(p.photoDataUrl);
    const prev = document.getElementById("pf-photo-preview");
    const rmBtn = document.getElementById("btn-remove-pf-photo");
    if (state.profileTempPhoto) {
      prev.src = state.profileTempPhoto;
      prev.hidden = false;
      rmBtn.hidden = false;
    } else {
      prev.removeAttribute("src");
      prev.hidden = true;
      rmBtn.hidden = true;
    }
    document.getElementById("pf-photo").value = "";
    document.getElementById("pf-nick").value = p.nickname || "";
    document.getElementById("pf-full").value = p.fullName || "";
    document.getElementById("pf-dob").value = p.birthDate || "";
    document.getElementById("pf-gender").value = p.gender || "";
    document.getElementById("pf-blood").value = p.bloodType || "";
    document.getElementById("pf-cloth").value = p.clothingSize || "";
    document.getElementById("pf-shoe").value = p.shoeSize || "";
    document.getElementById("pf-diaper").value = p.diaperSize || "";
    document.getElementById("pf-allergy").value = p.allergy || "";
    document.getElementById("pf-clinic").value = p.clinic || "";
    document.getElementById("pf-emergency").value = p.emergencyContact || "";
    document.getElementById("pf-notes").value = p.notes || "";
    document.getElementById("profile-form-error").hidden = true;
    openDialog("profile-dialog", triggerEl);
  }

  /* ---------- Doctor Summary (1-page Modal + Print Sheet) ---------- */
  function buildDoctorSummaryHtml() {
    const p = getActiveChild();
    const ageParts = p.birthDate ? calcAgeParts(p.birthDate) : null;
    const measurements = getSortedMeasurements();
    const latestG = measurements[measurements.length - 1];
    const vaccines = getMergedVaccines();
    const doneVacs = vaccines.filter(function (v) { return v.status === "done"; });
    const pendingVacs = vaccines.filter(function (v) { return v.status === "next" || v.status === "overdue"; });
    const band = ageParts ? ageBandForMonths(ageParts.totalMonths) : state.ageBand;
    const msList = getMergedMilestones(band);
    const msDone = msList.filter(function (m) { return m.status === "bisa"; }).length;
    const sickLogs = state.data.healthLogs.filter(function (l) { return l.kind === "sakit"; }).slice(0, 4);

    const ageStr = ageParts
      ? ageParts.years + " thn " + ageParts.months + " bln " + ageParts.days + " hr"
      : "Belum diisi";

    const printHtml =
      '<div class="print-head">' +
      '<div><div class="print-title">Ringkasan Kesehatan Anak (AruKecil)</div>' +
      '<div class="print-meta">Dicetak lokal: ' + esc(formatDateId(todayIso())) + '</div></div>' +
      '<div class="print-meta">Catatan pribadi orang tua, bukan rekam medis resmi</div>' +
      '</div>' +
      '<div class="print-grid">' +
      '<div class="print-box"><h3>Identitas &amp; Alergi</h3>' +
      '<p><strong>Nama:</strong> ' + esc(p.nickname || "-") + (p.fullName ? " (" + esc(p.fullName) + ")" : "") + '</p>' +
      '<p><strong>Tanggal lahir / Usia:</strong> ' + esc(p.birthDate ? formatDateId(p.birthDate) : "-") + " / " + esc(ageStr) + '</p>' +
      '<p><strong>Gol. darah:</strong> ' + esc(p.bloodType || "-") + '</p>' +
      '<p><strong>Alergi:</strong> ' + esc(p.allergy || "Tidak ada catatan") + '</p>' +
      '<p><strong>Klinik / Kontak:</strong> ' + esc(p.clinic || "-") + " / " + esc(p.emergencyContact || "-") + '</p>' +
      '</div>' +
      '<div class="print-box"><h3>Pertumbuhan &amp; Perkembangan</h3>' +
      '<p><strong>Ukur terakhir:</strong> ' + (latestG ? esc(formatDateId(latestG.date) + ": BB " + fmtNum(latestG.weight) + " kg, TB " + fmtNum(latestG.height) + " cm, LK " + (latestG.head ? fmtNum(latestG.head) + " cm" : "-")) : "Belum ada data") + '</p>' +
      '<p><strong>IMT terakhir:</strong> ' + (latestG ? fmtNum(calcBmi(latestG.weight, latestG.height)) : "-") + '</p>' +
      '<p><strong>Milestone ' + esc(band) + ' bln:</strong> ' + msDone + " dari " + msList.length + ' poin ditandai bisa (referensi CDC/KPSP)</p>' +
      '<p><strong>Imunisasi tercatat sudah:</strong> ' + doneVacs.length + " dari " + vaccines.length + ' item</p>' +
      '</div></div>' +
      '<div class="print-grid">' +
      '<div class="print-box"><h3>Riwayat Ukur Terbaru</h3>' +
      (measurements.length
        ? '<table class="print-table"><thead><tr><th>Tanggal</th><th>Usia</th><th>BB</th><th>TB</th><th>LK</th></tr></thead><tbody>' +
          measurements.slice(-5).reverse().map(function (r) {
            return '<tr><td>' + esc(formatDateId(r.date)) + '</td><td>' + fmtNum(r.computedAgeMonths) + ' bln</td><td>' + fmtNum(r.weight) + ' kg</td><td>' + fmtNum(r.height) + ' cm</td><td>' + (r.head ? fmtNum(r.head) + ' cm' : '-') + '</td></tr>';
          }).join("") +
          '</tbody></table>'
        : '<p>Belum ada riwayat ukur.</p>') +
      '</div>' +
      '<div class="print-box"><h3>Imunisasi Berikutnya &amp; Riwayat Sakit</h3>' +
      '<p><strong>Berikutnya / perlu cek Buku KIA:</strong> ' + (pendingVacs.length ? pendingVacs.slice(0, 4).map(function (v) { return esc(v.name); }).join(", ") : "Tidak ada yang tertunda") + '</p>' +
      (sickLogs.length
        ? '<table class="print-table" style="margin-top:4px;"><thead><tr><th>Tanggal</th><th>Keluhan</th><th>Obat</th></tr></thead><tbody>' +
          sickLogs.map(function (s) {
            return '<tr><td>' + esc(formatDateId(s.date)) + '</td><td>' + esc(s.title) + '</td><td>' + esc(s.medicine || "-") + '</td></tr>';
          }).join("") +
          '</tbody></table>'
        : '<p style="margin-top:4px;">Belum ada catatan sakit.</p>') +
      '</div></div>' +
      '<div class="print-foot">Sumber: catatan lokal orang tua di perangkat via AruKecil PWA. Seluruh status imunisasi dan milestone bersifat referensi checklist.</div>';

    document.getElementById("print-sheet").innerHTML = printHtml;

    return (
      '<dl class="dl-list">' +
      '<div class="dl-row"><dt>Nama anak</dt><dd>' + esc(p.nickname || "Belum diisi") + (p.fullName ? " (" + esc(p.fullName) + ")" : "") + '</dd></div>' +
      '<div class="dl-row"><dt>Tanggal lahir dan usia</dt><dd>' + esc(p.birthDate ? formatDateId(p.birthDate) : "Belum diisi") + " (" + esc(ageStr) + ')</dd></div>' +
      '<div class="dl-row"><dt>Alergi dan golongan darah</dt><dd>' + esc(p.allergy || "Belum ada catatan") + ", Gol. darah: " + esc(p.bloodType || "-") + '</dd></div>' +
      '<div class="dl-row"><dt>Pengukuran terakhir</dt><dd class="tabular">' + (latestG ? esc(formatDateId(latestG.date)) + ": BB " + fmtNum(latestG.weight) + " kg, TB " + fmtNum(latestG.height) + " cm" : "Belum ada catatan") + '</dd></div>' +
      '<div class="dl-row"><dt>Imunisasi tercatat</dt><dd class="tabular">' + doneVacs.length + " dari " + vaccines.length + " jadwal referensi ditandai sudah" + '</dd></div>' +
      '<div class="dl-row"><dt>Milestone ' + esc(band) + ' bulan</dt><dd class="tabular">' + msDone + " dari " + msList.length + " poin ditandai bisa" + '</dd></div>' +
      '</dl>'
    );
  }

  function openDoctorSummary(triggerEl) {
    document.getElementById("doctor-summary-content").innerHTML = buildDoctorSummaryHtml();
    openDialog("summary-dialog", triggerEl);
  }

  /* ---------- Form Submissions & IndexedDB Persistence ---------- */
  async function persistAndRefresh(toastMsg) {
    renderActiveScreen();
    if (state.screen !== "home") renderHome();
    if (toastMsg) showToast(toastMsg);
  }

  document.getElementById("quick-log-form").addEventListener("submit", async function (e) {
    e.preventDefault();
    const fd = new FormData(e.target);
    const err = document.getElementById("quick-log-error");
    err.hidden = true;
    const kind = state.modalMode === "quick" ? state.activeLogTab : state.modalMode;

    try {
      if (kind === "growth" || kind === "growth-edit") {
        const date = String(fd.get("date") || "").trim();
        const weight = Number(fd.get("weight"));
        const height = Number(fd.get("height"));
        const headRaw = String(fd.get("head") || "").trim();
        const head = headRaw ? Number(headRaw) : 0;
        const source = String(fd.get("source") || "Rumah");
        const child = getActiveChild();
        let ageMonths = Number(fd.get("ageMonths"));
        if (child.birthDate && date) {
          const pts = calcAgeParts(child.birthDate, parseIsoLocal(date) || new Date());
          if (pts) ageMonths = pts.totalMonths;
        }
        if (!date || !weight || !height || (!child.birthDate && !fd.get("ageMonths"))) {
          err.textContent = "Isi tanggal, berat badan, dan tinggi badan (serta usia bulan jika tanggal lahir belum diisi).";
          err.hidden = false;
          return;
        }
        const id = state.editingId || uid("g");
        const rec = {
          id: id,
          childId: ACTIVE_CHILD_ID,
          date: date,
          ageMonths: Number.isFinite(ageMonths) ? ageMonths : 0,
          weight: weight,
          height: height,
          head: head,
          source: source
        };
        await window.AruDB.put("measurements", rec);
        const idx = state.data.measurements.findIndex(function (r) { return r.id === id; });
        if (idx >= 0) state.data.measurements[idx] = rec;
        else state.data.measurements.push(rec);
        state.selectedGrowthId = id;
        state.justAddedId = id;
        state.animateGrowthChart = true;
        closeDialog("quick-log-dialog");
        goScreen("growth");
        showToast("Pengukuran tersimpan.");
      } else if (kind === "milestone") {
        const title = String(fd.get("title") || "").trim();
        if (!title) {
          err.textContent = "Tulis kemampuan baru yang diamati.";
          err.hidden = false;
          return;
        }
        const band = String(fd.get("ageBand") || state.ageBand);
        const rec = {
          id: uid("ms"),
          childId: ACTIVE_CHILD_ID,
          catalogId: "",
          ageBand: band,
          domain: String(fd.get("domain") || "bahasa"),
          title: title,
          status: String(fd.get("status") || "mulai"),
          date: String(fd.get("date") || "").trim(),
          note: String(fd.get("note") || "").trim(),
          photoDataUrl: "",
          isCustom: true
        };
        await window.AruDB.put("milestones", rec);
        state.data.milestones.push(rec);
        state.ageBand = band;
        closeDialog("quick-log-dialog");
        goScreen("milestones");
        showToast("Milestone ditambahkan.");
      } else if (kind === "milestone-detail") {
        const merged = getMergedMilestones(state.ageBand);
        const existing = merged.find(function (m) { return m.id === state.editingId; }) ||
          state.data.milestones.find(function (m) { return m.id === state.editingId; });
        if (!existing) return;
        const rec = {
          id: existing.id,
          childId: ACTIVE_CHILD_ID,
          catalogId: existing.catalogId || "",
          ageBand: existing.ageBand,
          domain: existing.domain,
          title: existing.title,
          status: String(fd.get("status") || existing.status),
          date: String(fd.get("date") || "").trim(),
          note: String(fd.get("note") || "").trim(),
          photoDataUrl: state.tempPhotoDataUrl || "",
          isCustom: Boolean(existing.isCustom)
        };
        await window.AruDB.put("milestones", rec);
        const idx = state.data.milestones.findIndex(function (m) { return m.id === rec.id; });
        if (idx >= 0) state.data.milestones[idx] = rec;
        else state.data.milestones.push(rec);
        closeDialog("quick-log-dialog");
        await persistAndRefresh("Catatan milestone tersimpan.");
      } else if (kind === "health") {
        const title = String(fd.get("title") || "").trim();
        const date = String(fd.get("date") || "").trim();
        if (!title || !date) {
          err.textContent = "Isi keluhan dan tanggal mulai terlebih dahulu.";
          err.hidden = false;
          return;
        }
        const rec = {
          id: uid("hl"),
          childId: ACTIVE_CHILD_ID,
          kind: "sakit",
          date: date,
          endDate: String(fd.get("endDate") || "").trim(),
          title: title,
          temp: String(fd.get("temp") || "").trim(),
          medicine: String(fd.get("medicine") || "").trim(),
          doctorVisit: String(fd.get("doctorVisit") || "Tidak"),
          note: String(fd.get("note") || "").trim()
        };
        await window.AruDB.put("healthLogs", rec);
        state.data.healthLogs.push(rec);
        state.healthTab = "sicklog";
        closeDialog("quick-log-dialog");
        goScreen("immunization");
        showToast("Catatan sakit tersimpan.");
      } else if (kind === "memory" || kind === "memory-edit") {
        const date = String(fd.get("date") || "").trim();
        const title = String(fd.get("title") || "").trim();
        const story = String(fd.get("story") || "").trim();
        if (!date || !title || !story) {
          err.textContent = "Isi tanggal, judul momen, dan cerita singkat.";
          err.hidden = false;
          return;
        }
        const id = state.editingId || uid("mem");
        const rec = {
          id: id,
          childId: ACTIVE_CHILD_ID,
          date: date,
          title: title,
          story: story,
          isFirst: Boolean(fd.get("isFirst")),
          photoDataUrl: state.tempPhotoDataUrl || ""
        };
        await window.AruDB.put("memories", rec);
        const idx = state.data.memories.findIndex(function (m) { return m.id === id; });
        if (idx >= 0) state.data.memories[idx] = rec;
        else state.data.memories.push(rec);
        state.justAddedId = id;
        closeDialog("quick-log-dialog");
        goScreen("memories");
        showToast("Momen tersimpan.");
      } else if (kind === "vaccine-edit") {
        const vac = getMergedVaccines().find(function (v) { return v.id === state.editingId; });
        if (!vac) return;
        const rec = {
          id: vac.id,
          childId: ACTIVE_CHILD_ID,
          catalogId: vac.catalogId || "",
          group: vac.group,
          name: vac.name,
          dose: vac.dose,
          ageLabel: vac.ageLabel,
          status: String(fd.get("status") || vac.status),
          date: String(fd.get("date") || "").trim(),
          place: String(fd.get("place") || "").trim(),
          kipi: String(fd.get("kipi") || "").trim(),
          isCustom: Boolean(vac.isCustom)
        };
        await window.AruDB.put("vaccines", rec);
        const idx = state.data.vaccines.findIndex(function (v) { return v.id === rec.id; });
        if (idx >= 0) state.data.vaccines[idx] = rec;
        else state.data.vaccines.push(rec);
        closeDialog("quick-log-dialog");
        await persistAndRefresh("Catatan imunisasi tersimpan.");
      } else if (kind === "vaccine-custom") {
        const name = String(fd.get("name") || "").trim();
        if (!name) {
          err.textContent = "Tulis nama vaksin terlebih dahulu.";
          err.hidden = false;
          return;
        }
        const date = String(fd.get("date") || "").trim();
        const rec = {
          id: uid("vac"),
          childId: ACTIVE_CHILD_ID,
          catalogId: "",
          group: "Vaksin tambahan",
          name: name,
          dose: String(fd.get("dose") || "Tambahan").trim(),
          ageLabel: String(fd.get("ageLabel") || "Sesuai dokter").trim(),
          status: date ? "done" : "pending",
          date: date,
          place: String(fd.get("place") || "").trim(),
          kipi: String(fd.get("kipi") || "").trim(),
          isCustom: true
        };
        await window.AruDB.put("vaccines", rec);
        state.data.vaccines.push(rec);
        closeDialog("quick-log-dialog");
        await persistAndRefresh("Vaksin tambahan disimpan.");
      } else if (kind === "stim-detail") {
        const rec = {
          id: ACTIVE_CHILD_ID + "::" + state.editingId,
          childId: ACTIVE_CHILD_ID,
          catalogId: state.editingId,
          tried: Boolean(fd.get("tried")),
          reaction: String(fd.get("reaction") || ""),
          note: String(fd.get("note") || "").trim(),
          updatedAt: todayIso()
        };
        await window.AruDB.put("stimulations", rec);
        const idx = state.data.stimulations.findIndex(function (s) { return s.id === rec.id; });
        if (idx >= 0) state.data.stimulations[idx] = rec;
        else state.data.stimulations.push(rec);
        closeDialog("quick-log-dialog");
        await persistAndRefresh("Reaksi stimulasi disimpan.");
      } else if (kind === "daily-add") {
        const detail = String(fd.get("detail") || "").trim();
        const date = String(fd.get("date") || "").trim();
        if (!detail || !date) {
          err.textContent = "Isi tanggal dan ringkasan harian.";
          err.hidden = false;
          return;
        }
        const rec = {
          id: uid("dl"),
          childId: ACTIVE_CHILD_ID,
          date: date,
          category: String(fd.get("category") || "tidur"),
          detail: detail,
          note: String(fd.get("note") || "").trim()
        };
        await window.AruDB.put("dailyLogs", rec);
        state.data.dailyLogs.push(rec);
        state.dailyTab = "logs";
        closeDialog("quick-log-dialog");
        goScreen("daily");
        showToast("Catatan harian tersimpan.");
      } else if (kind === "stock-add") {
        const title = String(fd.get("title") || "").trim();
        if (!title) {
          err.textContent = "Isi nama barang stok.";
          err.hidden = false;
          return;
        }
        const rec = {
          id: uid("nd"),
          childId: ACTIVE_CHILD_ID,
          kind: "stok",
          title: title,
          qty: String(fd.get("qty") || "").trim(),
          status: String(fd.get("status") || "aman"),
          size: "",
          bought: false
        };
        await window.AruDB.put("needs", rec);
        state.data.needs.push(rec);
        state.dailyTab = "needs";
        closeDialog("quick-log-dialog");
        await persistAndRefresh("Stok ditambahkan.");
      } else if (kind === "wishlist-add") {
        const title = String(fd.get("title") || "").trim();
        if (!title) {
          err.textContent = "Isi nama barang wishlist.";
          err.hidden = false;
          return;
        }
        const rec = {
          id: uid("nd"),
          childId: ACTIVE_CHILD_ID,
          kind: "wishlist",
          title: title,
          qty: "",
          status: "",
          size: String(fd.get("size") || "").trim(),
          bought: false
        };
        await window.AruDB.put("needs", rec);
        state.data.needs.push(rec);
        state.dailyTab = "needs";
        closeDialog("quick-log-dialog");
        await persistAndRefresh("Wishlist ditambahkan.");
      } else if (kind === "tooth-add") {
        const title = String(fd.get("title") || "").trim();
        const date = String(fd.get("date") || "").trim();
        if (!title || !date) {
          err.textContent = "Isi tanggal dan keterangan gigi atau kontrol.";
          err.hidden = false;
          return;
        }
        const rec = {
          id: uid("hl"),
          childId: ACTIVE_CHILD_ID,
          kind: String(fd.get("kind") || "gigi"),
          date: date,
          endDate: "",
          title: title,
          temp: "",
          medicine: "",
          doctorVisit: "",
          note: String(fd.get("note") || "").trim()
        };
        await window.AruDB.put("healthLogs", rec);
        state.data.healthLogs.push(rec);
        state.healthTab = "teeth";
        closeDialog("quick-log-dialog");
        await persistAndRefresh("Catatan gigi atau kontrol tersimpan.");
      } else if (kind === "sizes-edit") {
        const child = Object.assign({}, getActiveChild(), {
          clothingSize: String(fd.get("clothingSize") || "").trim(),
          shoeSize: String(fd.get("shoeSize") || "").trim(),
          diaperSize: String(fd.get("diaperSize") || "").trim(),
          updatedAt: new Date().toISOString()
        });
        await window.AruDB.put("children", child);
        state.data.children = [child];
        closeDialog("quick-log-dialog");
        await persistAndRefresh("Ukuran anak diperbarui.");
      }
    } catch (saveErr) {
      err.textContent = saveErr && saveErr.message ? saveErr.message : "Gagal menyimpan data.";
      err.hidden = false;
    }
  });

  /* Profile Form Submit */
  document.getElementById("profile-form").addEventListener("submit", async function (e) {
    e.preventDefault();
    const fd = new FormData(e.target);
    const err = document.getElementById("profile-form-error");
    err.hidden = true;
    const nickname = String(fd.get("nickname") || "").trim();
    if (!nickname) {
      err.textContent = "Nama panggilan anak wajib diisi.";
      err.hidden = false;
      return;
    }
    const prev = getActiveChild();
    const updated = {
      id: ACTIVE_CHILD_ID,
      nickname: nickname,
      fullName: String(fd.get("fullName") || "").trim(),
      birthDate: String(fd.get("birthDate") || "").trim(),
      gender: String(fd.get("gender") || "").trim(),
      bloodType: String(fd.get("bloodType") || "").trim(),
      clothingSize: String(fd.get("clothingSize") || "").trim(),
      shoeSize: String(fd.get("shoeSize") || "").trim(),
      diaperSize: String(fd.get("diaperSize") || "").trim(),
      allergy: String(fd.get("allergy") || "").trim(),
      clinic: String(fd.get("clinic") || "").trim(),
      emergencyContact: String(fd.get("emergencyContact") || "").trim(),
      notes: String(fd.get("notes") || "").trim(),
      photoDataUrl: state.profileTempPhoto || "",
      isDemo: false,
      updatedAt: new Date().toISOString()
    };
    await window.AruDB.put("children", updated);
    state.data.children = [updated];
    if (updated.birthDate) {
      const parts = calcAgeParts(updated.birthDate);
      if (parts) {
        state.ageBand = ageBandForMonths(parts.totalMonths);
        state.stimAgeBand = stimBandForMonths(parts.totalMonths);
      }
    }
    closeDialog("profile-dialog");
    renderHome();
    if (state.screen === "profile") renderProfile();
    else if (state.screen === "growth") renderGrowth();
    showToast("Profil anak tersimpan.");
  });

  /* Photo Compression Inputs */
  document.getElementById("pf-photo").addEventListener("change", async function (e) {
    const file = e.target.files && e.target.files[0];
    if (!file) return;
    try {
      const compressed = await window.AruDB.compressImageFile(file);
      state.profileTempPhoto = compressed;
      const img = document.getElementById("pf-photo-preview");
      img.src = compressed;
      img.hidden = false;
      document.getElementById("btn-remove-pf-photo").hidden = false;
    } catch (imgErr) {
      document.getElementById("profile-form-error").textContent = imgErr.message;
      document.getElementById("profile-form-error").hidden = false;
    }
  });

  document.getElementById("btn-remove-pf-photo").addEventListener("click", function () {
    state.profileTempPhoto = "";
    const img = document.getElementById("pf-photo-preview");
    img.removeAttribute("src");
    img.hidden = true;
    this.hidden = true;
    document.getElementById("pf-photo").value = "";
  });

  document.getElementById("quick-log-fields").addEventListener("change", async function (e) {
    if (e.target && e.target.id === "ql-photo-file") {
      const file = e.target.files && e.target.files[0];
      if (!file) return;
      try {
        const compressed = await window.AruDB.compressImageFile(file);
        state.tempPhotoDataUrl = compressed;
        const img = document.getElementById("ql-photo-preview");
        if (img) {
          img.src = compressed;
          img.hidden = false;
        }
        const rm = document.getElementById("btn-remove-ql-photo");
        if (rm) rm.hidden = false;
      } catch (imgErr) {
        const err = document.getElementById("quick-log-error");
        err.textContent = imgErr.message;
        err.hidden = false;
      }
    }
  });

  /* ---------- Global Click Delegation ---------- */
  document.addEventListener("click", async function (e) {
    const goBtn = e.target.closest("[data-go-screen]");
    if (goBtn) {
      goScreen(goBtn.dataset.goScreen);
      return;
    }

    const logBtn = e.target.closest("[data-open-log]");
    if (logBtn) {
      openQuickLog(logBtn.dataset.openLog, logBtn, "quick");
      return;
    }

    const modeBtn = e.target.closest("[data-open-mode]");
    if (modeBtn) {
      openQuickLog(null, modeBtn, modeBtn.dataset.openMode);
      return;
    }

    const closeBtn = e.target.closest("[data-close-dialog]");
    if (closeBtn) {
      closeDialog(closeBtn.dataset.closeDialog);
      return;
    }

    const profTrig = e.target.closest("[data-edit-profile-trigger]");
    if (profTrig) {
      openProfileEditor(profTrig);
      return;
    }

    if (e.target.closest("#btn-hero-onboard")) {
      openProfileEditor(e.target);
      return;
    }

    if (e.target.closest("#btn-hero-demo")) {
      await loadDemoDataFlow();
      return;
    }

    if (e.target.closest("#btn-remove-ql-photo")) {
      state.tempPhotoDataUrl = "";
      const img = document.getElementById("ql-photo-preview");
      if (img) { img.removeAttribute("src"); img.hidden = true; }
      e.target.hidden = true;
      const inp = document.getElementById("ql-photo-file");
      if (inp) inp.value = "";
      return;
    }

    const logTab = e.target.closest("[data-log-tab]");
    if (logTab) {
      renderQuickLogFields("quick", logTab.dataset.logTab);
      return;
    }

    const chartTab = e.target.closest("[data-chart-metric]");
    if (chartTab) {
      state.chartMetric = chartTab.dataset.chartMetric;
      state.animateGrowthChart = true;
      renderGrowth();
      return;
    }

    const selGrowth = e.target.closest("[data-select-growth]");
    if (selGrowth) {
      state.selectedGrowthId = selGrowth.dataset.selectGrowth;
      renderGrowth();
      return;
    }

    const editGrowth = e.target.closest("[data-edit-growth]");
    if (editGrowth) {
      openQuickLog("growth", editGrowth, "growth-edit", editGrowth.dataset.editGrowth);
      return;
    }

    const delGrowth = e.target.closest("[data-delete-growth]");
    if (delGrowth) {
      const id = delGrowth.dataset.deleteGrowth;
      openConfirm("Hapus pengukuran?", "Data pengukuran ini akan dihapus permanen dari perangkat.", "Hapus", async function () {
        const row = document.querySelector('.history-row[data-item-id="' + id + '"]');
        if (row) row.classList.add("is-item-leave");
        await window.AruDB.remove("measurements", id);
        state.data.measurements = state.data.measurements.filter(function (r) { return r.id !== id; });
        setTimeout(function () {
          renderGrowth();
          renderHome();
          showToast("Pengukuran dihapus.");
        }, 160);
      });
      return;
    }

    const kTab = e.target.closest("[data-kembang-tab]");
    if (kTab) {
      state.kembangTab = kTab.dataset.kembangTab;
      renderMilestones();
      return;
    }

    const ageBtn = e.target.closest("[data-age-band]");
    if (ageBtn) {
      state.ageBand = ageBtn.dataset.ageBand;
      renderMilestones();
      return;
    }

    const domBtn = e.target.closest("[data-domain-filter]");
    if (domBtn) {
      state.domainFilter = domBtn.dataset.domainFilter;
      renderMilestones();
      return;
    }

    const msCycle = e.target.closest("[data-cycle-milestone]");
    if (msCycle) {
      const id = msCycle.dataset.cycleMilestone;
      const items = getMergedMilestones(state.ageBand);
      const item = items.find(function (m) { return m.id === id; });
      if (item) {
        const order = ["belum", "mulai", "bisa"];
        const nextStatus = order[(order.indexOf(item.status) + 1) % order.length];
        const rec = {
          id: item.id,
          childId: ACTIVE_CHILD_ID,
          catalogId: item.catalogId || "",
          ageBand: item.ageBand,
          domain: item.domain,
          title: item.title,
          status: nextStatus,
          date: nextStatus === "bisa" ? (item.date || todayIso()) : item.date,
          note: item.note || "",
          photoDataUrl: item.photoDataUrl || "",
          isCustom: Boolean(item.isCustom)
        };
        await window.AruDB.put("milestones", rec);
        const idx = state.data.milestones.findIndex(function (m) { return m.id === rec.id; });
        if (idx >= 0) state.data.milestones[idx] = rec;
        else state.data.milestones.push(rec);

        state.justCheckedMsId = rec.id;
        const updatedBand = getMergedMilestones(state.ageBand);
        const allDone = updatedBand.length > 0 && updatedBand.every(function (m) { return m.status === "bisa"; });
        renderMilestones();
        renderHome();
        if (allDone && nextStatus === "bisa") {
          const freshBtn = document.querySelector('[data-cycle-milestone="' + id + '"]');
          triggerConfettiBurst(freshBtn || msCycle);
          showToast("Semua milestone rentang " + state.ageBand + " bln ditandai bisa.");
        }
      }
      return;
    }

    const editMs = e.target.closest("[data-edit-milestone]");
    if (editMs) {
      openQuickLog("milestone", editMs, "milestone-detail", editMs.dataset.editMilestone);
      return;
    }

    const stimBandBtn = e.target.closest("[data-stim-band]");
    if (stimBandBtn) {
      state.stimAgeBand = stimBandBtn.dataset.stimBand;
      renderMilestones();
      return;
    }

    const stimDomBtn = e.target.closest("[data-stim-domain]");
    if (stimDomBtn) {
      state.stimDomain = stimDomBtn.dataset.stimDomain;
      renderMilestones();
      return;
    }

    const toggleStim = e.target.closest("[data-toggle-stim]");
    if (toggleStim) {
      const catId = toggleStim.dataset.toggleStim;
      const existing = state.data.stimulations.find(function (s) { return s.catalogId === catId; });
      const rec = {
        id: ACTIVE_CHILD_ID + "::" + catId,
        childId: ACTIVE_CHILD_ID,
        catalogId: catId,
        tried: existing ? !existing.tried : true,
        reaction: existing ? existing.reaction : "Suka",
        note: existing ? existing.note : "",
        updatedAt: todayIso()
      };
      await window.AruDB.put("stimulations", rec);
      const idx = state.data.stimulations.findIndex(function (s) { return s.id === rec.id; });
      if (idx >= 0) state.data.stimulations[idx] = rec;
      else state.data.stimulations.push(rec);
      renderMilestones();
      showToast(rec.tried ? "Stimulasi ditandai dicoba." : "Tanda dicoba dibatalkan.");
      return;
    }

    const editStim = e.target.closest("[data-edit-stim]");
    if (editStim) {
      openQuickLog("milestone", editStim, "stim-detail", editStim.dataset.editStim);
      return;
    }

    const hTab = e.target.closest("[data-health-tab]");
    if (hTab) {
      state.healthTab = hTab.dataset.healthTab;
      renderImmunization();
      return;
    }

    const vFilter = e.target.closest("[data-vac-filter]");
    if (vFilter) {
      state.vacFilter = vFilter.dataset.vacFilter;
      renderImmunization();
      return;
    }

    const vExpand = e.target.closest("[data-expand-vac]");
    if (vExpand) {
      const id = vExpand.dataset.expandVac;
      state.expandedVaccines[id] = !state.expandedVaccines[id];
      renderImmunization();
      return;
    }

    const vEdit = e.target.closest("[data-edit-vac]");
    if (vEdit) {
      openQuickLog("health", vEdit, "vaccine-edit", vEdit.dataset.editVac);
      return;
    }

    if (e.target.closest("#btn-add-custom-vac")) {
      openQuickLog("health", e.target, "vaccine-custom");
      return;
    }

    const vToggle = e.target.closest("[data-toggle-vac]");
    if (vToggle) {
      const id = vToggle.dataset.toggleVac;
      const vac = getMergedVaccines().find(function (item) { return item.id === id; });
      if (vac) {
        const nextStatus = vac.status === "done" ? "next" : "done";
        const rec = {
          id: vac.id,
          childId: ACTIVE_CHILD_ID,
          catalogId: vac.catalogId || "",
          group: vac.group,
          name: vac.name,
          dose: vac.dose,
          ageLabel: vac.ageLabel,
          status: nextStatus,
          date: nextStatus === "done" ? (vac.date || todayIso()) : vac.date,
          place: vac.place || "",
          kipi: vac.kipi || "",
          isCustom: Boolean(vac.isCustom)
        };
        await window.AruDB.put("vaccines", rec);
        const idx = state.data.vaccines.findIndex(function (v) { return v.id === rec.id; });
        if (idx >= 0) state.data.vaccines[idx] = rec;
        else state.data.vaccines.push(rec);
        renderImmunization();
        renderHome();
        showToast(vac.name + " ditandai " + (nextStatus === "done" ? "sudah." : "berikutnya."));
      }
      return;
    }

    if (e.target.closest("#btn-add-tooth") || e.target.closest("#btn-add-tooth-empty")) {
      openQuickLog("health", e.target, "tooth-add");
      return;
    }

    const delHealth = e.target.closest("[data-delete-health]");
    if (delHealth) {
      const id = delHealth.dataset.deleteHealth;
      openConfirm("Hapus catatan kesehatan?", "Catatan ini akan dihapus dari perangkat.", "Hapus", async function () {
        await window.AruDB.remove("healthLogs", id);
        state.data.healthLogs = state.data.healthLogs.filter(function (h) { return h.id !== id; });
        renderImmunization();
        showToast("Catatan kesehatan dihapus.");
      });
      return;
    }

    const mFilter = e.target.closest("[data-mem-filter]");
    if (mFilter) {
      state.memFilter = mFilter.dataset.memFilter;
      renderMemories();
      return;
    }

    const editMem = e.target.closest("[data-edit-memory]");
    if (editMem) {
      openQuickLog("memory", editMem, "memory-edit", editMem.dataset.editMemory);
      return;
    }

    const delMem = e.target.closest("[data-delete-memory]");
    if (delMem) {
      const id = delMem.dataset.deleteMemory;
      openConfirm("Hapus momen ini?", "Cerita dan foto momen ini akan dihapus permanen.", "Hapus", async function () {
        const card = document.querySelector('.memory-card[data-item-id="' + id + '"]');
        if (card) card.classList.add("is-item-leave");
        await window.AruDB.remove("memories", id);
        state.data.memories = state.data.memories.filter(function (m) { return m.id !== id; });
        setTimeout(function () {
          renderMemories();
          renderHome();
          showToast("Momen dihapus.");
        }, 160);
      });
      return;
    }

    const zoomPhoto = e.target.closest("[data-zoom-photo]");
    if (zoomPhoto) {
      const mem = state.data.memories.find(function (m) { return m.id === zoomPhoto.dataset.zoomPhoto; });
      const src = mem ? safeImgSrc(mem.photoDataUrl) : "";
      if (src) {
        document.getElementById("photo-dialog-title").textContent = mem.title;
        document.getElementById("photo-dialog-body").innerHTML =
          '<img src="' + src + '" alt="' + esc(mem.title) + '" style="width:100%;border-radius:16px;">' +
          '<p class="screen-sub">' + esc(formatDateId(mem.date)) + "</p><p>" + esc(mem.story) + '</p>';
        openDialog("photo-dialog", zoomPhoto);
      }
      return;
    }

    const dTab = e.target.closest("[data-daily-tab]");
    if (dTab) {
      state.dailyTab = dTab.dataset.dailyTab;
      renderDaily();
      return;
    }

    const dFilt = e.target.closest("[data-daily-filter]");
    if (dFilt) {
      state.dailyFilter = dFilt.dataset.dailyFilter;
      renderDaily();
      return;
    }

    const delDaily = e.target.closest("[data-delete-daily]");
    if (delDaily) {
      const id = delDaily.dataset.deleteDaily;
      await window.AruDB.remove("dailyLogs", id);
      state.data.dailyLogs = state.data.dailyLogs.filter(function (d) { return d.id !== id; });
      renderDaily();
      renderHome();
      showToast("Catatan harian dihapus.");
      return;
    }

    const cycStock = e.target.closest("[data-cycle-stock]");
    if (cycStock) {
      const id = cycStock.dataset.cycleStock;
      const item = state.data.needs.find(function (n) { return n.id === id; });
      if (item) {
        const order = ["aman", "menipis", "habis"];
        const next = order[(order.indexOf(item.status || "aman") + 1) % order.length];
        item.status = next;
        await window.AruDB.put("needs", item);
        renderDaily();
        renderHome();
      }
      return;
    }

    const togWish = e.target.closest("[data-toggle-wish]");
    if (togWish) {
      const id = togWish.dataset.toggleWish;
      const item = state.data.needs.find(function (n) { return n.id === id; });
      if (item) {
        item.bought = !item.bought;
        await window.AruDB.put("needs", item);
        renderDaily();
        renderHome();
      }
      return;
    }

    const delNeed = e.target.closest("[data-delete-need]");
    if (delNeed) {
      const id = delNeed.dataset.deleteNeed;
      await window.AruDB.remove("needs", id);
      state.data.needs = state.data.needs.filter(function (n) { return n.id !== id; });
      renderDaily();
      renderHome();
      showToast("Item kebutuhan dihapus.");
      return;
    }
  });

  /* Keyboard activation on SVG chart dots */
  document.addEventListener("keydown", function (e) {
    if (e.key === "Enter" || e.key === " ") {
      const point = e.target.closest("[data-select-growth]");
      if (point && point.tagName.toLowerCase() === "g") {
        e.preventDefault();
        state.selectedGrowthId = point.dataset.selectGrowth;
        renderGrowth();
      }
    }
  });

  /* Backdrop click closes dialog sheets */
  ["quick-log-dialog", "profile-dialog", "password-dialog", "summary-dialog", "photo-dialog", "confirm-dialog"].forEach(function (id) {
    const dlg = document.getElementById(id);
    dlg.addEventListener("click", function (e) {
      if (e.target === dlg) closeDialog(id);
    });
  });

  document.getElementById("confirm-dialog-ok").addEventListener("click", async function () {
    const fn = state.pendingConfirmFn;
    state.pendingConfirmFn = null;
    closeDialog("confirm-dialog");
    if (typeof fn === "function") await fn();
  });

  /* Direct Button Listeners */
  document.getElementById("btn-theme").addEventListener("click", function () {
    applyTheme(state.theme === "light" ? "dark" : "light");
  });

  document.getElementById("btn-fab").addEventListener("click", function () {
    const act = SCREEN_META[state.screen].fabAction || "growth";
    if (act === "daily-add") openQuickLog(null, this, "daily-add");
    else openQuickLog(act, this, "quick");
  });

  document.getElementById("btn-add-daily").addEventListener("click", function () {
    openQuickLog(null, this, state.dailyTab === "needs" ? "stock-add" : "daily-add");
  });

  document.getElementById("btn-edit-profile").addEventListener("click", function () {
    openProfileEditor(this);
  });

  document.getElementById("btn-growth-summary").addEventListener("click", function () {
    openDoctorSummary(this);
  });

  document.getElementById("btn-open-doctor-summary").addEventListener("click", function () {
    openDoctorSummary(this);
  });

  document.getElementById("btn-print-summary").addEventListener("click", function () {
    buildDoctorSummaryHtml();
    window.print();
  });

  /* Export & Import JSON */
  document.getElementById("btn-export-json").addEventListener("click", async function () {
    try {
      const payload = await window.AruDB.exportBackup();
      const blob = new Blob([JSON.stringify(payload, null, 2)], { type: "application/json" });
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = "arukecil-backup-" + todayIso() + ".json";
      document.body.appendChild(a);
      a.click();
      a.remove();
      URL.revokeObjectURL(url);
      showToast("File backup JSON diunduh.");
    } catch (err) {
      showToast(err && err.message ? err.message : "Gagal mengekspor data.");
    }
  });

  const importInput = document.getElementById("import-file-input");
  document.getElementById("btn-import-json").addEventListener("click", function () {
    importInput.value = "";
    importInput.click();
  });

  importInput.addEventListener("change", function () {
    const file = importInput.files && importInput.files[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = function () {
      try {
        const parsed = JSON.parse(String(reader.result || ""));
        const cleanData = window.AruDB.validateBackup(parsed);
        const childName = (cleanData.children[0] && cleanData.children[0].nickname) || "Tanpa nama";
        openConfirm(
          "Impor backup JSON?",
          "Data di perangkat ini akan diganti dengan backup (" + childName + ", " +
          cleanData.measurements.length + " pengukuran, " + cleanData.memories.length + " momen).",
          "Ya, impor sekarang",
          async function () {
            await window.AruDB.replaceAllData(cleanData);
            state.data = await window.AruDB.loadFullState();
            syncDefaultAgeBands();
            renderActiveScreen();
            renderHome();
            showToast("Backup berhasil diimpor.");
          }
        );
      } catch (err) {
        showToast(err && err.message ? err.message : "File backup tidak valid.");
      }
    };
    reader.readAsText(file);
  });

  /* Demo Data & Reset */
  async function loadDemoDataFlow() {
    const demo = window.AruData.buildDemoDataset();
    await window.AruDB.replaceAllData(demo);
    state.data = await window.AruDB.loadFullState();
    syncDefaultAgeBands();
    renderActiveScreen();
    renderHome();
    showToast("Data contoh dimuat. Bisa dihapus kapan saja.");
  }

  async function clearAllDataFlow(msg) {
    await window.AruDB.clearAllUserData();
    state.data = await window.AruDB.loadFullState();
    state.selectedGrowthId = null;
    renderActiveScreen();
    renderHome();
    showToast(msg || "Semua data anak dihapus dari perangkat.");
  }

  document.getElementById("btn-load-demo").addEventListener("click", function () {
    if (hasAnyData()) {
      openConfirm("Muat data contoh?", "Data saat ini akan diganti dengan data contoh untuk pratinjau.", "Muat data contoh", loadDemoDataFlow);
    } else {
      loadDemoDataFlow();
    }
  });

  document.getElementById("btn-clear-demo").addEventListener("click", function () {
    openConfirm("Hapus data contoh?", "Seluruh data contoh akan dikosongkan agar Anda bisa mengisi data asli.", "Hapus data contoh", function () {
      return clearAllDataFlow("Data contoh dihapus. Silakan isi profil anak.");
    });
  });

  document.getElementById("btn-reset-all").addEventListener("click", function () {
    openConfirm("Hapus semua data?", "Seluruh catatan anak di browser ini akan dihapus permanen. Pastikan sudah Export JSON bila perlu.", "Hapus permanen", function () {
      return clearAllDataFlow("Seluruh data dihapus.");
    });
  });

  /* ---------- Password Gate & Security Controls ---------- */
  function shakeGateCard() {
    const card = document.getElementById("lock-card");
    card.classList.remove("is-shaking");
    void card.offsetWidth;
    card.classList.add("is-shaking");
  }

  function renderGateUi() {
    const hasPw = window.AruDB.hasPassword();
    const confirmWrap = document.getElementById("lock-confirm-wrap");
    const desc = document.getElementById("lock-desc");
    const label = document.getElementById("lock-pw-label");
    const submit = document.getElementById("lock-submit");
    const err = document.getElementById("lock-error");
    err.hidden = true;
    err.textContent = "";
    document.getElementById("lock-pw").value = "";
    document.getElementById("lock-pw-confirm").value = "";

    if (!hasPw) {
      desc.textContent = "Pertama kali dibuka: buat password lokal untuk perangkat ini.";
      label.textContent = "Buat password (min. 4 karakter)";
      confirmWrap.hidden = false;
      submit.textContent = "Simpan dan buka";
    } else {
      desc.textContent = "Masukkan password lokal untuk membuka catatan AruKecil.";
      label.textContent = "Password";
      confirmWrap.hidden = true;
      submit.textContent = "Buka aplikasi";
    }
  }

  async function enterUnlockedApp(instant) {
    const gate = document.getElementById("lock-gate");
    const shell = document.getElementById("app-shell");
    document.documentElement.setAttribute("data-gate-open", "0");

    state.data = await window.AruDB.loadFullState();
    syncDefaultAgeBands();

    shell.hidden = false;
    fabEl.hidden = false;
    goScreen(state.screen || "home");

    if (instant || window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      gate.hidden = true;
      gate.classList.remove("is-unlocking");
    } else {
      gate.classList.add("is-unlocking");
      setTimeout(function () {
        gate.hidden = true;
        gate.classList.remove("is-unlocking");
      }, 180);
    }
  }

  function syncDefaultAgeBands() {
    const child = getActiveChild();
    if (child.birthDate) {
      const parts = calcAgeParts(child.birthDate);
      if (parts) {
        state.ageBand = ageBandForMonths(parts.totalMonths);
        state.stimAgeBand = stimBandForMonths(parts.totalMonths);
      }
    }
  }

  document.getElementById("btn-toggle-pw-vis").addEventListener("click", function () {
    const inp = document.getElementById("lock-pw");
    const show = inp.type === "password";
    inp.type = show ? "text" : "password";
    this.setAttribute("aria-pressed", String(show));
  });

  document.getElementById("lock-form").addEventListener("submit", async function (e) {
    e.preventDefault();
    const pw = String(document.getElementById("lock-pw").value || "");
    const err = document.getElementById("lock-error");
    err.hidden = true;

    try {
      if (!window.AruDB.hasPassword()) {
        const conf = String(document.getElementById("lock-pw-confirm").value || "");
        if (pw.length < 4) {
          err.textContent = "Password minimal 4 karakter.";
          err.hidden = false;
          shakeGateCard();
          return;
        }
        if (pw !== conf) {
          err.textContent = "Konfirmasi password tidak cocok.";
          err.hidden = false;
          shakeGateCard();
          return;
        }
        await window.AruDB.setInitialPassword(pw);
        await enterUnlockedApp();
      } else {
        const ok = await window.AruDB.verifyAndUnlock(pw);
        if (!ok) {
          err.textContent = "Password salah. Silakan coba lagi.";
          err.hidden = false;
          shakeGateCard();
          document.getElementById("lock-pw").focus();
          return;
        }
        await enterUnlockedApp();
      }
    } catch (authErr) {
      err.textContent = authErr && authErr.message ? authErr.message : "Gagal memeriksa password.";
      err.hidden = false;
      shakeGateCard();
    }
  });

  document.getElementById("btn-lock-now").addEventListener("click", function () {
    window.AruDB.lockNow();
    document.documentElement.setAttribute("data-gate-open", "1");
    document.getElementById("app-shell").hidden = true;
    fabEl.hidden = true;
    renderGateUi();
    const gate = document.getElementById("lock-gate");
    gate.hidden = false;
    document.getElementById("lock-pw").focus();
  });

  document.getElementById("btn-change-pw").addEventListener("click", function () {
    document.getElementById("password-form").reset();
    document.getElementById("password-form-error").hidden = true;
    openDialog("password-dialog", this);
  });

  document.getElementById("password-form").addEventListener("submit", async function (e) {
    e.preventDefault();
    const cur = String(document.getElementById("pw-cur").value || "");
    const nw = String(document.getElementById("pw-new").value || "");
    const conf = String(document.getElementById("pw-conf").value || "");
    const err = document.getElementById("password-form-error");
    err.hidden = true;

    if (nw.length < 4) {
      err.textContent = "Password baru minimal 4 karakter.";
      err.hidden = false;
      return;
    }
    if (nw !== conf) {
      err.textContent = "Ulangi password baru tidak cocok.";
      err.hidden = false;
      return;
    }
    try {
      await window.AruDB.changePassword(cur, nw);
      closeDialog("password-dialog");
      showToast("Password lokal diperbarui.");
    } catch (pwErr) {
      err.textContent = pwErr && pwErr.message ? pwErr.message : "Gagal mengganti password.";
      err.hidden = false;
    }
  });

  /* ---------- Scroll Listeners & Service Worker ---------- */
  window.addEventListener("scroll", function () {
    if (!scrollRafPending) {
      scrollRafPending = true;
      window.requestAnimationFrame(updateNavOnScroll);
    }
  }, { passive: true });

  mainNavEl.addEventListener("focusin", function () { setNavHidden(false); });
  fabEl.addEventListener("focusin", function () { setNavHidden(false); });
  if (desktopMq.addEventListener) {
    desktopMq.addEventListener("change", resetScrollNav);
  }

  window.addEventListener("online", updatePwaStatusText);
  window.addEventListener("offline", updatePwaStatusText);

  document.getElementById("btn-apply-update").addEventListener("click", function () {
    if (state.waitingSw) {
      state.waitingSw.postMessage({ type: "SKIP_WAITING" });
    } else {
      window.location.reload();
    }
  });

  function initServiceWorker() {
    if (!("serviceWorker" in navigator)) return;
    let refreshing = false;
    navigator.serviceWorker.addEventListener("controllerchange", function () {
      if (refreshing) return;
      refreshing = true;
      window.location.reload();
    });

    navigator.serviceWorker.register("./sw.js").then(function (reg) {
      if (reg.waiting && navigator.serviceWorker.controller) {
        state.waitingSw = reg.waiting;
        document.getElementById("update-banner").hidden = false;
      }
      reg.addEventListener("updatefound", function () {
        const nw = reg.installing;
        if (!nw) return;
        nw.addEventListener("statechange", function () {
          if (nw.state === "installed" && navigator.serviceWorker.controller) {
            state.waitingSw = nw;
            document.getElementById("update-banner").hidden = false;
          }
        });
      });
      updatePwaStatusText();
    }).catch(function () {
      updatePwaStatusText();
    });
  }

  /* ---------- Boot ---------- */
  async function boot() {
    applyTheme(state.theme);
    initServiceWorker();

    if (window.AruDB.isUnlocked()) {
      await enterUnlockedApp(true);
    } else {
      document.documentElement.setAttribute("data-gate-open", "1");
      renderGateUi();
      document.getElementById("lock-gate").hidden = false;
    }
  }

  boot();
})();
