/* OPTIMAL// app shell: navigation, player chip, settings, onboarding, global events */
(function () {
  "use strict";
  const { h, $ } = OPT.util;
  const S = () => OPT.store.state;

  const NAV = [
    { id: "lobby", label: "PLAY" },
    { id: "briefings", label: "BRIEFINGS" },
    { id: "ranked", label: "RANKED" },
    { id: "raids", label: "RAIDS" },
    { id: "range", label: "RANGE" },
    { id: "drills", label: "DRILLS" },
    { id: "review", label: "REVIEW", badge: () => OPT.srs.queue().items.length },
    { id: "career", label: "CAREER" },
    { id: "plan", label: "PLAN" },
  ];

  let cleanup = null;
  let current = null;
  /** views with no tab of their own light up the tab they live under */
  const HOME = { mock: "ranked", probe: "career", calibration: "lobby" };

  /* phones: bottom tab bar with the most-used destinations + a MORE sheet for the rest */
  const TABS = ["lobby", "briefings", "ranked", "raids", "review"];
  const SHEET = [
    { id: "range", label: "RANGE", desc: "X-Ray · DP Lab · Break the Greedy · Stress Test" },
    { id: "drills", label: "DRILLS", desc: "Pattern Flick · Defuse · Assembly · Trace · Constraints · Templates · Compare" },
    { id: "career", label: "CAREER", desc: "Rating curve, playbook, achievements" },
    { id: "plan", label: "PLAN", desc: "Daily missions, routine, 12-week roadmap" },
  ];
  /** each MORE-sheet destination's icon as a small glossy gem (css/gems.css) */
  const SHEET_GEM = { range: "var(--cyan)", drills: "var(--amber)", career: "var(--mint)", plan: "var(--violet)", settings: "var(--muted)" };
  const svg = (body, fill) => `<svg viewBox="0 0 24 24" width="24" height="24" fill="${fill ? "currentColor" : "none"}" stroke="${fill ? "none" : "currentColor"}" stroke-width="2.1" stroke-linejoin="round" stroke-linecap="round" aria-hidden="true">${body}</svg>`;
  const ICON = {
    lobby: svg('<path d="M7 4.5v15l12.5-7.5z"/>', true),
    briefings: svg('<rect x="3" y="5" width="18" height="14"/><path d="M10 9.2l5 2.8-5 2.8z" fill="currentColor"/>'),
    ranked: svg('<path d="M12 2.5l8.5 4.8v9.4L12 21.5l-8.5-4.8V7.3z"/><path d="M8.3 11l3.7-2.2 3.7 2.2"/>'),
    raids: svg('<path d="M3.5 18.5h17M4.5 16l-1-9 4.8 3.6L12 4.5l3.7 6.1L20.5 7l-1 9z"/>'),
    review: svg('<path d="M19.5 12a7.5 7.5 0 1 1-2.2-5.3"/><path d="M19.5 4.5v4.5H15"/>'),
    more: svg('<circle cx="5.5" cy="12" r="1.9"/><circle cx="12" cy="12" r="1.9"/><circle cx="18.5" cy="12" r="1.9"/>', true),
    range: svg('<circle cx="12" cy="12" r="8"/><circle cx="12" cy="12" r="2.5"/><path d="M12 1.5v5M12 17.5v5M1.5 12h5M17.5 12h5"/>'),
    drills: svg('<path d="M13 2.5L5 13.5h6l-1 8 8-11h-6z"/>'),
    career: svg('<path d="M4 20V10M10 20V4M16 20v-7M21.5 20h-19"/>'),
    plan: svg('<rect x="3.5" y="4.5" width="17" height="16"/><path d="M3.5 9.5h17M8 2.5v4M16 2.5v4M8 14l2.5 2.5L16 12"/>'),
    settings: svg('<circle cx="12" cy="12" r="3"/><path d="M12 2.5v3M12 18.5v3M2.5 12h3M18.5 12h3M5.3 5.3l2.1 2.1M16.6 16.6l2.1 2.1M5.3 18.7l2.1-2.1M16.6 7.4l2.1-2.1"/>'),
  };
  const tabbar = h("nav", { class: "tabbar", id: "tabbar", "aria-label": "Main" });
  document.body.appendChild(tabbar);
  let sheet = null;

  function renderNav() {
    const nav = $("#nav");
    nav.innerHTML = "";
    NAV.forEach((n) => {
      const b = h(
        "button",
        {
          class: current === n.id ? "active" : "",
          onclick: () => {
            OPT.sfx.play("click");
            OPT.go(n.id);
          },
        },
        n.label,
      );
      const count = n.badge ? n.badge() : 0;
      if (count) b.appendChild(h("span", { class: "badge-dot" }, String(count)));
      nav.appendChild(b);
    });
    renderTabbar();
  }

  function renderTabbar() {
    tabbar.innerHTML = "";
    TABS.forEach((id) => {
      const n = NAV.find((x) => x.id === id);
      if (!n) return;
      const count = n.badge ? n.badge() : 0;
      tabbar.appendChild(
        h(
          "button",
          {
            class: `tab ${current === id && !sheet ? "active" : ""}`,
            "aria-label": n.label + (count ? ` (${count} due)` : ""),
            "aria-current": current === id ? "page" : null,
            onclick: () => {
              closeMore();
              OPT.sfx.play("click");
              OPT.go(id);
            },
          },
          h("span", { class: "tab-ico", html: ICON[id] || ICON.more }, count ? h("span", { class: "tab-badge" }, count > 99 ? "99+" : String(count)) : null),
          h("span", { class: "tab-label" }, n.label),
        ),
      );
    });
    const inSheet = SHEET.some((x) => x.id === current);
    tabbar.appendChild(
      h(
        "button",
        { class: `tab ${sheet || inSheet ? "active" : ""}`, "aria-label": "More", "aria-expanded": sheet ? "true" : "false", onclick: () => (sheet ? closeMore() : openMore()) },
        h("span", { class: "tab-ico", html: ICON.more }),
        h("span", { class: "tab-label" }, "MORE"),
      ),
    );
  }

  const onSheetKey = (e) => e.key === "Escape" && closeMore();
  function openMore() {
    if (sheet) return;
    OPT.sfx.play("click");
    const st = S();
    const overall = OPT.player.overall();
    const info = OPT.elo.tierOf(overall);
    const lv = OPT.player.levelInfo();
    const streak = OPT.player.streak();
    const item = (id, label, desc, onClick) =>
      h(
        "button",
        { class: `sheet-item ${current === id ? "active" : ""}`, onclick: onClick },
        SHEET_GEM[id] ? h("span", { class: "sheet-ico sheet-ico--gem" }, OPT.ui.gem(id, SHEET_GEM[id], "xs")) : h("span", { class: "sheet-ico", html: ICON[id] }),
        h("span", { class: "sheet-txt" }, h("span", { class: "sheet-label" }, label), h("span", { class: "sheet-desc" }, desc)),
      );
    sheet = h(
      "div",
      { class: "sheet-wrap", onclick: (e) => e.target === sheet && closeMore() },
      h(
        "div",
        { class: "sheet", role: "dialog", "aria-label": "More destinations" },
        h(
          "button",
          { class: "sheet-head", onclick: () => (closeMore(), OPT.go("career")) },
          OPT.ui.emblem(overall, 48),
          h("span", { class: "sheet-txt" }, h("span", { class: "pc-name" }, st.profile.callsign), h("span", { class: "pc-sub" }, `${info.label} · ${overall} · LV ${lv.level}${streak ? ` · STREAK ${streak}` : ""}`)),
        ),
        SHEET.map((x) =>
          item(x.id, x.label, x.desc, () => {
            closeMore();
            OPT.sfx.play("click");
            OPT.go(x.id);
          }),
        ),
        item("settings", "SETTINGS", "Callsign, sound, captions, save data, play on your phone", () => {
          closeMore();
          openSettings();
        }),
      ),
    );
    document.body.appendChild(sheet);
    document.addEventListener("keydown", onSheetKey);
    renderTabbar();
  }
  function closeMore() {
    if (!sheet) return;
    sheet.remove();
    sheet = null;
    document.removeEventListener("keydown", onSheetKey);
    renderTabbar();
  }

  function renderPlayer() {
    const st = S();
    const overall = OPT.player.overall();
    const info = OPT.elo.tierOf(overall);
    const lv = OPT.player.levelInfo();
    const chip = $("#player-chip");
    chip.innerHTML = "";
    chip.appendChild(OPT.ui.emblem(overall, 40));
    chip.appendChild(
      h(
        "div",
        { class: "pc-text" },
        h("div", { class: "pc-name" }, st.profile.callsign),
        h("div", { class: "pc-sub" }, `${info.label} · ${overall} · LV ${lv.level}`),
      ),
    );
    chip.onclick = () => OPT.go("career");
    const si = OPT.player.streakInfo();
    const s = si.count;
    const risk = si.risk;
    const flame = (attrs) => `<svg width="18" height="22" viewBox="0 0 24 30"><path d="M12 1c1 6 8 9 8 17a8 8 0 0 1-16 0c0-5 3-7 4-11 1 3 3 4 3 4s-1-6 1-10z" ${attrs}/></svg>`;
    const el = $("#streak");
    // at risk: hollow flame + the streak a make-up session would save
    el.innerHTML = risk ? `${flame('fill="none" stroke="#FFC24B" stroke-width="2.2" stroke-dasharray="3 2.4"')}${risk.saves}<span class="streak-bang">!</span>` : s ? `${flame('fill="#FFC24B"')}${s}` : "";
    el.title = risk ? `Streak at risk: ${risk.need} sessions in one day by ${risk.deadline} repair your ${risk.saves}-day streak (Plan → streak)` : s ? `${s}-day streak (best ${Math.max(st.streak.best || 0, s)})${si.restToday ? " · rest day today" : ""}` : "";
    el.classList.toggle("is-risk", !!risk);
    el.onclick = s || risk ? () => OPT.go("plan") : null;
  }

  function route() {
    const { name, params } = OPT.parseHash();
    const view = OPT.views[name] || OPT.views.lobby;
    current = OPT.views[name] ? HOME[name] || name : "lobby";
    if (typeof cleanup === "function") {
      try {
        cleanup();
      } catch (e) {
        console.error(e);
      }
    }
    cleanup = null;
    closeMore();
    const app = $("#app");
    app.innerHTML = "";
    const root = h("div", { class: "view" });
    app.appendChild(root);
    document.title = `${view.title || "OPTIMAL//"} — OPTIMAL//`;
    try {
      cleanup = view.render(root, params || {});
    } catch (e) {
      console.error(e);
      root.appendChild(h("div", { class: "card card--accent" }, h("div", { class: "h3" }, "Something broke in this view."), h("pre", { class: "code" }, String(e && e.stack ? e.stack : e))));
    }
    window.scrollTo({ top: 0 });
    renderNav();
    renderPlayer();
  }

  /* ---------------- settings ---------------- */
  const saveCallsign = (v) => {
    v = String(v || "").trim().toUpperCase().slice(0, 16) || "ROOKIE";
    if (v !== S().profile.callsign) OPT.store.update((s) => (s.profile.callsign = v));
    renderPlayer();
  };

  /** "PLAY ON YOUR PHONE" panel: phone address, sync status, add-to-home-screen. */
  function phonePanel() {
    const sy = OPT.sync;
    const box = h("div", { class: "stack phone-panel", style: { gap: "10px" } });
    const paint = () => {
      box.innerHTML = "";
      const onPhone = !/^(localhost|127\.0\.0\.1|\[::1\])$/.test(location.hostname);
      const lan = sy.info && sy.info.lan;
      const last = sy.lastSync ? OPT.util.timeAgo(sy.lastSync) : "never";
      const status =
        sy.status === "ok" ? h("span", { class: "chip chip--mint" }, `SYNC ON · ${last}`)
        : sy.status === "connecting" ? h("span", { class: "chip chip--cyan" }, "SYNC · CONNECTING")
        : sy.status === "offline" || sy.status === "error" ? h("span", { class: "chip chip--amber" }, `SYNC OFFLINE · LAST ${last.toUpperCase()}`)
        : h("span", { class: "chip" }, "SYNC OFF");
      box.appendChild(h("div", { class: "row", style: { gap: "10px" } }, status));
      if (!sy.enabled) {
        box.appendChild(h("p", { class: "muted", style: { margin: 0 } }, "Progress syncs between your PC and your phone when OPTIMAL// runs from ", h("b", null, "PLAY.bat"), " or ", h("b", null, "PLAY-PHONE.bat"), ". Opened another way, use EXPORT / IMPORT below to move your progress."));
        return;
      }
      if (onPhone) {
        box.appendChild(h("p", { style: { margin: 0 } }, "You're playing over your home Wi-Fi. Progress saves on this device and syncs through your PC automatically — keep the PLAY-PHONE window open on the PC."));
      } else if (lan) {
        box.appendChild(h("p", { style: { margin: 0 } }, "Open this address on your phone (same Wi-Fi as this PC):"));
        box.appendChild(
          h(
            "div",
            { class: "row", style: { gap: "10px" } },
            h("code", { class: "phone-url" }, lan),
            h("button", { class: "btn btn--sm btn--dark", onclick: () => OPT.ui.copyText(lan, "PHONE ADDRESS") }, "COPY"),
          ),
        );
      } else {
        box.appendChild(h("p", { style: { margin: 0 } }, "Close this server window, then double-click ", h("b", null, "PLAY-PHONE.bat"), " in your leetcode folder. It prints an address like ", h("code", null, "http://192.168.1.20:8765"), " — open it on your phone (same Wi-Fi). Your progress follows you both ways."));
      }
      box.appendChild(h("p", { class: "muted", style: { margin: 0, fontSize: "15px" } }, "Make it an app: on iPhone tap Share → ", h("b", null, "Add to Home Screen"), "; on Android tap ⋮ → ", h("b", null, "Add to Home screen"), ". Newest save wins; the PC keeps backups in ", h("code", null, "leetcode/save/backups"), "."));
    };
    paint();
    const off = OPT.bus.on("sync", paint);
    box.dispose = off;
    return box;
  }

  function openSettings() {
    const st = S();
    const name = h("input", { class: "input", value: st.profile.callsign, maxlength: 16, onchange: (e) => saveCallsign(e.target.value) });
    const minutes = h(
      "div",
      { class: "seg" },
      [30, 45, 75, 120].map((m) =>
        h(
          "button",
          {
            class: st.profile.dailyMinutes === m ? "on" : "",
            onclick: (e) => {
              OPT.store.update((s) => (s.profile.dailyMinutes = m));
              [...e.target.parentNode.children].forEach((b) => b.classList.remove("on"));
              e.target.classList.add("on");
            },
          },
          `${m} MIN`,
        ),
      ),
    );
    const sound = h("input", { type: "checkbox", checked: st.profile.sound, onchange: (e) => OPT.store.update((s) => (s.profile.sound = e.target.checked)) });
    const caps = h("input", { type: "checkbox", checked: st.profile.captions, onchange: (e) => OPT.store.update((s) => (s.profile.captions = e.target.checked)) });
    const fileIn = h("input", {
      type: "file",
      accept: ".json,application/json",
      class: "hidden",
      onchange: async (e) => {
        const f = e.target.files[0];
        if (!f) return;
        try {
          OPT.store.importJSON(await f.text());
          m.close(); // the open form still shows the OLD callsign/settings — SAVE would overwrite the import
          OPT.ui.toast("PROGRESS IMPORTED", "mint");
          route();
        } catch (err) {
          OPT.ui.toast("IMPORT FAILED", "red", 3000, String(err.message || err));
        } finally {
          e.target.value = ""; // picking the same file again must fire change again
        }
      },
    });
    const backup = OPT.sync.backup();
    const phone = phonePanel();
    const body = h(
      "div",
      { class: "stack" },
      h("div", null, h("div", { class: "label" }, "CALLSIGN"), name),
      h("div", null, h("div", { class: "label" }, "DAILY TRAINING BUDGET"), minutes, h("div", { class: "muted mt-s", style: { fontSize: "14px" } }, "Your daily missions in PLAN adapt to this.")),
      h("label", { class: "row toggle-row" }, sound, h("span", null, "Sound effects")),
      h("label", { class: "row toggle-row" }, caps, h("span", null, "Captions on briefing videos")),
      h("div", { class: "divider" }),
      h("div", { class: "label label--cyan" }, "PLAY ON YOUR PHONE"),
      phone,
      h("div", { class: "divider" }),
      h("div", { class: "label" }, "SAVE DATA"),
      h(
        "div",
        { class: "row" },
        h(
          "button",
          {
            class: "btn btn--sm btn--dark",
            onclick: () => {
              const blob = new Blob([OPT.store.exportJSON()], { type: "application/json" });
              const a = h("a", { href: URL.createObjectURL(blob), download: `optimal-save-${OPT.util.todayKey()}.json` });
              document.body.appendChild(a);
              a.click();
              a.remove();
            },
          },
          "EXPORT PROGRESS",
        ),
        h("button", { class: "btn btn--sm btn--dark", onclick: () => fileIn.click() }, "IMPORT PROGRESS"),
        fileIn,
        h(
          "button",
          {
            class: "btn btn--sm btn--ghost",
            onclick: () => {
              if (confirm(`Reset ALL progress?${OPT.sync.enabled ? " This also resets the copy synced through your PC (it keeps a backup)." : ""} This cannot be undone here — export first if unsure.`)) {
                OPT.store.reset();
                m.close();
                OPT.go("lobby");
                route();
                onboard();
              }
            },
          },
          "RESET",
        ),
      ),
      backup
        ? h(
            "div",
            { class: "feedback feedback--info" },
            h("div", { class: "label label--cyan" }, "SYNC REPLACED THIS DEVICE'S PROGRESS"),
            h("div", { class: "mt-s", style: { fontSize: "15px" } }, `A newer save from your other device was loaded. The copy it replaced (callsign ${backup.profile && backup.profile.callsign}, ${OPT.util.fmtInt(backup.xp || 0)} XP) is kept here.`),
            h(
              "div",
              { class: "row mt-s" },
              h(
                "button",
                {
                  class: "btn btn--sm btn--cyan",
                  onclick: () => {
                    if (!confirm("Bring back the replaced copy? It becomes the newest save and syncs to your other devices.")) return;
                    OPT.store.importJSON(JSON.stringify(backup));
                    OPT.sync.dropBackup();
                    m.close();
                    route();
                    OPT.ui.toast("PREVIOUS COPY RESTORED", "mint");
                  },
                },
                "RESTORE IT",
              ),
              h("button", { class: "btn btn--sm btn--ghost", onclick: (e) => (OPT.sync.dropBackup(), e.target.closest(".feedback").remove()) }, "DISCARD"),
            ),
          )
        : null,
      OPT.store.canSave ? null : h("div", { class: "feedback feedback--bad" }, "This browser is blocking local storage — progress won't persist. Use the export button to keep a copy."),
    );
    const m = OPT.ui.modal({
      kicker: "SETTINGS",
      title: "LOADOUT",
      body,
      onClose: () => phone.dispose && phone.dispose(),
      actions: [
        {
          label: "SAVE",
          onClick: () => saveCallsign(name.value),
        },
      ],
    });
  }

  /* ---------------- global celebrations ---------------- */
  OPT.bus.on("rankup", (res) => {
    const info = OPT.elo.tierOf(res.overallAfter);
    setTimeout(() => {
      OPT.sfx.play("rankup");
      OPT.ui.burst(innerWidth / 2, innerHeight / 2);
      const emb = OPT.ui.emblem(res.overallAfter, 180);
      emb.style.animation = "viewIn .6s var(--ease) both";
      OPT.ui.modal({
        kicker: "PROMOTED",
        title: h("span", null, "RANK UP ", h("span", { class: "red" }, "//")),
        body: h(
          "div",
          { class: "stack", style: { alignItems: "center", textAlign: "center" } },
          emb,
          h("div", { class: "h1", style: { color: info.tier.color } }, info.tier.name),
          h("div", { class: "label" }, `${info.tier.word} · ${res.overallAfter}`),
          h("p", { class: "muted" }, "Your matchmaking just moved up. Harder problems are now in your queue — that's the point."),
        ),
        actions: [{ label: "CONTINUE" }],
      });
    }, 900);
  });
  OPT.bus.on("levelup", ({ level }) => OPT.ui.toast(`LEVEL UP · LV ${level}`, "amber", 3000, "XP measures effort. Rating measures skill. You need both."));
  OPT.bus.on("change", () => {
    renderPlayer();
    renderNav();
  });

  /* ---------------- onboarding ---------------- */
  let onboardModal = null;
  function onboard() {
    const st = S();
    if (st.profile.onboarded || onboardModal) return;
    const name = h("input", { class: "input", placeholder: "e.g. RECURSE", maxlength: 16 });
    const mins = { v: 75 };
    const seg = h(
      "div",
      { class: "seg" },
      [30, 45, 75, 120].map((m) =>
        h(
          "button",
          {
            class: m === 75 ? "on" : "",
            onclick: (e) => {
              mins.v = m;
              [...e.target.parentNode.children].forEach((b) => b.classList.remove("on"));
              e.target.classList.add("on");
            },
          },
          `${m} MIN`,
        ),
      ),
    );
    onboardModal = OPT.ui.modal({
      kicker: "WELCOME, AGENT",
      title: h("span", null, "OPTIMAL", h("span", { class: "red" }, "//")),
      dismissable: false,
      onClose: () => (onboardModal = null),
      body: h(
        "div",
        { class: "stack" },
        h("p", { class: "lead", style: { margin: 0 } }, "Ranked DSA training in Python. You climb from ", h("b", { class: "red" }, "O(n!)"), " to ", h("b", { class: "mint" }, "O(1)"), ". The matchmaker keeps every problem in your sweet spot — hard enough to grow, winnable enough to keep you hooked."),
        h("div", null, h("div", { class: "label" }, "PICK A CALLSIGN"), name),
        h("div", null, h("div", { class: "label" }, "HOW MUCH TIME CAN YOU TRAIN ON A NORMAL DAY?"), seg),
        h("p", { class: "muted", style: { margin: 0, fontSize: "15px" } }, "Next: 12 calibration rounds so you skip what you already know (no boring basics)."),
      ),
      actions: [
        {
          label: "START CALIBRATION",
          onClick: () => {
            OPT.store.update((s) => {
              s.profile.callsign = (name.value.trim() || "ROOKIE").toUpperCase().slice(0, 16);
              s.profile.dailyMinutes = mins.v;
              s.profile.onboarded = true;
            });
            OPT.go("calibration");
          },
        },
      ],
    });
  }

  /* ---------------- boot ---------------- */
  $("#settings-btn").addEventListener("click", () => {
    OPT.sfx.play("click");
    openSettings();
  });
  window.addEventListener("hashchange", route);
  OPT.bus.on("route", route);
  OPT.openSettings = openSettings;
  OPT.refreshChrome = () => {
    renderNav();
    renderPlayer();
  };

  /* ---------------- sync (phone ⇄ PC through tools/serve.py) ---------------- */
  OPT.bus.on("sync", (e) => {
    const foot = $("footer.site");
    if (foot && e && e.status === "ok") foot.textContent = "OPTIMAL// · RANKED DSA TRAINING · PROGRESS SAVES IN THIS BROWSER AND SYNCS THROUGH YOUR PC";
    if (!e || !e.adopted) return;
    // a newer save from another device replaced this one: redraw everything from it
    if (onboardModal && S().profile.onboarded) onboardModal.close();
    route();
    OPT.ui.toast("PROGRESS SYNCED", "cyan", 3000, "Loaded your newer save from your other device.");
  });

  route();
  // a brand-new phone shouldn't see onboarding if the PC already has a save: wait briefly for the first sync
  Promise.race([OPT.sync.start(), new Promise((r) => setTimeout(r, 1500))]).then(onboard, onboard);
})();
