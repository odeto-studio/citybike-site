// Island: How-To video library (/how-to). Root [data-dcb-howto]; cards are the "How-To Videos" CMS list (.lib_item), each
// carrying its hidden fields in .lib_data (slug, topic, mux, len, steps, note). The island groups cards by Topic in CMS sort
// order, builds search + topic chips into [data-dcb-howto-tools], and plays every video in one pop-up player.
// #<slug> opens that video (FAQ answers link to /how-to#end etc.). Mux: Safari plays HLS natively; other browsers, and any
// HLS error, get the static MP4 (480p on phones, 720p above). JS off: the cards stay as one flat list with the steps in the HTML.
(function () {
  var root = document.querySelector("[data-dcb-howto]");
  if (!root) return;
  var cards = [].slice.call(root.querySelectorAll(".lib_item"));
  if (!cards.length) return;
  var PLAY = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M8 5.2v13.6L19 12z" fill="currentColor"/></svg>';
  var CLOSE = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"/></svg>';

  function el(tag, cls, text) { var n = document.createElement(tag); if (cls) n.className = cls; if (text) n.textContent = text; return n; }
  function field(card, k) { var n = card.querySelector(".lib_" + k); return n ? n.textContent.trim() : ""; }
  function lines(card) { // multi-line plain text: Webflow renders the line breaks as <br>
    var n = card.querySelector(".lib_steps"); if (!n) return [];
    n = n.cloneNode(true);
    [].forEach.call(n.querySelectorAll("br"), function (b) { b.replaceWith("\n"); });
    return n.textContent.split("\n").map(function (s) { return s.trim(); }).filter(Boolean);
  }

  var videos = {}, order = [], groups = {};
  cards.forEach(function (card) {
    var slug = field(card, "slug"); if (!slug) return;
    var img = card.querySelector(".howto_thumb img");
    var mux = field(card, "mux");
    var poster = img && img.getAttribute("src") && !img.classList.contains("w-dyn-bind-empty") ? img.currentSrc || img.src : "";
    if (!poster && mux) { poster = "https://image.mux.com/" + mux + "/thumbnail.jpg?time=1&width=720"; if (img) { img.src = poster; img.classList.remove("w-dyn-bind-empty"); } }
    var v = videos[slug] = {
      slug: slug, mux: mux, poster: poster, len: field(card, "len"), note: field(card, "note"), steps: lines(card),
      title: (card.querySelector(".howto_pick-title") || {}).textContent || "", desc: (card.querySelector(".howto_pick-sub") || {}).textContent || ""
    };
    var topic = field(card, "topic") || "More videos";
    if (!groups[topic]) { groups[topic] = []; order.push(topic); }
    groups[topic].push(card);
    card.dataset.find = (v.title + " " + v.desc + " " + field(card, "short") + " " + v.steps.join(" ")).toLowerCase();
    var pick = card.querySelector(".howto_pick");
    pick.setAttribute("role", "button");
    pick.tabIndex = 0;
    pick.setAttribute("aria-label", "Watch: " + v.title.trim());
    pick.addEventListener("click", function () { open(slug); });
    pick.addEventListener("keydown", function (e) { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); open(slug); } });
  });

  // Group the flat CMS list by topic, in the order the topics first appear (CMS sort order).
  var cms = root.querySelector(".lib_cms"), host = cms ? cms.parentNode : root;
  order.forEach(function (t) {
    var sec = el("section", "lib_group"), grid = el("div", "lib_grid");
    sec.dataset.group = t;
    sec.appendChild(el("h2", "faq-group_title", t));
    groups[t].forEach(function (c) { grid.appendChild(c); });
    sec.appendChild(grid);
    host.insertBefore(sec, cms || null);
  });
  if (cms) cms.hidden = true;
  var empty = el("p", "lib_empty");
  empty.append("Nothing matches that. Try another word, or email ");
  var mail = el("a", "", "hello@drifterscitybike.com"); mail.href = "mailto:hello@drifterscitybike.com";
  empty.append(mail, ".");
  empty.hidden = true;
  host.insertBefore(empty, cms || null);

  // Search + topic chips.
  var tools = document.querySelector("[data-dcb-howto-tools]"), q, cat = "";
  function filter() {
    var s = q.value.trim().toLowerCase(), any = false;
    [].forEach.call(host.querySelectorAll(".lib_group"), function (g) {
      var on = false, inCat = !cat || g.dataset.group === cat;
      [].forEach.call(g.querySelectorAll(".lib_item"), function (c) { var ok = inCat && c.dataset.find.indexOf(s) > -1; c.hidden = !ok; on = on || ok; });
      g.hidden = !on; any = any || on;
    });
    empty.hidden = any;
  }
  if (tools) {
    q = el("input", "lib_search");
    q.type = "search"; q.placeholder = "Search videos"; q.setAttribute("aria-label", "Search videos");
    q.addEventListener("input", filter);
    tools.appendChild(q);
    if (order.length > 1) {
      var chips = el("div", "lib_chips"), all = [""].concat(order);
      all.forEach(function (t) {
        var b = el("button", "chip" + (t ? "" : " is-active"), t || "All");
        b.type = "button";
        b.addEventListener("click", function () { cat = t; [].forEach.call(chips.children, function (x) { x.classList.toggle("is-active", x === b); }); filter(); });
        chips.appendChild(b);
      });
      tools.appendChild(chips);
    }
  }

  // One player sheet for every video.
  var sheet = el("dialog", "lib_sheet"), inner = el("div", "lib_in"), media = el("div", "lib_media"), copy = el("div", "lib_copy");
  var close = el("button", "lib_close"); close.type = "button"; close.setAttribute("aria-label", "Close"); close.innerHTML = CLOSE;
  sheet.setAttribute("aria-label", "Video");
  inner.append(media, copy); sheet.append(close, inner);
  document.body.appendChild(sheet);
  close.addEventListener("click", function () { sheet.close(); });
  sheet.addEventListener("click", function (e) { if (e.target === sheet) sheet.close(); }); // backdrop
  sheet.addEventListener("close", function () {
    var vid = media.querySelector("video"); if (vid) { vid.pause(); vid.removeAttribute("src"); vid.load(); }
    media.textContent = "";
    if (location.hash) history.replaceState(null, "", location.pathname + location.search);
  });

  function play(vid, id) {
    var mp4 = "https://stream.mux.com/" + id + "/" + (window.innerWidth < 768 ? "480p" : "720p") + ".mp4";
    vid.addEventListener("error", function () { if (vid.getAttribute("src") && vid.src !== mp4) { vid.src = mp4; go(); } }); // Chrome says "maybe" to HLS, then fails it
    vid.src = vid.canPlayType("application/vnd.apple.mpegurl") ? "https://stream.mux.com/" + id + ".m3u8" : mp4;
    function go() { var p = vid.play(); if (p && p.catch) p.catch(function () {}); }
    go();
  }

  function open(slug) {
    var v = videos[slug]; if (!v) return;
    media.textContent = ""; copy.textContent = "";
    if (v.mux) {
      var vid = el("video"); vid.playsInline = true; vid.setAttribute("playsinline", ""); vid.preload = "none"; vid.poster = v.poster;
      vid.setAttribute("aria-label", v.title);
      var btn = el("button", "howto_play"); btn.type = "button"; btn.setAttribute("aria-label", "Play: " + v.title); btn.innerHTML = PLAY;
      if (v.len) btn.appendChild(el("span", "", v.len));
      btn.addEventListener("click", function () {
        btn.remove(); vid.controls = true; play(vid, v.mux);
        if (window.gtag) window.gtag("event", "howto_play", { video: slug });
      });
      media.append(vid, btn);
    } else if (v.poster) {
      var img = el("img"); img.src = v.poster; img.alt = ""; media.appendChild(img);
    }
    copy.appendChild(el("h2", "heading-title", v.title));
    if (v.desc) copy.appendChild(el("p", "howto_desc", v.desc));
    if (v.steps.length) { var ol = el("ol", "howto_steps"); v.steps.forEach(function (s) { ol.appendChild(el("li", "", s)); }); copy.appendChild(ol); }
    if (v.note) copy.appendChild(el("p", "howto_note", v.note));
    if (location.hash !== "#" + slug) history.replaceState(null, "", "#" + slug);
    if (!sheet.open) sheet.showModal();
    inner.scrollTop = 0; copy.scrollTop = 0;
  }

  function fromHash() { var k = decodeURIComponent(location.hash.slice(1)); if (videos[k]) open(k); }
  window.addEventListener("hashchange", fromHash);
  fromHash();
})();
