/* Nepsis v191 whole-site: distinct Blender scene per function + quiet pixels.
   Menu/logo/navigation unchanged. Scene sits after each page head (after the
   timer stages on Practice, function first). scene-popup.svg ships for the
   book pop-up (#403) so it joins on rebase without a new asset. */
(function () {
  "use strict";
  var SCENES = {
    "practice.html": ["practice", "Χρονόμετρο συγκέντρωσης", "Focus timer"],
    "exams.html": ["exams", "Βιβλία και πλάνο εξετάσεων", "Books and exam plan"],
    "library.html": ["library", "Ράφι βιβλίων της βιβλιοθήκης", "Library bookshelf"],
    "break.html": ["break", "Ήσυχη παύση με φλιτζάνι και φυτό", "Quiet break with cup and plant"],
    "my-nepsis.html": ["ego", "Τετράδιο και μονοπάτι προόδου", "Notebook and progress path"],
    "more.html": ["more", "Τέσσερις αψίδες, όλες οι λειτουργίες", "Four arches, every feature"],
    "premium.html": ["premium", "Μικρό βιβλίο και Nepsis+ κόμπος", "Small book and Nepsis+ knot"],
    "community.html": ["community", "Στρογγυλό τραπέζι κοινότητας", "Community round table"],
    "how.html": ["how", "Τρία βήματα: κινητό κάτω, timer, παύση", "Three steps: phone down, timer, break"],
    "faq.html": ["faq", "Ερωτήσεις και απαντήσεις", "Questions and answers"]
  };
  var COLORS = ["#FBBA72", "#CA5310", "#BB4D00", "#FFE8CF"];
  function addPixels(host) {
    if (!host || host.querySelector(".ws-pixels")) return;
    var layer = document.createElement("span");
    layer.className = "ws-pixels";
    layer.setAttribute("aria-hidden", "true");
    var count = window.innerWidth <= 760 ? 8 : 12;
    for (var i = 0; i < count; i++) {
      var p = document.createElement("span");
      p.className = "ws-pixel";
      p.style.left = (4 + (i * 37) % 92) + "%";
      p.style.top = (6 + (i * 53) % 84) + "%";
      p.style.background = COLORS[i % COLORS.length];
      p.style.animationDelay = (i * 45) + "ms";
      layer.appendChild(p);
    }
    host.appendChild(layer);
  }
  function lang() {
    return (document.documentElement.lang || "el").indexOf("en") === 0 ? "en" : "el";
  }
  function init() {
    var page = location.pathname.split("/").filter(Boolean).pop() || "index.html";
    if (page === "index.html" || page === "") {
      addPixels(document.querySelector(".wh-hero"));
      return;
    }
    var inTips = location.pathname.indexOf("/tips/") >= 0;
    var scene = inTips && page === "index.html"
      ? ["article", "Ανοιχτό βιβλίο άρθρων", "Open article book"]
      : SCENES[page];
    if (!scene) return;
    var prefix = inTips ? "../" : "";
    var fig = document.createElement("figure");
    fig.className = "ws-scene";
    fig.setAttribute("data-scene", scene[0]);
    var img = document.createElement("img");
    img.src = prefix + "assets/blender/scene-" + scene[0] + ".svg";
    img.width = 900; img.height = 648;
    img.loading = "lazy"; img.decoding = "async"; img.fetchPriority = "low";
    img.alt = lang() === "en" ? scene[2] : scene[1];
    img.setAttribute("data-alt-el", scene[1]);
    img.setAttribute("data-alt-en", scene[2]);
    fig.appendChild(img);
    function findAnchor() {
      return page === "practice.html"
        ? document.querySelector("#stages")
        : page === "break.html"
          ? document.querySelector(".break-hero")
          : document.querySelector(".wp-head, .page-heading");
    }
    var anchor = findAnchor();
    if (!anchor) return;
    anchor.classList.add("ws-host");
    anchor.appendChild(fig);
    addPixels(fig);
    /* Islands hydration can wipe appended nodes; re-attach quietly. */
    var tries = 0;
    var timer = setInterval(function () {
      tries++;
      if (!fig.isConnected) {
        var fresh = findAnchor();
        if (fresh) { fresh.classList.add("ws-host"); fresh.appendChild(fig); }
      }
      if (tries >= 8) clearInterval(timer);
    }, 500);
  }
  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", init);
  } else { init(); }
})();
