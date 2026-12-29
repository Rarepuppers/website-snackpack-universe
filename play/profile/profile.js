/* profile.js -- the optional arcade profile page (see account.js). */
(function () {
  "use strict";
  var A = window.SPAccount;
  var $ = function (id) { return document.getElementById(id); };
  var cat = null, data = null;
  var WELCOME_KEY = "sp_arcade_welcome";
  function welcomePending(on) {
    try { if (on === undefined) return localStorage.getItem(WELCOME_KEY) === "1"; if (on) localStorage.setItem(WELCOME_KEY, "1"); else localStorage.removeItem(WELCOME_KEY); } catch (e) { return false; }
  }
  var MONTHS = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];

  function status(text, id) { $(id || "pf-status").textContent = text || ""; }
  function show(id, on) { $(id).hidden = !on; }
  function option(select, value, label) {
    var o = document.createElement("option");
    o.value = value; o.textContent = label;
    select.appendChild(o);
  }
  var gameTitles = {
    "typing": "Snack Typer",
    "math-facts": "Fact Sprint",
    "freecell": "FreeCell",
    "tripeaks": "TriPeaks Solitaire",
    "pyramid": "Pyramid Solitaire",
    "mahjong": "Mahjong Solitaire",
    "snackwords": "SnackWords",
    "snakes-and-ladders": "Snakes & Ladders",
    "five-dice": "Dice Score",
    "keepy-uppy": "Keepy-Uppy"
  };
  function gameName(slug) {
    if (Object.hasOwn(gameTitles, slug)) return gameTitles[slug];
    return slug.split("-").map(function (w) { return w ? w[0].toUpperCase() + w.slice(1) : w; }).join(" ").replace(/^(\d+)$/, "$1");
  }
  function nickname(adj, noun, num) { return (adj ? adj+" " : "") + noun + (Number(num) ? " " + num : ""); }

  // ── signed out ──
  function showSignedOut() {
    show("pf-signed-in", false);
    window.arcadeProfile=null
    window.dispatchEvent(new Event("career-clear"))
    for(const id of ["nine-home","nine-extra","nine-circles","pf-games","pf-recent","pf-progress"])$(id).replaceChildren()
    $("pf-lead").textContent=location.hash.startsWith("#circle=")?"Sign in to review a private Game Circle invitation.":location.hash.startsWith("#join=")?"Sign in to review a private Play Anytime invitation.":"Save favourites, collect badges and play a turn when you have time."
    $("ar-inbox").replaceChildren();$("ar-tools").replaceChildren()
    $("pf-avatar").hidden=true;
    $("pf-title").textContent = "Play across devices";
    $("pf-avatar").textContent="👤";$("pf-name-preview").textContent=""; $("lock-first").checked=$("lock-last").checked=false;$("pf-style").value="";
    if (!cat.googleClientId) { show("pf-soon", true); return; }
    if (A.ageBlocked()) { show("pf-blocked", true); return; }
    show("pf-signin", true);
  }

  function setUpAgeForm() {
    var month = $("pf-month"), year = $("pf-year"), now = new Date();
    MONTHS.forEach(function (m, i) { option(month, String(i + 1), m); });
    for (var y = now.getFullYear(); y >= now.getFullYear() - 100; y--) option(year, String(y), String(y));
    $("pf-age-form").addEventListener("submit", function (event) {
      event.preventDefault();
      var m = Number(month.value), y = Number(year.value);
      if (!m || !y) return;
      var age = now.getFullYear() - y - (now.getMonth() + 1 < m ? 1 : 0);
      if (age < 13) {
        A.blockForAge();
        show("pf-signin", false);
        show("pf-blocked", true);
        return;
      }
      show("pf-age", false);
      show("pf-google", true);
      loadGoogle();
    });
  }

  $("pf-copy-link").addEventListener("click", async function () {
    var url = document.querySelector('link[rel="canonical"]').href;
    try {
      await navigator.clipboard.writeText(url);
      status("Link copied. Paste it into your regular browser.", "pf-copy-status");
    } catch (error) {
      status("Copy this address into your browser: " + url, "pf-copy-status");
    }
  });

  var googleLoading = false;
  function loadGoogle() {
    if (googleLoading) return;
    googleLoading = true;
    status("Loading Google sign-in…", "pf-signin-status");
    var script = document.createElement("script");
    script.src = "https://accounts.google.com/gsi/client";
    script.async = true;
    script.onload = function () {
      if (!window.google || !window.google.accounts || !window.google.accounts.id) { script.onerror(); return; }
      status("", "pf-signin-status");
      google.accounts.id.initialize({
        client_id: cat.googleClientId,
        callback: function (response) {
          status("Signing in…", "pf-signin-status");
          if($('tab-only').checked)sessionStorage.setItem('sp_tab_only','1')
          else sessionStorage.removeItem('sp_tab_only')
          A.signInWithGoogle(response.credential).then(function (result) {
            status("", "pf-signin-status");
            data = result;
            if (result.created) welcomePending(true);
            showSignedIn();
            if (result.created) window.scrollTo({ top: $("pf-signed-in").offsetTop - 80, behavior: "smooth" });
          }).catch(function (error) { status(error.message + " Try again or open this page in your regular browser.", "pf-signin-status"); });
        },
        auto_select: false,
        button_auto_select: false,
        context: "signin",
        itp_support: true
      });
      $("pf-google-button").innerHTML = "";
      google.accounts.id.renderButton($("pf-google-button"), { theme: "outline", size: "large", text: "signin_with", shape: "pill",
        click_listener: function () {
          status("Choose an account in the Google window. If it doesn’t open, copy the profile page link and try your regular browser.", "pf-signin-status");
        }
      });
    };
    script.onerror = function () { googleLoading = false; status("Google sign-in couldn’t load. Check your connection or open this page in your regular browser.", "pf-signin-status"); };
    document.head.appendChild(script);
  }

  // ── signed in ──
  function showSignedIn() {
    show("pf-signin", false); show("pf-soon", false); show("pf-blocked", false);
    $("pf-avatar").hidden=false;show("pf-signed-in", true);
    window.arcadeProfile=data;window.dispatchEvent(new CustomEvent("room-profile",{detail:data}))
    const dest=new URLSearchParams(location.search).get('return')
    if(dest&&/^\/play\/[a-z0-9-]+\/(?:[a-z0-9-]+\/)?$/.test(dest)&&!dest.startsWith('/play/profile/')){location.replace(dest);return}
    renderAtlas(); renderHeader(); renderWelcome(); renderSeat(); renderRecent(); renderName(); renderItems("avatar"); renderItems("badge"); renderProgress();
  }

  // First visit after making a profile: offer to keep or shuffle the starting name.
  var welcomeName = null;
  function renderWelcome() {
    var on = welcomePending();
    show("pf-welcome", on);
    if (!on) return;
    if (!welcomeName) welcomeName = { adj: data.profile.adj, noun: data.profile.noun, num: data.profile.num };
    $("pf-welcome-name").textContent = nickname(welcomeName.adj, welcomeName.noun, welcomeName.num);
  }

  function identityText(p) {
    var avatar = cat.avatars.find(function (a) { return a.id === p.avatar; });
    var badge = cat.badges.find(function (b) { return b.id === p.badge; });
    return (avatar ? avatar.icon + " " : "") + p.nickname + (badge ? " " + badge.icon : "");
  }
  function renderSeat() { $("pf-seat-you").textContent = identityText(data.profile); }

  function findItem(key) {
    var parts = key.split(":"), list = parts[0] === "avatar" ? cat.avatars : cat.badges;
    var item = list.find(function (x) { return x.id === parts[1]; });
    return item ? { kind: parts[0] === "avatar" ? "Avatar" : "Badge", item: item } : null;
  }
  function renderRecent() {
    var box = $("pf-recent"), rows = (data.recent || []).map(function (r) { var f = findItem(r.item); return f && { f: f, at: r.at }; }).filter(Boolean);
    show("pf-recent-section", rows.length > 0);
    box.innerHTML = "";
    rows.forEach(function (r) {
      var span = document.createElement("span");
      span.className = "pf-recent-item";
      span.innerHTML = '<span class="pf-icon" aria-hidden="true"></span><span></span><small></small>';
      span.children[0].textContent = r.f.item.icon;
      span.children[1].textContent = r.f.item.name;
      span.children[2].textContent = r.f.kind + " · " + new Date(r.at).toLocaleDateString(undefined, { month: "short", day: "numeric" });
      box.appendChild(span);
    });
  }

  // How far along a locked item is, for example "6 of 10" or "Day 3 of 7".
  function progressFor(item) {
    var rule = item.unlock, have = (data.progress && data.progress[rule.key]) || 0;
    if (rule.key === "supporter" || rule.key === "signedIn") return null;
    var done = Math.min(have, rule.at);
    return { pct: Math.round((done / rule.at) * 100), text: rule.key === "memberDays" ? "Day " + done + " of " + rule.at : done + " of " + rule.at };
  }

  function renderHeader() {
    var p = data.profile;
    var avatar = cat.avatars.find(function (a) { return a.id === p.avatar; });
    var badge = cat.badges.find(function (b) { return b.id === p.badge; });
    $("pf-avatar").textContent = avatar ? avatar.icon : "👤";
    $("pf-title").textContent = p.nickname + (badge ? " " + badge.icon : "");
    $("pf-lead").textContent = "Your name at online tables and on any weekly boards you join." + (badge ? " Badge: " + badge.name + "." : "");
  }

  function renderName() {
    var p = data.profile, adj = $("pf-adj"), noun = $("pf-noun"), num = $("pf-num");
    if (!adj.options.length) {
      if(cat.styles){
        option(adj, "", "None");
        Object.keys(cat.styles).forEach(function(s){option($("pf-style"),s,s)});
        $("pf-style").onchange=shuffle;
      }
      cat.adjectives.slice().sort().forEach(function (w) { option(adj, w, w); });
      cat.nouns.slice().sort().forEach(function (w) { option(noun, w, w); });
      option(num, "0", "None");
      cat.numbers.forEach(function (n) { option(num, String(n), String(n)); });
      [adj, noun, num].forEach(function (s) { s.addEventListener("change", preview); });
    }
    adj.value = p.adj; noun.value = p.noun; num.value = String(p.num);
    preview();
  }
  function preview() { $("pf-name-preview").textContent = nickname($("pf-adj").value, $("pf-noun").value, $("pf-num").value); }

  function renderItems(kind) {
    var list = kind === "avatar" ? cat.avatars : cat.badges;
    var box = $(kind === "avatar" ? "pf-avatars" : "pf-badges");
    var have = new Set(data.unlocked);
    var chosen = data.profile[kind];
    box.innerHTML = "";
    list.forEach(function (item) {
      var open = have.has(kind + ":" + item.id);
      var b = document.createElement("button");
      b.type = "button";
      b.className = "pf-item";
      b.disabled = !open;
      b.setAttribute("aria-pressed", String(item.id === chosen));
      b.innerHTML = '<span class="pf-icon" aria-hidden="true"></span><strong></strong><small></small>';
      b.querySelector(".pf-icon").textContent = item.icon;
      b.querySelector("strong").textContent = item.name;
      b.querySelector("small").textContent = open ? (item.id === chosen ? "Chosen" : "Unlocked") : "Locked · " + item.unlock.text;
      var step = open ? null : progressFor(item);
      if (step) {
        var count = document.createElement("span");
        count.className = "pf-count";
        count.textContent = step.text;
        var bar = document.createElement("span");
        bar.className = "pf-bar";
        bar.setAttribute("aria-hidden", "true");
        bar.innerHTML = "<i></i>";
        bar.firstChild.style.width = step.pct + "%";
        b.appendChild(bar); b.appendChild(count);
      }
      b.setAttribute("aria-label", item.name + (open ? "" : ", locked: " + item.unlock.text + (step ? ", " + step.text : "")));
      if (open) b.addEventListener("click", function () { save(kind === "avatar" ? { avatar: item.id } : { badge: item.id }, item.name + " chosen."); });
      box.appendChild(b);
    });
  }

  var keepingVersion = null;
  function renderKeeping() {
    var session = A.session();
    show("pf-keeping", false);
    keepingVersion = null;
    if (!A.keeping) return;
    A.keeping({action:"profile"}).then(function (x) {
      if (session !== A.session() || !(x.updated||x.matchUpdated||x.roomUpdated)) return;
      keepingVersion = {generation:x.generation,revision:x.revision};
      var wins=0, plays=0;
      x.records.forEach(function (row) { wins+=row.wins; plays+=row.plays; });
      status((x.updated?"Solo backup " + new Date(x.updated).toLocaleString():"No solo backup") + (x.matchUpdated?" · Match backup " + new Date(x.matchUpdated).toLocaleString():"") + (x.roomUpdated?" · Online matches saved":"") + " · Completed runs " + plays + " · Wins " + wins, "pf-keeping-status");
      show("pf-keeping", true);
    }).catch(function () { /* Profile and other games remain available. */ });
  }
  $("pf-keeping-delete").addEventListener("click", function () {
    if (!keepingVersion || !confirm("Permanently delete your Keeping Up saves, results, achievements and all your online rooms for both players? Local saves stay on your devices.")) return;
    A.keeping(Object.assign({action:"delete"},keepingVersion)).then(function () {
      keepingVersion=null;
      show("pf-keeping",false);
      status("Keeping Up cloud data deleted.");
    }).catch(function () { status("Refresh the profile and try again.", "pf-keeping-status"); });
  });
  var atlasGeneration = null;
  function renderAtlas() {
    renderKeeping();
    var session = A.session(), list = $("pf-atlas-stats");
    list.replaceChildren();
    show("pf-atlas-delete", false);
    if (!A.atlas) { status("Refresh to load Atlas sync.", "pf-atlas-status"); return; }
    A.atlas({action:"profile"}).then(function (response) {
      if (session !== A.session()) return;
      var x = response.snapshot;
      atlasGeneration = response.generation;
      if (!x) {
        status("No cloud save yet. Open Atlas sync to bring your best score, daily results and passport here.", "pf-atlas-status");
        return;
      }
      var counts = Object.values(x.countries);
      var strong = counts.filter(function (v) {
        return Math.round(100 * (0.7 * v[1] + 0.3 * v[2]) / v[0] * Math.min(1, v[0] / 5)) >= 60;
      }).length;
      var outlines = Object.values(x.outlines).filter(function (v) { return v[0]; });
      var stats = [[x.best,"Best score"], [x.returns,"Daily return streak"], [outlines.length,"Outlines solved"],
        [Object.keys(x.stamps).length + " / 8","Starter stamps"], [Object.keys(x.seals).length,"Passport seals"],
        [Object.keys(x.achievements).length,"Achievements"], [counts.length,"Countries practised"], [strong,"At 60% mastery or higher"]];
      stats.forEach(function (pair) {
        var tile = document.createElement("div"), n = document.createElement("b"), label = document.createElement("span");
        tile.className = "pf-stat"; n.textContent = pair[0]; label.textContent = pair[1];
        tile.append(n,label); list.appendChild(tile);
      });
      status("Save updated " + new Date(response.updated).toLocaleString() + ". Daily streaks count completed days, even with breaks. Outline totals cover the latest 400 results.", "pf-atlas-status");
      show("pf-atlas-delete", true);
    }).catch(function () { status("Could not load Atlas progress. Refresh to retry.", "pf-atlas-status"); });
  }
  $("pf-atlas-delete").addEventListener("click", function () {
    if (!atlasGeneration || !confirm("Delete the Atlas cloud save and disconnect all devices? Local progress will remain.")) return;
    var button = this;
    button.disabled = true;
    A.atlas({action:"delete", generation:atlasGeneration}).then(function () {
      atlasGeneration = null;
      window.dispatchEvent(new Event("records-refresh"));
      $("pf-atlas-stats").replaceChildren();
      show("pf-atlas-delete",false);
      status("Cloud save deleted. Devices must reconnect before syncing again.", "pf-atlas-status");
    }).catch(function () { status("Could not delete the cloud save. Refresh and try again.", "pf-atlas-status"); })
      .finally(function () { button.disabled = false; });
  });

  function renderProgress() {
    var pr = data.progress, p = data.profile;
    var since = new Date(p.memberSince).toLocaleDateString(undefined, { year: "numeric", month: "long", day: "numeric" });
    var tiles = [
      [pr.wins, "Wins"], [pr.starts, "Reported starts"], [pr.gamesTried, "Different games"],
      [pr.thirteenWins, "Thirteen wins"], [pr.onlineWins, "Online table wins"], [pr.daysPlayed, "Days played"], [since, "Member since"]
    ];
    $("pf-progress").innerHTML = "";
    tiles.forEach(function (t) {
      var d = document.createElement("div");
      d.className = "pf-stat";
      d.innerHTML = "<b></b><span></span>";
      d.querySelector("b").textContent = t[0];
      d.querySelector("span").textContent = t[1];
      $("pf-progress").appendChild(d);
    });
    var body = $("pf-games");
    body.innerHTML = "";
    if (!data.stats.length) {
      body.innerHTML = '<tr><td colspan="3">Play any arcade game while signed in and it appears here.</td></tr>';
      return;
    }
    data.stats.forEach(function (row) {
      var tr = document.createElement("tr");
      tr.innerHTML = "<td><a class=\"text-link\"></a></td><td></td><td></td>";
      var link = tr.querySelector("a");
      link.href = "/play/"
      import('../library-data.js').then(({library})=>{if(Object.hasOwn(library,row.game))link.href=library[row.game][1]})
      link.textContent = gameName(row.game);
      if (/^[a-z0-9-]+$/.test(row.game)) {
        var art = document.createElement("img");
        art.alt = "";
        art.width = art.height = 36;
        art.loading = "lazy";
        art.onerror = function () { art.remove(); };
        art.src = "../tiles/" + row.game + ".webp";
        link.classList.add("pf-game");
        link.prepend(art);
      }
      tr.children[1].textContent = row.starts;
      tr.children[2].textContent = row.wins;
      body.appendChild(tr);
    });
  }

  function save(changes, done) {
    status("Saving…");
    A.update(changes).then(function (result) {
      data = result;
      showSignedIn();
      status(done);
    }).catch(function (error) { status(error.message); });
  }

  $("pf-name-form").addEventListener("submit", function (event) {
    event.preventDefault();
    save({ adj: $("pf-adj").value, noun: $("pf-noun").value, num: Number($("pf-num").value) }, "Nickname saved.");
  });
  function randomName() {
    var pick = function (list) { return list[Math.floor(Math.random() * list.length)]; };
    return { adj: pick(cat.adjectives), noun: pick(cat.nouns), num: pick(cat.numbers) };
  }
  $("pf-welcome-shuffle").addEventListener("click", function () {
    welcomeName = randomName();
    renderWelcome();
  });
  $("pf-welcome-keep").addEventListener("click", function () {
    var w = welcomeName, p = data.profile;
    welcomePending(false); welcomeName = null;
    if (w && (w.adj !== p.adj || w.noun !== p.noun || Number(w.num) !== Number(p.num))) save({ adj: w.adj, noun: w.noun, num: Number(w.num) }, "Nickname saved.");
    else { show("pf-welcome", false); status("Nickname kept."); }
  });
  $("pf-welcome-pick").addEventListener("click", function () { welcomePending(false); welcomeName = null; show("pf-welcome", false); });
  function shuffle(){
    const [first,last]=cat.styles?.[$("pf-style").value]||[]
    const pick=list=>list[Math.floor(Math.random()*list.length)]
    if(!$("lock-first").checked)$("pf-adj").value=pick(first===undefined ? cat.adjectives : first.split(" "))
    if(!$("lock-last").checked)$("pf-noun").value=pick(last ? last.split(" ") : cat.nouns)
    preview()
  }
  $("pf-shuffle").addEventListener("click",shuffle);
  $("pf-signout").addEventListener("click", function () {
    welcomePending(false);
    A.signOut().then(function () { data = null; status("Signed out."); showSignedOut(); });
  });
  $("pf-delete").addEventListener("click", function () {
    if (!window.confirm("Delete your profile? Your cloud library, matches, profile, linked game backups and play counts are removed for good. Separate newsletter settings will not change.")) return;
    A.deleteProfile().then(function () { welcomePending(false); data = null; status("Your profile has been deleted."); showSignedOut(); })
      .catch(function (error) { status(error.message); });
  });

  // ── start ──
  setUpAgeForm();
  A.catalog().then(function (c) {
    cat = c;
    if (!A.signedIn()) { showSignedOut(); return; }
    status("Loading your profile…");
    A.me().then(function (result) { data = result; status(""); showSignedIn(); })
      .catch(function (error) {
        if (error.status === 401) { status("You've been signed out. Sign in again to see your profile."); showSignedOut(); }
        else status("Couldn't load your profile. " + error.message);
      });
  }).catch(function () { status("Profiles can't be reached right now. Every game still works without one."); });
})();
