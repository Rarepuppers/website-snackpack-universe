/* account.js -- optional arcade profiles (see /play/profile/ and /privacy/arcade/).
 *
 * Guest records stay on this device. Signed in (a session
 * token in this browser), each game page reports its first start and legacy milestones to
 * the profile server, which keeps per-game counts and unlocks avatars and badges.
 * Profiles hold a picked nickname, avatar, badge and play counts: no email or name.
 */
(function () {
  "use strict";
  if (window.SPAccount) return;

  var API = "https://snackpack-arcade-rooms.snackpackuniverse.workers.dev";
  var local = /^(localhost|127\.0\.0\.1)$/.test(location.hostname);
  if (local) {
    var override = new URLSearchParams(location.search).get("roomsUrl");
    try {
      if (override) sessionStorage.setItem("sp_rooms_url", override);
      API = override || sessionStorage.getItem("sp_rooms_url") || API;
    } catch (e) { API = override || API; }
  }

  var SESSION_KEY = "sp_arcade_session";
  var AGE_BLOCK_KEY = "sp_arcade_age_block";
  var CACHE_KEY = "sp_arcade_profile";

  function get(key) { try { return sessionStorage.getItem(key)||localStorage.getItem(key); } catch (e) { return null; } }
  function set(key, value) { try {
    if(value==null){sessionStorage.removeItem(key);localStorage.removeItem(key)}
    else if(sessionStorage.getItem('sp_tab_only')&&key!==AGE_BLOCK_KEY)sessionStorage.setItem(key,value)
    else localStorage.setItem(key,value); } catch (e) {} }

  function request(path, options) {
    options = options || {};
    var headers = { "Content-Type": "application/json" };
    var session = get(SESSION_KEY);
    if (session) headers.Authorization = "Bearer " + session;
    return fetch(API + path, {
      method: options.method || "GET",
      keepalive: path === "/me/event" || options.body?.action==="careerFinish",
      headers: headers,
      body: options.body ? JSON.stringify(options.body) : undefined,
      credentials: "omit",
      referrerPolicy: "no-referrer"
    }).then(function (response) {
      return response.json().catch(function () { return {}; }).then(function (data) {
        if (response.status === 401 && path !== "/auth/google") { set(SESSION_KEY, null); set(CACHE_KEY, null); }
        if (!response.ok) { var error = new Error(data.error || "Something went wrong. Try again."); error.status = response.status; throw error; }
        return data;
      });
    });
  }

  var catalogPromise = null;
  var api = {
    url: API,
    session: function () { return get(SESSION_KEY); },
    signedIn: function () { return !!get(SESSION_KEY); },
    ageBlocked: function () { return get(AGE_BLOCK_KEY) === "1"; },
    blockForAge: function () { set(AGE_BLOCK_KEY, "1"); },
    cached: function () { try { return JSON.parse(get(CACHE_KEY) || "null"); } catch (e) { return null; } },
    catalog: function () {
      if (!catalogPromise) catalogPromise = request("/catalog").catch(function (e) { catalogPromise = null; throw e; });
      return catalogPromise;
    },
    remember: function (data) {
      if (data && data.profile) set(CACHE_KEY, JSON.stringify({ profile: data.profile, unlocked: data.unlocked, at: Date.now() }));
      renderChip();
      return data;
    },
    signInWithGoogle: function (credential) {
      return request("/auth/google", { method: "POST", body: { credential: credential } }).then(function (data) {
        set(SESSION_KEY, data.session);
        return api.remember(data);
      });
    },
    arcade: body=>request("/me/arcade",{method:"POST",body}),
    rooms: function (body) { return request("/me/rooms", { method:"POST", body:body }); },
    thirteen: function (body) { return request("/me/thirteen", { method:"POST", body:body }); },
    bastion: function (body) { return request("/me/bastion", { method: "POST", body: body }); },
    atlas: function (body) { return request("/me/atlas", { method: "POST", body: body }); },
    keeping: function (body) { return request("/me/keeping", { method:"POST", body:body }); },
    me: function () { return request("/me").then(api.remember); },
    update: function (changes) { return request("/me", { method: "POST", body: changes }).then(api.remember); },
    signOut: function () {
      return request("/auth/logout", { method: "POST" }).catch(function () {}).then(function () { set(SESSION_KEY, null); set(CACHE_KEY, null); renderChip(); });
    },
    deleteProfile: function () {
      return request("/me/delete", { method: "POST" }).then(function () { set(SESSION_KEY, null); set(CACHE_KEY, null); renderChip(); });
    },
    report: function (game, action) {
      if (!get(SESSION_KEY)) return Promise.resolve(null);
      return request("/me/event", { method: "POST", body: { game: game, action: action } }).then(function (data) {
        if (data.newlyUnlocked && data.newlyUnlocked.length) announce(data.newlyUnlocked);
        return data;
      }).catch(function () { return null; });
    }
  };
  window.SPAccount = api;

  // ── header chip on arcade pages: "Sign in", or your avatar and nickname ──
  // Only under /play/ (never /read/ or the rest of the site), and not shown to a
  // device that said its player is under 13. Styles live in site.css.
  var chip = null;
  function renderChip() {
    if (!chip) return;
    var cached = api.cached(), p = cached && cached.profile;
    chip.innerHTML = "";
    if (api.signedIn() && p) {
      chip.classList.add("is-signed-in");
      var icon = document.createElement("span");
      icon.className = "sp-account-chip-icon";
      icon.setAttribute("aria-hidden", "true");
      icon.textContent = p.avatarIcon || "👤";
      var name = document.createElement("span");
      name.className = "sp-account-chip-name";
      name.textContent = p.nickname + (p.badgeIcon ? " " + p.badgeIcon : "");
      chip.appendChild(icon); chip.appendChild(name);
      if(location.pathname==='/play/'||location.pathname==='/play/profile/'){
        api.arcade({action:'turnCount'}).then(function(r){if(r.count&&chip.contains(name)){
          name.textContent+=' · '+r.count+' to play'
          chip.setAttribute('aria-label','My Arcade Room, '+r.count+' turns waiting')
          var badge=document.createElement('b');badge.textContent=r.count;badge.className='turn-count';chip.appendChild(badge)
        }}).catch(function(){})
      }
      chip.setAttribute("aria-label", "My Arcade Room · " + p.nickname);
      chip.hidden = false;
    } else {
      chip.classList.remove("is-signed-in");
      chip.textContent = "Sign in";
      chip.setAttribute("aria-label", "Sign in to My Arcade Room");
      // The profile page is the sign-in page; a link to itself would be noise.
      chip.hidden = api.ageBlocked() || /^\/play\/profile\//.test(location.pathname);
    }
  }
  function mountChip() {
    var bar = document.querySelector(".topbar-inner");
    if (!bar || bar.querySelector(".sp-account-chip")) return;
    chip = document.createElement("a");
    chip.className = "sp-account-chip";
    chip.href = "/play/profile/"+(!api.signedIn()&&/^\/play\/[a-z0-9-]+\/(?:[a-z0-9-]+\/)?$/.test(location.pathname)&&!location.pathname.includes("/profile/")?'?return='+encodeURIComponent(location.pathname):'');
    bar.classList.add("has-account-chip");
    bar.appendChild(chip);
    renderChip();
    // Refresh the cached name and avatar now and then (or when an older cache lacks the icon).
    var cached = api.cached();
    if (api.signedIn() && (!cached || !cached.profile || !cached.profile.avatarIcon || Date.now() - (cached.at || 0) > 30 * 60 * 1000) &&
        !/^\/play\/profile\//.test(location.pathname)) {
      api.me().catch(function () { renderChip(); });
    }
  }
  if (/^\/play\//.test(location.pathname)) {
    if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", mountChip);
    else mountChip();
  }

  // A small note when something new unlocks, linking to the profile.
  function announce(items) {
    api.catalog().then(function (cat) {
      var all = cat.avatars.map(function (a) { return { key: "avatar:" + a.id, icon: a.icon, name: a.name }; })
        .concat(cat.badges.map(function (b) { return { key: "badge:" + b.id, icon: b.icon, name: b.name }; }));
      var found = items.map(function (key) { return all.find(function (x) { return x.key === key; }); }).filter(Boolean);
      if (!found.length) return;
      var note = document.createElement("a");
      note.className = "sp-unlock-note";
      note.style.cssText = "position:fixed;left:50%;bottom:18px;transform:translateX(-50%);z-index:60;max-width:calc(100% - 32px);" +
        "padding:10px 16px;border-radius:999px;background:#1f8f77;color:#fff;font-weight:700;text-decoration:none;box-shadow:0 6px 20px rgba(0,0,0,.2);";
      note.href = "/play/profile/";
      note.setAttribute("role", "status");
      note.textContent = "Unlocked: " + found.map(function (x) { return x.icon + " " + x.name; }).join(", ") + " · See your profile";
      document.body.appendChild(note);
      setTimeout(function () { note.remove(); }, 7000);
    }).catch(function () {});
  }

  // ── game pages: report the first start and each win while signed in ──
  if(/^\/play\/(?:profile\/)?$/.test(location.pathname)&&api.signedIn()) import('/play/sync.js').then(x=>x.refresh()).catch(()=>{})
  var path = location.pathname.replace(/index\.html$/, '')
  if (path.startsWith('/play/together/')) path='/play/together/'
  var match = /^\/play\/(?:brain-games\/|labs\/)?([a-z0-9-]+)\/$/.exec(path)
  if (!match || ['football','daily','stats','profile','docs','labs'].includes(match[1])) return
  var game = match[1]
  var special = path.includes('/brain-games/') || game==='together' || game==='last-bastion'
  var onlineTable = game === 'thirteen' && /[?&](room|table)=/.test(location.search)
  var owner=api.session(), active=0, lastInput=null, round=null, current=null
  function activity(){
    var now=performance.now()
    if(lastInput!==null) active+=Math.min(30000,now-lastInput)
    lastInput=document.hidden?null:now
  }
  document.addEventListener('visibilitychange',function(){if(document.hidden)activity()})
  function playInput(e){
    if (document.hidden || e.ctrlKey || e.metaKey || e.altKey || e.key === 'Tab' ||
        e.target.closest?.('a,nav,summary,.site-header,#sp-cloud,dialog,.fc.strip')) return
    activity()
    if(!round && window.crypto?.randomUUID)round=crypto.randomUUID()
  }
  document.addEventListener('pointerdown',playInput,true)
  document.addEventListener('keydown',playInput,true)
  // Keyboard and assistive technology can activate a button without a pointer event.
  document.addEventListener('click',e=>{if(e.detail===0)playInput(e)},true)
  if(game==='lilyhook-bay') api.tripInput=()=>playInput({target:document.body})
  api.begin=function(id){
    if(!round || owner!==api.session() || current===id)return
    if(current) {active=0;activity()}
    current=id
    if(owner)api.report(id,'start')
  }
  function notifyBest(result) {
    if(!result?.records?.length || api.session()!==owner || document.hidden) return
    const {key,old,value}=result.records[0]
    const note=document.createElement('div')
    const label={fastest:' seconds',fewest:' moves',best:' points',wave:' waves'}[key]
    note.setAttribute('role','status')
    note.style.cssText='position:fixed;inset:auto 12px max(1rem,env(safe-area-inset-bottom));margin:auto;max-width:90vw;width:fit-content;pointer-events:none;z-index:2147483647;border-radius:14px;background:#103e49;color:white;padding:10px 16px;font:bold 15px/1.5 system-ui;box-shadow:0 3px 14px #0004'
    note.textContent='★ New personal best · '+old+' → '+value+label+' · '+result.finished+' finished'
    ;(document.querySelector('dialog[open]')||document.body).append(note)
    setTimeout(()=>note.remove(),3600)
  }
  async function deviceFinish(payload){
    const {addFinish}=await import('/play/record-summary.js')
    if(api.session() || localStorage.getItem('sp.device.records.off'))return
    const key='sp.device.record.'+payload.game
    const v=JSON.parse(localStorage.getItem(key)||'null')||{all:{},days:{},ids:[]}
    const result=addFinish(v,payload,Date.now())
    if(result)localStorage.setItem(key,JSON.stringify(v))
    return result
  }
  api.finish=function(fields={},id=game){
    if(!round || onlineTable || api.session()!==owner || (current && current!==id))return
    activity()
    const payload={...fields,action:'careerFinish',game:id,round,seconds:Math.floor(active/1000)}
    active=0;lastInput=null;round=null;current=null
    return (owner ? api.arcade(payload) : deviceFinish(payload)).then(result=>{
      notifyBest(result)
      return result
    }).catch(()=>{})
  }
  // Multi-game shells provide their own game id and check player eligibility.
  if(special || !owner)return
  var started = false;
  function onInput(event) {
    if (started || onlineTable || owner!==api.session() || event.target.closest?.(".fc.strip,dialog,nav")) return;
    var target = event.target;
    if (event.type === "keydown") {
      if (event.ctrlKey || event.metaKey || event.altKey || event.key === "Tab") return;
      if (target && target.closest && target.closest("input, textarea, select, summary, a, nav, .site-header")) return;
    } else if (!target || !target.closest || !target.closest(".game-stage, .game-shell, #game, .game-wrap, main") || target.closest("a,nav,summary,select,.game-favourite,#sp-cloud,dialog")) {
      return;
    }
    started = true;
    api.report(game, "start");
  }
  document.addEventListener("pointerdown", onInput, true);
  document.addEventListener("keydown", onInput, true);

  window.SnackPack = window.SnackPack || {};
  var wonAt = 0;
  function wrapCelebrate() {
    var previous = window.SnackPack.celebrate;
    if (previous && previous.__spAccount) return;
    var wrapped = function (opts) {
      var now = Date.now();
      if (!onlineTable && owner===api.session() && now - wonAt > 5000) { wonAt = now; api.report(game, "win"); }
      if (previous) return previous.apply(this, arguments);
    };
    wrapped.__spAccount = true;
    window.SnackPack.celebrate = wrapped;
  }
  wrapCelebrate();
  // Games that define celebrate after this file loads replace the wrapper; wrap again.
  window.addEventListener("load", wrapCelebrate);
})();
