/* BRIEFINGS — the video series with auto-pausing interactive checkpoints. */
(function () {
  "use strict";
  const { h, fmtClock } = OPT.util;
  const S = () => OPT.store.state;
  const EPS_FN = () => OPT.episodeIds(); // every season, in order (series "raids" is listed separately)
  const RAID_EPS_FN = () => (OPT.raidVideoIds ? OPT.raidVideoIds() : []);
  const isRaidVideo = (ep) => !!ep && ep.series === "raids";
  /** the list an episode belongs to: prev / next never jump between a season and the raids */
  const listFor = (ep) => (isRaidVideo(ep) ? RAID_EPS_FN() : EPS_FN());
  const raidOf = (ep) => (isRaidVideo(ep) && ep.raid && OPT_DATA.raids ? OPT_DATA.raids[ep.raid] || null : null);
  const raidHrefOf = (ep) => "#/raids?" + new URLSearchParams({ id: ep.raid }).toString();

  const epState = (id) => S().episodes[id] || {};
  const saveEp = (id, fn) =>
    OPT.store.update((s) => {
      s.episodes[id] = s.episodes[id] || { checkpoints: {} };
      s.episodes[id].checkpoints = s.episodes[id].checkpoints || {};
      fn(s.episodes[id]);
    });

  function cpStats(id) {
    const ep = OPT_DATA.episodes[id];
    const st = epState(id).checkpoints || {};
    const graded = ep.checkpoints.filter((c) => c.kind !== "prequestion");
    const answered = graded.filter((c) => st[c.id] && st[c.id].answered);
    const right = answered.filter((c) => st[c.id].correct);
    return { total: graded.length, answered: answered.length, right: right.length };
  }

  function markComplete(id) {
    const ep = OPT_DATA.episodes[id];
    if (epState(id).watched) return false;
    saveEp(id, (e) => {
      e.watched = true;
      e.completedAt = Date.now();
    });
    (ep.flashcards || []).forEach((fc, i) => OPT.srs.enrol(`f:${id}:${i}`, { ep: id }));
    OPT.player.addXP(120, "briefing complete");
    OPT.player.log("episodes");
    OPT.ui.toast(`BRIEFING CLEARED · ${ep.code}`, "mint", 3400, `+120 XP · ${ep.flashcards.length} flashcards added to your review queue`);
    OPT.sfx.play("rankup");
    if (id === "ep05") OPT.player.award("season1", "SEASON 01 COMPLETE", "Recursion, backtracking, DP and greedy — all five briefings cleared.");
    return true;
  }

  /* ---------------- episode list ---------------- */
  function renderList(root) {
    const next = OPT.plan.nextEpisode();
    // one group per season that has episodes; Season 01's header doubles as the page title
    OPT.SEASONS.forEach((season, si) => {
      const ids = OPT.seasonEpisodeIds(season.id).filter((id) => OPT_DATA.episodes[id]);
      if (ids.length) renderSeason(root, season, si, ids, next);
    });
    renderRaidList(root);
  }

  function renderSeason(root, season, si, ids, next) {
    root.appendChild(
      h(
        "div",
        { class: si ? "stagger mt-l" : "stagger" },
        h("div", { class: "label label--red" }, si ? season.short : `${season.code} // ${season.name}`),
        h("div", { class: "h1" }, si ? season.code : "BRIEFINGS"),
        h("p", { class: "lead" }, season.lead),
      ),
    );
    const list = h("div", { class: "stack mt-l stagger" });
    ids.forEach((id, i) => {
      const ep = OPT_DATA.episodes[id];
      if (!ep) return;
      const st = epState(id);
      const cs = cpStats(id);
      const card = h(
        "div",
        { class: `card card--hover brief-card ${id === next ? "is-next" : ""}`, onclick: () => OPT.go("briefings", { ep: id }) },
        h(
          "div",
          { class: "brief-poster", style: { "--poster": `url("${new URL(ep.poster, location.href).href}")` } },
          h("img", { src: ep.poster, alt: "", loading: "lazy", onerror: (e) => (e.target.style.display = "none") }),
          h("div", { class: "brief-num" }, String(Number(String(id).replace(/\D/g, "")) || i + 1).padStart(2, "0")), // the episode's own number (E05 → 05), not its list position
          h("div", { class: "brief-dur" }, fmtClock(ep.duration)),
        ),
        h(
          "div",
          { class: "stack", style: { gap: "8px", minWidth: 0 } },
          h("div", { class: "row" }, h("span", { class: "label label--red" }, ep.code), h("span", { class: "chip" }, `LEVEL ${ep.level}`), h("span", { class: "chip chip--cyan" }, `${ep.ratingBand[0]}–${ep.ratingBand[1]}`), st.watched ? h("span", { class: "chip chip--mint" }, "CLEARED") : id === next ? h("span", { class: "chip chip--red chip--solid" }, "NEXT UP") : null),
          h("div", { class: "h2" }, ep.title.toUpperCase()),
          h("div", { class: "muted" }, ep.tagline),
          h("div", { class: "row", style: { gap: "18px" } }, h("span", { class: "label" }, `${ep.checkpoints.length} CHECKPOINTS`), cs.answered ? h("span", { class: "label label--mint" }, `${cs.right}/${cs.total} CORRECT`) : null, h("span", { class: "label" }, `${ep.matches.length} RANKED MATCHES`)),
        ),
      );
      list.appendChild(card);
    });
    root.appendChild(list);
  }

  /* Boss Raid build-ups: one hard problem taken down rung by rung (not part of any season's order) */
  function renderRaidList(root) {
    const raidIds = RAID_EPS_FN().filter((id) => OPT_DATA.episodes[id]);
    if (!raidIds.length) return;
    root.appendChild(
      h(
        "div",
        { class: "stagger mt-l" },
        h("div", { class: "label label--red" }, "ONE HARD PROBLEM, BUILT UP FROM EASY ONES"),
        h("div", { class: "h1" }, "BOSS RAID BRIEFINGS"),
        h("p", { class: "lead" }, "Watch a rated boss problem shrink into a ladder of small, easy rungs. Then climb it yourself on the raid page, with a judge that runs your Python in the browser."),
      ),
    );
    const rlist = h("div", { class: "stack mt-l stagger" });
    raidIds.forEach((id, i) => {
      const ep = OPT_DATA.episodes[id];
      const st = epState(id);
      const cs = cpStats(id);
      const raid = raidOf(ep);
      const boss = raid && raid.boss;
      rlist.appendChild(
        h(
          "div",
          { class: "card card--hover brief-card", onclick: () => OPT.go("briefings", { ep: id }) },
          h(
            "div",
            { class: "brief-poster", style: { "--poster": `url("${new URL(ep.poster, location.href).href}")` } },
            h("img", { src: ep.poster, alt: "", loading: "lazy", onerror: (e) => (e.target.style.display = "none") }),
            h("div", { class: "brief-num" }, `R${raid && Number(raid.order) ? Number(raid.order) : i + 1}`),
            h("div", { class: "brief-dur" }, fmtClock(ep.duration)),
          ),
          h(
            "div",
            { class: "stack", style: { gap: "8px", minWidth: 0 } },
            h(
              "div",
              { class: "row" },
              h("span", { class: "label label--red" }, ep.code),
              h("span", { class: "chip chip--red" }, "BOSS RAID"),
              boss ? h("span", { class: "chip chip--cyan" }, `${String(boss.source || "").toUpperCase()} ${boss.ref || ""}${boss.rating ? " · " + (boss.ratingIsEstimate ? `≈${boss.rating} EST.` : boss.rating) : ""}`) : null,
              st.watched ? h("span", { class: "chip chip--mint" }, "CLEARED") : null,
            ),
            h("div", { class: "h2" }, ep.title.toUpperCase()),
            h("div", { class: "muted" }, ep.tagline),
            h(
              "div",
              { class: "row", style: { gap: "18px" } },
              h("span", { class: "label" }, `${ep.checkpoints.length} CHECKPOINTS`),
              cs.answered ? h("span", { class: "label label--mint" }, `${cs.right}/${cs.total} CORRECT`) : null,
              raid ? h("a", { class: "label link-tap", href: raidHrefOf(ep), onclick: (e) => e.stopPropagation() }, `THE RAID: ${raid.codename} ▸`) : null,
            ),
          ),
        ),
      );
    });
    root.appendChild(rlist);
  }

  /* ---------------- player ---------------- */
  function renderPlayer(root, id) {
    const ep = OPT_DATA.episodes[id];
    const LIST = listFor(ep);
    const idx = LIST.indexOf(id);
    const raid = raidOf(ep);
    let raf = 0;
    let saveTimer = 0;
    let overlayOpen = false;

    root.appendChild(
      h(
        "div",
        { class: "row row--between" },
        h("div", null, h("a", { href: "#/briefings", class: "label link-tap" }, "← ALL BRIEFINGS"), h("div", { class: "h1 mt-s" }, ep.title.toUpperCase()), h("div", { class: "row mt-s" }, h("span", { class: "label label--red" }, ep.code), h("span", { class: "chip" }, `LEVEL ${ep.level}`), h("span", { class: "chip chip--cyan" }, OPT.topic(ep.topic).name))),
        h(
          "div",
          { class: "row" },
          idx > 0 ? h("button", { class: "btn btn--sm btn--dark", onclick: () => OPT.go("briefings", { ep: LIST[idx - 1] }) }, "◀ PREV") : null,
          idx >= 0 && idx < LIST.length - 1 ? h("button", { class: "btn btn--sm btn--dark", onclick: () => OPT.go("briefings", { ep: LIST[idx + 1] }) }, "NEXT ▶") : null,
          raid ? h("a", { class: "btn btn--sm", href: raidHrefOf(ep) }, "ENTER THE RAID ▸") : null,
        ),
      ),
    );

    /* ---- video + overlay ---- */
    // the browser's own full-screen button is hidden: native video full screen would hide the checkpoint questions
    const video = h("video", { class: "brief-video", src: ep.video, poster: ep.poster, controls: true, playsinline: true, "webkit-playsinline": true, preload: "metadata", controlslist: "nofullscreen" });
    const rate0 = [0.75, 1, 1.25, 1.5].includes(S().profile.playbackRate) ? S().profile.playbackRate : 1;
    video.defaultPlaybackRate = rate0;
    video.playbackRate = rate0;
    video.addEventListener("loadedmetadata", () => (video.playbackRate = video.defaultPlaybackRate));
    // "pause menu" overlay: lives on <body> (no ancestor clip-path/transform can trap it) and moves into the
    // player while the player is full screen, so checkpoint questions show up in full screen too
    const overlay = h("div", { class: "cp-overlay hidden" });
    document.body.appendChild(overlay);
    const missing = h(
      "div",
      { class: "cp-missing hidden" },
      h("div", { class: "label label--amber" }, "VIDEO NOT RENDERED YET"),
      h("div", { class: "h2" }, "QUIZ MODE"),
      h("p", { class: "muted" }, `Couldn't load ${ep.video}. Render it from the studio (see README), or play the checkpoints below as a quiz.`),
    );
    const stage = h("div", { class: "brief-stage" }, video, missing);
    const FS_ICON = {
      on: '<svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="2.4"><path d="M4 9V4h5M15 4h5v5M20 15v5h-5M9 20H4v-5"/></svg>',
      off: '<svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="2.4"><path d="M9 4v5H4M20 9h-5V4M15 20v-5h5M4 15h5v5"/></svg>',
    };
    const fsBtn = h("button", { class: "brief-fs-btn", type: "button", title: "Full screen (F)", "aria-label": "Full screen", html: FS_ICON.on, onclick: () => toggleFullscreen() });
    const player = h("div", { class: "brief-player" }, stage, fsBtn);

    /* ---- full screen: the player (video + checkpoint overlay), not the bare <video> ---- */
    const fsEl = () => document.fullscreenElement || document.webkitFullscreenElement || null;
    const elFsOk = () => !!(document.fullscreenEnabled || document.webkitFullscreenEnabled) && !!(player.requestFullscreen || player.webkitRequestFullscreen);
    function nativeVideoFs() {
      // iPhone Safari: only the <video> itself can go full screen; checkpoints drop out of it (see openCheckpoint)
      try {
        if (video.webkitEnterFullscreen) video.webkitEnterFullscreen();
      } catch (e) {}
    }
    function enterFs() {
      if (!elFsOk()) return nativeVideoFs();
      try {
        const p = player.requestFullscreen ? player.requestFullscreen({ navigationUI: "hide" }) : player.webkitRequestFullscreen();
        if (p && p.catch) p.catch(nativeVideoFs);
      } catch (e) {
        nativeVideoFs();
      }
    }
    function exitFs() {
      try {
        const p = document.exitFullscreen ? document.exitFullscreen() : document.webkitExitFullscreen && document.webkitExitFullscreen();
        if (p && p.catch) p.catch(() => {});
      } catch (e) {}
    }
    function toggleFullscreen() {
      OPT.sfx.play("click");
      if (fsEl()) exitFs();
      else enterFs();
    }
    /** A checkpoint must be visible: leave any full screen the overlay can't be part of. */
    function leaveForeignFs() {
      try {
        if (video.webkitDisplayingFullscreen && video.webkitExitFullscreen) video.webkitExitFullscreen();
      } catch (e) {}
      const fe = fsEl();
      if (fe && fe !== player) exitFs();
    }
    const onFsChange = () => {
      const on = fsEl() === player;
      player.classList.toggle("is-fs", on);
      (on ? player : document.body).appendChild(overlay);
      fsBtn.innerHTML = on ? FS_ICON.off : FS_ICON.on;
      fsBtn.title = on ? "Exit full screen (F)" : "Full screen (F)";
      fsBtn.setAttribute("aria-label", fsBtn.title);
      try {
        // phones held upright: turn the video sideways while it's full screen (Android Chrome; ignored elsewhere)
        if (on && window.matchMedia("(pointer: coarse)").matches && screen.orientation && screen.orientation.lock) screen.orientation.lock("landscape").catch(() => {});
        else if (!on && screen.orientation && screen.orientation.unlock) screen.orientation.unlock();
      } catch (e) {}
    };
    document.addEventListener("fullscreenchange", onFsChange);
    document.addEventListener("webkitfullscreenchange", onFsChange);
    video.addEventListener("dblclick", (e) => {
      e.preventDefault();
      toggleFullscreen();
    });

    /* ---- side panel ---- */
    const chapterEls = [];
    const chapters = h(
      "div",
      { class: "stack", style: { gap: "4px" } },
      ep.chapters.map((c, i) => {
        const el = h(
          "button",
          {
            class: "chapter",
            onclick: () => {
              video.currentTime = c.time + 0.05;
              video.play().catch(() => {});
            },
          },
          h("span", { class: "label" }, String(i + 1).padStart(2, "0")),
          h("span", { style: { flex: 1, textAlign: "left" } }, c.label),
          h("span", { class: "dim mono", style: { fontSize: "12px" } }, fmtClock(c.time)),
        );
        chapterEls.push(el);
        return el;
      }),
    );
    const cpList = h("div", { class: "stack", style: { gap: "6px" } });
    function renderCpList() {
      cpList.innerHTML = "";
      const st = epState(id).checkpoints || {};
      ep.checkpoints.forEach((c, i) => {
        const s = st[c.id];
        const status = !s ? "—" : s.skipped ? "SKIPPED" : c.kind === "prequestion" ? "GUESSED" : s.correct ? "CORRECT" : "MISSED";
        const color = !s ? "var(--dim)" : s.skipped ? "var(--dim)" : c.kind === "prequestion" ? "var(--cyan)" : s.correct ? "var(--mint)" : "var(--red)";
        cpList.appendChild(
          h(
            "button",
            {
              class: "chapter",
              onclick: () => {
                video.currentTime = Math.max(0, c.time - 6);
                video.play().catch(() => {});
              },
            },
            h("span", { class: "cp-diamond", style: { background: s && !s.skipped ? color : "transparent", borderColor: color } }),
            h("span", { style: { flex: 1, textAlign: "left" } }, c.title.replace("CHECKPOINT · ", "")),
            h("span", { class: "label", style: { color } }, status),
          ),
        );
      });
    }
    renderCpList();

    const speeds = h(
      "div",
      { class: "seg", title: "Playback speed (remembered)" },
      [0.75, 1, 1.25, 1.5].map((r) =>
        h(
          "button",
          {
            class: r === rate0 ? "on" : "",
            onclick: (e) => {
              video.defaultPlaybackRate = r;
              video.playbackRate = r;
              [...e.target.parentNode.children].forEach((b) => b.classList.remove("on"));
              e.target.classList.add("on");
              OPT.store.update((s) => (s.profile.playbackRate = r));
            },
          },
          `${r}×`,
        ),
      ),
    );
    const ccBtn = h(
      "button",
      {
        class: "btn btn--sm btn--dark",
        onclick: () => {
          OPT.store.update((s) => (s.profile.captions = !s.profile.captions));
          setCaptions();
        },
      },
      "CC",
    );

    const side = h(
      "div",
      { class: "card card--flat brief-side" },
      h("div", { class: "row row--between" }, speeds, ccBtn),
      h("div", { class: "label mt" }, "CHAPTERS"),
      chapters,
      h("div", { class: "label mt" }, "CHECKPOINTS"),
      cpList,
    );
    root.appendChild(h("div", { class: "brief-layout mt" }, player, side));

    /* ---- captions (built in JS so they work from file://) ---- */
    let track = null;
    function setCaptions() {
      if (!track) {
        try {
          track = video.addTextTrack("captions", "English", "en");
          ep.captions.forEach((c) => track.addCue(new VTTCue(c.start, c.end, c.text)));
        } catch (e) {
          track = null;
        }
      }
      if (track) track.mode = S().profile.captions ? "showing" : "hidden";
      ccBtn.classList.toggle("btn--cyan", !!S().profile.captions);
    }
    setCaptions();

    /* ---- checkpoint engine ---- */
    const cpRecord = (c) => (epState(id).checkpoints || {})[c.id];
    /** answered for real (a SKIPPED checkpoint fires again when playback reaches it) */
    const cpAnswered = (c) => !!(cpRecord(c) && cpRecord(c).answered);
    /** answered or skipped (used for resume + skip bookkeeping) */
    const cpHandled = (c) => !!cpRecord(c);
    function openCheckpoint(c, n) {
      overlayOpen = true;
      video.pause();
      leaveForeignFs();
      OPT.sfx.play("lock");
      overlay.innerHTML = "";
      const pre = c.kind === "prequestion";
      const cont = h(
        "button",
        {
          class: "btn btn--lg hidden",
          onclick: () => {
            closeOverlay();
            programmaticSeek = true;
            video.currentTime = c.resumeAt;
            video.play().catch(() => {});
          },
        },
        "CONTINUE ▶",
      );
      const mcq = OPT.ui.mcq({
        prompt: c.prompt,
        code: c.code,
        options: c.options,
        answer: c.answer,
        explain: c.explain,
        kind: c.kind,
        compact: true,
        onAnswer: (ok, choice) => {
          saveEp(id, (e) => (e.checkpoints[c.id] = { answered: true, correct: ok, choice, t: Date.now() }));
          if (pre) OPT.player.addXP(5, "pre-question");
          else {
            OPT.player.addXP(ok ? 15 : 4, "checkpoint");
            const mid = (ep.ratingBand[0] + ep.ratingBand[1]) / 2;
            const res = OPT.player.rate({ topic: ep.topic, difficulty: mid, score: ok ? 1 : 0, k: 8, source: "checkpoint" });
            if (res.delta) OPT.ui.toast(`${OPT.topic(ep.topic).short} ${res.delta > 0 ? "+" : ""}${res.delta}`, ok ? "mint" : "red", 1600);
          }
          renderCpList();
          cont.classList.remove("hidden");
          setTimeout(() => cont.focus(), 50);
        },
      });
      overlay.appendChild(
        h(
          "div",
          { class: `cp-card ${pre ? "is-pre" : ""}` },
          h(
            "div",
            { class: "row row--between" },
            h("div", { class: "row" }, h("span", { class: "cp-pause" }, h("i"), h("i")), h("span", { class: "h2" }, c.title)),
            h("span", { class: `label ${pre ? "label--amber" : "label--red"} pulse` }, pre ? "GUESS FIRST · NO PENALTY" : `CHECKPOINT ${n}`),
          ),
          h("div", { class: "mt" }, mcq),
          h("div", { class: "row mt cp-foot", style: { justifyContent: "space-between" } }, h("span", { class: "muted kbd-hint", style: { fontSize: "14px" } }, "1–4 to answer · Enter to continue"), cont),
        ),
      );
      overlay.classList.remove("hidden");
    }
    function closeOverlay() {
      overlayOpen = false;
      overlay.classList.add("hidden");
      overlay.innerHTML = "";
    }
    const graded = ep.checkpoints.filter((c) => c.kind !== "prequestion");
    function checkCheckpoints() {
      const t = video.currentTime;
      if (overlayOpen || video.paused) return;
      for (const c of ep.checkpoints) {
        if (!cpAnswered(c) && t >= c.pauseAt && t < c.resumeAt - 0.2) {
          openCheckpoint(c, graded.indexOf(c) + 1);
          break;
        }
      }
    }
    // rAF gives frame-accurate pauses; timeupdate keeps working when the tab is in the background
    video.addEventListener("timeupdate", checkCheckpoints);
    function tick() {
      const t = video.currentTime;
      checkCheckpoints();
      // current chapter highlight
      let cur = 0;
      ep.chapters.forEach((c, i) => {
        if (t >= c.time) cur = i;
      });
      chapterEls.forEach((el, i) => el.classList.toggle("on", i === cur));
      raf = requestAnimationFrame(tick);
    }
    raf = requestAnimationFrame(tick);

    let programmaticSeek = false;
    video.addEventListener("seeked", () => {
      // a USER jumping past an unanswered checkpoint = skipped (no penalty, no XP)
      if (programmaticSeek) {
        programmaticSeek = false;
        return;
      }
      const t = video.currentTime;
      ep.checkpoints.forEach((c) => {
        if (!cpHandled(c) && t >= c.resumeAt) saveEp(id, (e) => (e.checkpoints[c.id] = { skipped: true, t: Date.now() }));
      });
      renderCpList();
    });
    video.addEventListener("ended", () => {
      markComplete(id);
      showDebrief(true);
    });
    video.addEventListener("timeupdate", () => {
      if (video.duration && video.currentTime > video.duration - 4 && !epState(id).watched) {
        markComplete(id);
        showDebrief(false);
      }
    });
    video.addEventListener("error", () => {
      video.classList.add("hidden");
      missing.classList.remove("hidden");
      quiz.classList.remove("hidden");
    });
    saveTimer = setInterval(() => {
      if (!video.paused && video.currentTime > 5) saveEp(id, (e) => (e.progress = video.currentTime));
    }, 5000);

    // resume where you left off — but never past a checkpoint you haven't answered yet
    let prog = epState(id).progress;
    const firstOpen = ep.checkpoints.find((c) => !cpHandled(c));
    if (prog && firstOpen && prog > firstOpen.time - 1) prog = Math.max(0, firstOpen.time - 4);
    if (prog && prog > 10 && !epState(id).watched) {
      video.addEventListener(
        "loadedmetadata",
        () => {
          programmaticSeek = true;
          video.currentTime = prog;
          OPT.ui.toast(`RESUMED AT ${fmtClock(prog)}`, "cyan", 2200);
        },
        { once: true },
      );
    }

    const onKey = (e) => {
      if (overlayOpen) {
        const n = parseInt(e.key, 10);
        if (n >= 1 && n <= 4) {
          const btn = overlay.querySelectorAll(".option")[n - 1];
          if (btn && !btn.disabled) btn.click();
        } else if (e.key === "Enter") {
          const c = overlay.querySelector(".btn:not(.hidden)");
          if (c) c.click();
        }
        return;
      }
      if (e.target.tagName === "INPUT" || e.target.tagName === "TEXTAREA" || e.ctrlKey || e.metaKey || e.altKey) return;
      if (document.querySelector(".modal-wrap")) return;
      if (e.key === "f" || e.key === "F") {
        e.preventDefault();
        toggleFullscreen();
      } else if (e.key === " " && document.activeElement !== video && !(e.target.closest && e.target.closest("button, a"))) {
        e.preventDefault();
        video.paused ? video.play().catch(() => {}) : video.pause();
      }
    };
    document.addEventListener("keydown", onKey);

    /* ---- objectives / debrief ---- */
    root.appendChild(
      h(
        "div",
        { class: "grid grid-2 mt-l" },
        h("div", { class: "card card--flat" }, h("div", { class: "label label--cyan" }, "MISSION OBJECTIVES"), h("ul", { class: "obj-list" }, ep.objectives.map((o) => h("li", null, o)))),
        raid
          ? h(
              "div",
              { class: "card card--flat" },
              h("div", { class: "label label--red" }, "THE RAID FOR THIS BRIEFING"),
              h("div", { class: "h2 mt-s" }, raid.codename),
              h("p", { class: "muted" }, `${raid.boss.title} · ${raid.boss.source} ${raid.boss.ref}${raid.boss.rating ? (raid.boss.ratingIsEstimate ? ` · rated about ${raid.boss.rating} (estimate)` : " · rated " + raid.boss.rating) : ""}. ${raid.rungs.length} rungs, then the boss, with your Python judged in the browser.`),
              h("a", { class: "btn", href: raidHrefOf(ep) }, "ENTER THE RAID ▸"),
            )
          : h(
          "div",
          { class: "card card--flat" },
          h("div", { class: "label label--red" }, "RANKED MATCHES FOR THIS BRIEFING"),
          ep.matches.map((pid) => {
            const p = OPT.ranked.problem(pid);
            if (!p) return null;
            return h(
              "div",
              { class: "row row--between", style: { padding: "8px 0", borderBottom: "1px solid var(--line-faint)" } },
              h("span", null, h("b", null, `#${p.id} `), p.title, " ", h("span", { class: `chip diff-${p.difficulty}` }, p.difficulty)),
              h("button", { class: "btn btn--sm btn--dark", onclick: () => OPT.go("ranked", { pid: p.id }) }, "QUEUE"),
            );
          }),
        ),
      ),
    );
    const debrief = h("div", { class: "mt-l" });
    root.appendChild(debrief);
    function showDebrief(scroll) {
      debrief.innerHTML = "";
      const pc = ep.patternCard;
      const cs = cpStats(id);
      debrief.appendChild(OPT.ui.section("", "DEBRIEF"));
      debrief.appendChild(
        h(
          "div",
          { class: "grid grid-2" },
          h(
            "div",
            { class: "card card--accent" },
            h("div", { class: "label label--red" }, "PATTERN CARD"),
            h("div", { class: "h2 mt-s" }, pc.name),
            h("ul", { class: "obj-list" }, pc.rules.map((r) => h("li", null, r))),
            OPT.ui.code(pc.template),
          ),
          h(
            "div",
            { class: "stack" },
            h("div", { class: "card card--flat" }, h("div", { class: "label" }, "CHECKPOINTS"), h("div", { class: "display", style: { fontSize: "56px" } }, `${cs.right}/${cs.total}`), h("p", { class: "muted", style: { margin: 0 } }, cs.right === cs.total ? (raid ? "Clean sweep. Now climb the raid yourself." : "Clean sweep. You're ready for the ranked matches.") : "Missed some? They come back as flashcards — that's the point.")),
            h(
              "div",
              { class: "card card--flat" },
              h("div", { class: "label" }, "NEXT"),
              raid
                ? h("div", { class: "row mt-s" }, h("a", { class: "btn", href: raidHrefOf(ep) }, "CLIMB THE RAID ▸"), idx >= 0 && idx < LIST.length - 1 ? h("button", { class: "btn btn--ghost", onclick: () => OPT.go("briefings", { ep: LIST[idx + 1] }) }, "NEXT RAID BRIEFING") : null)
                : h("div", { class: "row mt-s" }, h("button", { class: "btn", onclick: () => OPT.go("ranked") }, "PLAY A RANKED MATCH"), idx >= 0 && idx < LIST.length - 1 ? h("button", { class: "btn btn--ghost", onclick: () => OPT.go("briefings", { ep: LIST[idx + 1] }) }, "NEXT BRIEFING") : null),
            ),
          ),
        ),
      );
      if (scroll) debrief.scrollIntoView({ behavior: "smooth" });
    }
    if (epState(id).watched) showDebrief(false);

    /* ---- quiz mode (always available below) ---- */
    const quiz = h("div", { class: "mt-l hidden" });
    const quizBtn = h(
      "button",
      {
        class: "btn btn--sm btn--ghost",
        onclick: () => {
          quiz.classList.toggle("hidden");
          quizBtn.textContent = quiz.classList.contains("hidden") ? "OPEN QUIZ MODE" : "HIDE QUIZ MODE";
        },
      },
      "OPEN QUIZ MODE",
    );
    root.appendChild(h("div", { class: "row mt-l" }, quizBtn, h("span", { class: "muted", style: { fontSize: "14px" } }, "All checkpoint questions without the video — great for a quick re-test.")));
    ep.checkpoints.forEach((c, i) => {
      quiz.appendChild(
        h(
          "div",
          { class: "card card--flat mt" },
          h("div", { class: "label" }, `${String(i + 1).padStart(2, "0")} · ${c.title}`),
          h(
            "div",
            { class: "mt-s" },
            OPT.ui.mcq({
              prompt: c.prompt,
              code: c.code,
              options: c.options,
              answer: c.answer,
              explain: c.explain,
              kind: c.kind,
              compact: true,
              onAnswer: (ok) => {
                if (!cpAnswered(c)) saveEp(id, (e) => (e.checkpoints[c.id] = { answered: true, correct: ok, t: Date.now(), quiz: true }));
                OPT.player.addXP(ok ? 6 : 2, "quiz");
                renderCpList();
              },
            }),
          ),
        ),
      );
    });
    root.appendChild(quiz);

    return () => {
      cancelAnimationFrame(raf);
      clearInterval(saveTimer);
      document.removeEventListener("keydown", onKey);
      document.removeEventListener("fullscreenchange", onFsChange);
      document.removeEventListener("webkitfullscreenchange", onFsChange);
      if (fsEl() === player || fsEl() === video) exitFs();
      try {
        if (screen.orientation && screen.orientation.unlock) screen.orientation.unlock();
      } catch (e) {}
      overlay.remove();
      if (video.currentTime > 5 && !epState(id).watched) saveEp(id, (e) => (e.progress = video.currentTime));
      video.pause();
      video.removeAttribute("src");
      video.load();
    };
  }

  OPT.register("briefings", {
    title: "Briefings",
    render(root, params) {
      if (params.ep && OPT_DATA.episodes && OPT_DATA.episodes[params.ep]) return renderPlayer(root, params.ep);
      renderList(root);
    },
  });
  OPT.briefings = { markComplete, cpStats };
})();
