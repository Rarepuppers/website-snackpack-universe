/* profile.js -- the optional arcade profile page (see account.js). */
(function () {
  "use strict";
  var A = window.SPAccount;
  var $ = function (id) { return document.getElementById(id); };
  var cat = null, data = null;
  var MONTHS = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];

  function status(text, id) { $(id || "pf-status").textContent = text || ""; }
  function show(id, on) { $(id).hidden = !on; }
  function option(select, value, label) {
    var o = document.createElement("option");
    o.value = value; o.textContent = label;
    select.appendChild(o);
  }
  function gameName(slug) {
    return slug.split("-").map(function (w) { return w ? w[0].toUpperCase() + w.slice(1) : w; }).join(" ").replace(/^(\d+)$/, "$1");
  }
  function nickname(adj, noun, num) { return adj + " " + noun + (Number(num) ? " " + num : ""); }

  // ── signed out ──
  function showSignedOut() {
    show("pf-signed-in", false);
    $("pf-avatar").textContent = "👤";
    $("pf-title").textContent = "Your arcade profile";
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

  var googleLoading = false;
  function loadGoogle() {
    if (googleLoading) return;
    googleLoading = true;
    status("Loading Google sign-in…", "pf-signin-status");
    var script = document.createElement("script");
    script.src = "https://accounts.google.com/gsi/client";
    script.async = true;
    script.onload = function () {
      status("", "pf-signin-status");
      google.accounts.id.initialize({
        client_id: cat.googleClientId,
        callback: function (response) {
          status("Signing in…", "pf-signin-status");
          A.signInWithGoogle(response.credential).then(function (result) {
            status("", "pf-signin-status");
            data = result;
            showSignedIn();
          }).catch(function (error) { status(error.message, "pf-signin-status"); });
        },
        auto_select: false,
        context: "signin",
        itp_support: true
      });
      $("pf-google-button").innerHTML = "";
      google.accounts.id.renderButton($("pf-google-button"), { theme: "outline", size: "large", text: "signin_with", shape: "pill" });
    };
    script.onerror = function () { googleLoading = false; status("Google sign-in couldn't load. Check your connection and try again.", "pf-signin-status"); };
    document.head.appendChild(script);
  }

  // ── signed in ──
  function showSignedIn() {
    show("pf-signin", false); show("pf-soon", false); show("pf-blocked", false);
    show("pf-signed-in", true);
    renderHeader(); renderName(); renderItems("avatar"); renderItems("badge"); renderProgress();
  }

  function renderHeader() {
    var p = data.profile;
    var avatar = cat.avatars.find(function (a) { return a.id === p.avatar; });
    var badge = cat.badges.find(function (b) { return b.id === p.badge; });
    $("pf-avatar").textContent = avatar ? avatar.icon : "👤";
    $("pf-title").textContent = p.nickname + (badge ? " " + badge.icon : "");
    $("pf-lead").textContent = "This is how you appear at online Thirteen tables." + (badge ? " Badge: " + badge.name + "." : "");
  }

  function renderName() {
    var p = data.profile, adj = $("pf-adj"), noun = $("pf-noun"), num = $("pf-num");
    if (!adj.options.length) {
      cat.adjectives.forEach(function (w) { option(adj, w, w); });
      cat.nouns.forEach(function (w) { option(noun, w, w); });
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
      b.setAttribute("aria-label", item.name + (open ? "" : ", locked: " + item.unlock.text));
      if (open) b.addEventListener("click", function () { save(kind === "avatar" ? { avatar: item.id } : { badge: item.id }, item.name + " chosen."); });
      box.appendChild(b);
    });
  }

  function renderProgress() {
    var pr = data.progress, p = data.profile;
    var since = new Date(p.memberSince).toLocaleDateString(undefined, { year: "numeric", month: "long", day: "numeric" });
    var tiles = [
      [pr.wins, "Wins"], [pr.starts, "Games played"], [pr.gamesTried, "Different games"],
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
      link.href = "/play/" + row.game + "/";
      link.textContent = gameName(row.game);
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
  $("pf-shuffle").addEventListener("click", function () {
    var pick = function (list) { return list[Math.floor(Math.random() * list.length)]; };
    $("pf-adj").value = pick(cat.adjectives);
    $("pf-noun").value = pick(cat.nouns);
    $("pf-num").value = String(pick(cat.numbers));
    preview();
  });
  $("pf-signout").addEventListener("click", function () {
    A.signOut().then(function () { data = null; status("Signed out."); showSignedOut(); });
  });
  $("pf-delete").addEventListener("click", function () {
    if (!window.confirm("Delete your profile? Your nickname, avatar, badges and play counts are removed for good.")) return;
    A.deleteProfile().then(function () { data = null; status("Your profile has been deleted."); showSignedOut(); })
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
