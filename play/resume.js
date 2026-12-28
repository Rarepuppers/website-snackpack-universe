(function () {
  "use strict";

  var DEFAULT_TTL = 7 * 24 * 60 * 60 * 1000;

  function isFresh(value, ttl) {
    return value && Number.isFinite(value.updatedAt) && Date.now() - value.updatedAt <= ttl;
  }

  function latest(game, accepts) {
    var store = window.SnackPackStore;
    if (!store) return null;
    var prefix = store.key(game, "save") + "_";
    var newest = null;
    try {
      for (var i = 0; i < localStorage.length; i++) {
        var key = localStorage.key(i);
        if (!key || !key.startsWith(prefix)) continue;
        var entry = store.getJSON(key, null);
        if (!isFresh(entry, DEFAULT_TTL) || typeof entry.variant !== "string" ||
            !("payload" in entry) || key !== store.key(game, "save", entry.variant)) continue;
        if (accepts && !accepts(entry)) continue;
        if (!newest || entry.updatedAt > newest.updatedAt) newest = entry;
      }
    } catch (error) {}
    return newest;
  }

  function attach(options) {
    if (!window.SnackPackStore || !options || !options.game) return null;

    var timer = null;
    var prompt = null;
    var pendingChoice = false;
    var destroyed = false;
    var currentVariant = variant();
    // Keep an older FreeCell tab from replacing a later move or reviving a
    // cleared deal on pagehide. Other games keep their existing save policy.
    var observed = new Map();
    function remember(key) {
      if (options.protectNewerSave) observed.set(key, window.SnackPackStore.get(key));
    }
    // A save can be created and cleared again while this tab is idle.
    var changedElsewhere = {};
    function onStorage(event) {
      if (observed.has(event.key) && event.newValue !== observed.get(event.key)) {
        observed.set(event.key, changedElsewhere);
      }
    }
    if (options.protectNewerSave) window.addEventListener("storage", onStorage);
    function stale(key) {
      return options.protectNewerSave && observed.has(key) &&
        window.SnackPackStore.get(key) !== observed.get(key);
    }
    remember(storageKey(currentVariant));

    function variant() {
      try { return String(options.variant ? options.variant() : "default"); }
      catch (error) { return "default"; }
    }

    function storageKey(forVariant) {
      return window.SnackPackStore.key(options.game, "save", forVariant || variant());
    }

    function validEnvelope(value, expectedVariant) {
      if (!value || typeof value !== "object") return false;
      if (value.schemaVersion !== (options.schemaVersion || 1)) return false;
      if (value.gameVersion !== (options.gameVersion || 1)) return false;
      if (String(value.variant) !== String(expectedVariant)) return false;
      if (!isFresh(value, options.ttl || DEFAULT_TTL)) return false;
      if (!("payload" in value)) return false;
      if (options.validate) {
        try { return options.validate(value.payload) === true; }
        catch (error) { return false; }
      }
      return true;
    }

    function read(forVariant) {
      var key = storageKey(forVariant);
      var value = window.SnackPackStore.getJSON(key, null);
      if (!validEnvelope(value, forVariant)) {
        if (value != null) window.SnackPackStore.remove(key);
        return null;
      }
      return value;
    }

    function isActive() {
      try { return options.isActive ? options.isActive() === true : true; }
      catch (error) { return false; }
    }

    function saveNow() {
      if (destroyed || pendingChoice || !isActive()) return false;
      var payload;
      try { payload = options.serialize(); }
      catch (error) { return false; }
      if (payload == null) return false;
      currentVariant = variant();
      var key = storageKey(currentVariant);
      if (stale(key)) {
        announce("Another tab changed this deal. Saving paused here. Reload to see the latest game.");
        return false;
      }
      var written = window.SnackPackStore.setJSON(key, {
        schemaVersion: options.schemaVersion || 1,
        gameVersion: options.gameVersion || 1,
        variant: currentVariant,
        updatedAt: Date.now(),
        payload: payload,
      });
      if (written) remember(key);
      return written;
    }

    function changed() {
      if (destroyed || pendingChoice) return;
      window.clearTimeout(timer);
      timer = window.setTimeout(saveNow, options.debounce == null ? 400 : options.debounce);
    }

    function clear(forVariant) {
      window.clearTimeout(timer);
      var targetVariant = forVariant || variant();
      if (targetVariant === currentVariant && pendingChoice) removePrompt();
      var key = storageKey(targetVariant);
      if (stale(key)) {
        announce("Another tab changed this deal. Saving paused here. Reload to see the latest game.");
        return false;
      }
      var removed = window.SnackPackStore.remove(key);
      if (removed) remember(key);
      return removed;
    }

    function removePrompt() {
      pendingChoice = false;
      if (prompt && prompt.parentNode) prompt.parentNode.removeChild(prompt);
      prompt = null;
    }

    function announce(message) {
      var target = document.querySelector(".game-status");
      if (target) target.textContent = message;
    }

    function offerResume() {
      currentVariant = variant();
      var saved = read(currentVariant);
      remember(storageKey(currentVariant));
      if (!saved) return;
      pendingChoice = true;
      prompt = document.createElement("section");
      prompt.className = "sp-resume";
      prompt.setAttribute("aria-label", "Saved game available");
      prompt.innerHTML =
        '<div><strong>Pick up where you left off?</strong>' +
        '<span>Your saved game is kept on this device.</span></div>' +
        '<div class="sp-resume-actions">' +
        '<button class="btn-game btn-game--primary" type="button" data-resume>Resume game</button>' +
        '<button class="btn-game" type="button" data-discard>Start fresh</button>' +
        '</div>';

      var toolbar = document.querySelector(".game-toolbar");
      var stage = document.querySelector(".game-stage");
      if (toolbar && toolbar.parentNode) toolbar.parentNode.insertBefore(prompt, toolbar.nextSibling);
      else if (stage) stage.insertBefore(prompt, stage.firstChild);
      else document.body.insertBefore(prompt, document.body.firstChild);

      prompt.querySelector("[data-resume]").addEventListener("click", function () {
        try {
          if (stale(storageKey(currentVariant))) {
            removePrompt();
            offerResume();
            announce("This save changed in another tab. Check the latest deal before resuming.");
            return;
          }
          if (options.restore(saved.payload) === false) throw new Error("Invalid saved game");
          removePrompt();
          announce("Saved game restored.");
          if (options.onRestore) options.onRestore(saved.payload);
        } catch (error) {
          clear(currentVariant);
          removePrompt();
          announce("That saved game could not be restored. A fresh game is ready.");
        }
      });

      prompt.querySelector("[data-discard]").addEventListener("click", function () {
        if (stale(storageKey(currentVariant))) {
          removePrompt();
          offerResume();
          announce("The save changed in another tab. Your newer progress is safe.");
          return;
        }
        clear(currentVariant);
        removePrompt();
        announce("Saved game discarded. A fresh game is ready.");
        if (options.onDiscard) options.onDiscard();
      });
    }

    function variantChanged() {
      var next = variant();
      if (next === currentVariant) return;
      removePrompt();
      currentVariant = next;
      offerResume();
    }

    function flushOnHide() {
      if (document.visibilityState === "hidden") saveNow();
    }

    document.addEventListener("visibilitychange", flushOnHide);
    window.addEventListener("pagehide", saveNow);
    window.setTimeout(offerResume, 0);
    if(['minesweeper','sudoku','killer-sudoku','solitaire','freecell'].includes(options.game)){
      function setupCloud(){
        if(!window.SPAccount?.signedIn()||destroyed)return
        import('/play/cloud-slot.js').then(m=>m.install({
          game:options.game,variant,read,save:saveNow,valid:validEnvelope,
          apply:function(entry,v,local){
            if(destroyed||variant()!==v||!validEnvelope(entry,v)||stale(storageKey(v))||JSON.stringify(read(v))!==JSON.stringify(local))throw Error('Local progress changed.')
            window.clearTimeout(timer)
            if(!window.SnackPackStore.setJSON(storageKey(v),entry))throw Error('Device storage is full.')
            remember(storageKey(v)); removePrompt(); offerResume()
          }
        })).catch(()=>{})
      }
      if(document.readyState==='complete')setupCloud()
      else window.addEventListener('load',setupCloud,{once:true})
    }

    return {
      changed: changed,
      save: saveNow,
      clear: clear,
      variantChanged: variantChanged,
      hasSave: function (forVariant) { return !!read(forVariant || variant()); },
      discard: clear,
      destroy: function () {
        destroyed = true;
        window.removeEventListener("storage", onStorage);
        window.clearTimeout(timer);
        removePrompt();
        document.removeEventListener("visibilitychange", flushOnHide);
        window.removeEventListener("pagehide", saveNow);
      },
    };
  }

  window.SnackPackResume = { attach: attach, latest: latest };
})();
