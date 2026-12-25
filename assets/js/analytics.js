(() => {
  const SITE_ROOT = new URL("../../", (document.currentScript && document.currentScript.src) || location.href);
  const EVENTS = new Set(["page_view","stage_selected","timer_started","timer_paused","timer_resumed","session_completed","quiz_started","quiz_completed","calendar_opened","login_started","library_searched","library_saved","whop_upsell_clicked","newsletter_signup_submitted","article_cta_clicked","completion_return_optin","return_start","hero_cta_clicked","duration_chosen","chooser_closed","book_popup_viewed","book_popup_clicked","book_popup_dismissed"]);
  const ALLOWED_PROPERTIES = new Set(["stage","duration","result","section","item_id","utm_source","utm_medium","utm_campaign"]);
  const CONSENT_KEY = "nepsis-analytics-consent-v1";
  const POSTHOG_PROJECT_TOKEN = "phc_wSd6sLNCj3UjGVo82Ti8rWCdt4CS7T755jm3TKus7VKt"; // Add the public phc_ project token for the staging project. Never use a personal API key.
  const POSTHOG_API_HOST = "https://eu.i.posthog.com";
  const host = window.location.hostname.toLowerCase();
  // Primary = github.io; Cloudflare Workers is a live mirror of the same site.
  const isProductionHost = (window.NepsisSite && typeof window.NepsisSite.isProductionHost === "function")
    ? window.NepsisSite.isProductionHost(host)
    : (host === "nepsis.dev" || host === "www.nepsis.dev" || host === "nepsis-site.pages.dev" || host === "nepsis-focus.github.io" || host === "nepsis-site.nepsis-corp.workers.dev");
  let posthogStarted = false;
  // Sentry DSN is a public client identifier (not a secret); events are sent
  // only after the same consent as analytics, scrubbed, with no user identification.
  const SENTRY_DSN = "https://60222116c5837e227d0c5979c5599f27@o4512596687978496.ingest.de.sentry.io/4512596830191696";
  let sentryStarted = false;
  let sentrySent = 0;
  const sentrySeen = new Set();

  function readConsent() {
    try { const value=localStorage.getItem(CONSENT_KEY); return value==="granted"||value==="denied"?value:null; }
    catch (_) { return null; }
  }
  function saveConsent(value) {
    try { localStorage.setItem(CONSENT_KEY,value); return true; }
    catch (_) { return false; }
  }
  function pageSection() {
    const last=window.location.pathname.split("/").filter(Boolean).pop()||"index";
    return last.replace(/\.html?$/i,"").replace(/[^a-z0-9_-]/gi,"").toLowerCase()||"index";
  }
  function safeProperties(properties) {
    const safe={};
    if(!properties||typeof properties!=="object"||Array.isArray(properties)) return safe;
    for(const [key,value] of Object.entries(properties)) {
      if(!ALLOWED_PROPERTIES.has(key)) continue;
      if(typeof value==="number"&&Number.isFinite(value)&&value>=0&&value<=3600) safe[key]=value;
      else if(typeof value==="boolean") safe[key]=value;
      else if(typeof value==="string"&&value.length<=80&&/^[a-zA-Z0-9_.-]+$/.test(value)) safe[key]=value;
    }
    return safe;
  }
  const UTM_KEYS = ["utm_source","utm_medium","utm_campaign"];
  const UTM_STORAGE_KEY = "nepsis-utm-v1";
  const ARTICLE_SOURCE_KEY = "nepsis-article-source-v1";
  function currentUtm() {
    const params = new URLSearchParams(window.location.search);
    const raw = {};
    for (const key of UTM_KEYS) { const v = params.get(key); if (v) raw[key] = v; }
    return safeProperties(raw);
  }
  function storedUtm() {
    try { return safeProperties(JSON.parse(sessionStorage.getItem(UTM_STORAGE_KEY) || "{}")); }
    catch (_) { return {}; }
  }
  function utmProperties() { return { ...storedUtm(), ...currentUtm() }; }
  function rememberUtm() {
    const utm = currentUtm();
    if (!Object.keys(utm).length) return;
    try { sessionStorage.setItem(UTM_STORAGE_KEY, JSON.stringify(utm)); } catch (_) {}
  }
  function articleSource() {
    try {
      const data = JSON.parse(sessionStorage.getItem(ARTICLE_SOURCE_KEY) || "null");
      if (data && typeof data.slug === "string" && /^[a-z0-9-]{1,80}$/.test(data.slug)) return data;
    } catch (_) {}
    return null;
  }
  function flushArticleCta() {
    const source = articleSource();
    if (!source || source.ctaFired || readConsent() !== "granted") return;
    source.ctaFired = true;
    try { sessionStorage.setItem(ARTICLE_SOURCE_KEY, JSON.stringify(source)); } catch (_) {}
    window.nepsisAnalytics.track("article_cta_clicked", { section: source.slug, item_id: "timer" });
  }
  function installPostHogStub() {
    if(window.posthog&&window.posthog.__SV) return;
    !function(t,e){var o,n,p,r;e.__SV||(window.posthog=e,e._i=[],e.init=function(i,s,a){function g(t,e){var o=e.split(".");2==o.length&&(t=t[o[0]],e=o[1]),t[e]=function(){t.push([e].concat(Array.prototype.slice.call(arguments,0)))}}(p=t.createElement("script")).type="text/javascript",p.crossOrigin="anonymous",p.async=!0,p.src=s.api_host.replace(".i.posthog.com","-assets.i.posthog.com")+"/static/array.js",(r=t.getElementsByTagName("script")[0]).parentNode.insertBefore(p,r);var u=e;for(void 0!==a?u=e[a]=[]:a="posthog",u.people=u.people||[],Object.defineProperty(u,"toString",{configurable:!0,enumerable:!0,writable:!0,value:function(t){var e="posthog";return"posthog"!==a&&(e+="."+a),t||(e+=" (stub)"),e}}),Object.defineProperty(u.people,"toString",{configurable:!0,enumerable:!0,writable:!0,value:function(){return u.toString(1)+".people (stub)"}}),o="capture opt_in_capturing opt_out_capturing has_opted_in_capturing has_opted_out_capturing clear_opt_in_out_capturing identify reset register register_once unregister get_distinct_id get_session_id get_session_replay_url startSessionRecording stopSessionRecording sessionRecordingStarted on setPersonProperties setPersonPropertiesForFlags resetPersonPropertiesForFlags group resetGroups getGroups debug".split(" "),n=0;n<o.length;n++)g(u,o[n]);e._i.push([i,s,a])},e.__SV=1)}(document,window.posthog||[]);
  }
  function loadPostHog() {
    if(posthogStarted) return true;
    if(!POSTHOG_PROJECT_TOKEN||!POSTHOG_PROJECT_TOKEN.startsWith("phc_")) return false;
    posthogStarted=true;
    installPostHogStub();
    window.posthog.init(POSTHOG_PROJECT_TOKEN,{
      api_host:POSTHOG_API_HOST,defaults:"2026-08-30",capture_pageview:false,autocapture:false,
      disable_session_recording:true,opt_out_capturing_by_default:true,person_profiles:"never"
    });
    window.posthog.opt_in_capturing({captureEventName:false});
    return true;
  }
  // Production PostHog loads only after analytics consent (see privacy.html#analytics-consent).
  const POSTHOG_PRODUCTION_ENABLED = true;
  function canLoadPostHog() {
    return isProductionHost && POSTHOG_PRODUCTION_ENABLED;
  }

  function scrubText(value) {
    return String(value == null ? "" : value)
      .replace(/[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}/gi, "[email]")
      .replace(/https?:\/\/[^\s"')]+/gi, (url) => { try { const u = new URL(url); return u.origin + u.pathname; } catch (_) { return "[url]"; } })
      .replace(/\b[A-Za-z0-9_-]{32,}\b/g, "[token]")
      .slice(0, 300);
  }
  function sentryFrames(stack) {
    const frames = [];
    for (const line of String(stack || "").split("\n").slice(0, 20)) {
      const match = line.match(/(https?:\/\/[^\s)]+):(\d+):(\d+)/);
      if (!match) continue;
      let filename = match[1];
      try { const u = new URL(filename); filename = u.origin + u.pathname; } catch (_) { continue; }
      const fn = line.replace(/^\s*at\s+/, "").split(" (")[0].slice(0, 80);
      frames.push({ filename, function: scrubText(fn) || "?", lineno: Number(match[2]), colno: Number(match[3]), in_app: filename.includes(location.hostname) });
    }
    return frames.reverse();
  }
  function reportSentryError(error, type) {
    if (!sentryStarted || readConsent() !== "granted" || sentrySent >= 5) return;
    const message = scrubText(error && error.message ? error.message : error) || "Unknown error";
    const key = type + ":" + message;
    if (sentrySeen.has(key)) return;
    sentrySeen.add(key); sentrySent += 1;
    let dsn;
    try { dsn = new URL(SENTRY_DSN); } catch (_) { return; }
    const eventId = (crypto.randomUUID ? crypto.randomUUID() : Date.now().toString(16) + Math.random().toString(16).slice(2)).replace(/-/g, "");
    const payload = {
      event_id: eventId,
      timestamp: new Date().toISOString(),
      platform: "javascript",
      level: "error",
      logger: "nepsis",
      environment: "production",
      release: "nepsis-v88",
      tags: { section: pageSection() },
      request: { url: location.origin + location.pathname },
      exception: { values: [{ type: scrubText(type) || "Error", value: message, stacktrace: { frames: sentryFrames(error && error.stack) } }] }
    };
    const envelope = [
      JSON.stringify({ event_id: eventId, sent_at: new Date().toISOString(), dsn: SENTRY_DSN }),
      JSON.stringify({ type: "event" }),
      JSON.stringify(payload)
    ].join("\n");
    const endpoint = dsn.origin + "/api" + dsn.pathname + "/envelope/?sentry_key=" + encodeURIComponent(dsn.username) + "&sentry_version=7&sentry_client=nepsis/1.0";
    try {
      fetch(endpoint, { method: "POST", body: envelope, keepalive: true, credentials: "omit", referrerPolicy: "no-referrer" }).catch(() => {});
    } catch (_) {}
  }
  function startSentry() {
    if (sentryStarted || readConsent() !== "granted" || !isProductionHost) return;
    sentryStarted = true;
    window.addEventListener("error", (event) => reportSentryError(event.error || event.message, "Error"));
    window.addEventListener("unhandledrejection", (event) => reportSentryError(event.reason, "UnhandledRejection"));
  }
  function startAnalytics() {
    startSentry();
    if(readConsent()!=="granted") return;
    rememberUtm();
    if(!posthogStarted&&canLoadPostHog()&&loadPostHog()) {
      // Use PostHog's reserved pageview event for Web Analytics, with a sanitized URL.
      // Query strings and fragments are excluded so user-entered task text cannot leak.
      // Only the three whitelisted UTM props ride along, never the raw query string.
      window.posthog.capture("$pageview", {
        "$current_url": location.origin + location.pathname,
        "$pathname": location.pathname,
        ...utmProperties()
      });
      window.nepsisAnalytics.track("page_view",{section:pageSection()});
    }
    flushArticleCta();
  }

  window.nepsisAnalytics=Object.freeze({
    events:Object.freeze([...EVENTS]),
    // Account identity is intentionally not sent to analytics. Kept as no-ops so existing callers keep working.
    setIdentity() { return true; },
    clearIdentity() { return true; },
    track(name,properties={}) {
      if(!EVENTS.has(name)) return false;
      if(name==="session_completed") {
        try { localStorage.setItem("nepsis-first-session-done","1"); } catch (_) {}
        window.dispatchEvent(new CustomEvent("nepsis:first-session-completed"));
      }
      // Consent gate: denied/undecided means no event at all, not even local.
      if(readConsent()!=="granted") return false;
      const safe={...utmProperties(),...safeProperties(properties)};
      if(name==="timer_started"&&!safe.item_id) {
        const source=articleSource();
        if(source) {
          safe.item_id=source.slug;
          try { sessionStorage.removeItem(ARTICLE_SOURCE_KEY); } catch (_) {}
        }
      }
      window.dispatchEvent(new CustomEvent("nepsis:analytics",{detail:{name,properties:safe}}));
      if(readConsent()==="granted"&&posthogStarted&&window.posthog&&typeof window.posthog.capture==="function") window.posthog.capture(name,safe);
      return true;
    }
  });

  const copy={
    el:{title:"Προαιρετικά στατιστικά",body:"Η «Αποδοχή» στέλνει συμβάντα χρήσης στο PostHog και καθαρισμένες αναφορές σφαλμάτων στο Sentry. Όχι email, ημερολόγιο ή αναζήτηση, και χωρίς σύνδεση με τον λογαριασμό σου. Μπορείς να το αλλάξεις όποτε θέλεις.",accept:"Αποδοχή",reject:"Απόρριψη",manage:"Ρυθμίσεις στατιστικών",privacy:"Απόρρητο",close:"Κλείσιμο χωρίς επιλογή"},
    en:{title:"Optional analytics",body:"Allow sends usage events to PostHog and scrubbed error reports to Sentry. No email, diary or search text, and nothing is linked to your account. You can change this anytime.",accept:"Allow analytics",reject:"Reject",manage:"Analytics settings",privacy:"Privacy",close:"Close without choosing"}
  };
  function language() {
    try { if(localStorage.getItem("nepsis-lang")==="en") return "en"; } catch (_) {}
    return document.documentElement.lang==="el"?"el":"en";
  }

  const style=document.createElement("style");
  style.textContent=`
    .nepsis-consent-panel{position:fixed;z-index:30;pointer-events:none;left:50%;bottom:calc(var(--wc-dock-clearance, 84px) + 8px);transform:translateX(-50%);width:min(560px,calc(100vw - 24px));max-height:min(42vh,280px);overflow:auto;padding:14px 16px;background:var(--card,#fffaf3);color:var(--fg,#3a2418);border:1px solid var(--border,#eadccb);border-radius:16px;box-shadow:0 12px 36px rgba(40,28,20,.16);font:inherit}
    .nepsis-consent-panel[hidden],.nepsis-consent-settings[hidden]{display:none}
    .nepsis-consent-close{pointer-events:auto;position:absolute;top:6px;right:6px;width:44px;height:44px;display:grid;place-items:center;border:1px solid var(--border,#eadccb);border-radius:999px;background:transparent;color:inherit;font:inherit;font-size:1rem;font-weight:800;cursor:pointer}.nepsis-consent-close:focus-visible{outline:3px solid #9A3F14;outline-offset:3px}.nepsis-consent-panel h2{margin:0 44px 4px 0;font-size:.95rem;line-height:1.3}
    .nepsis-consent-panel p{margin:0;font-size:.82rem;line-height:1.4}
    .nepsis-consent-actions{display:flex;flex-wrap:wrap;gap:8px;align-items:center;margin-top:10px}
    .nepsis-consent-actions button,.nepsis-consent-actions a,.nepsis-consent-settings{pointer-events:auto;min-height:40px;padding:8px 14px;border:1px solid var(--border,#eadccb);border-radius:999px;background:transparent;color:inherit;font:inherit;font-size:.84rem;font-weight:700;cursor:pointer}
    .nepsis-consent-actions .primary{background:var(--np-accent,#F0702A);border-color:var(--np-accent,#F0702A);color:var(--np-on-accent,#2A1408)}
    .nepsis-consent-actions a{margin-left:auto;color:#B8501A;font-size:.82rem;text-underline-offset:3px}
    .nepsis-consent-actions button:focus-visible,.nepsis-consent-settings:focus-visible,.nepsis-consent-actions a:focus-visible,.nepsis-analytics-link:focus-visible{outline:3px solid #9A3F14;outline-offset:3px}
    .nepsis-consent-settings{display:none!important}
    html:has(dialog[open]) .nepsis-consent-panel,
    html:has(.modal.open) .nepsis-consent-panel,
    html:has(.modal:not([hidden]):not([aria-hidden="true"])) .nepsis-consent-panel,
    html:has(.acc-modal.open) .nepsis-consent-panel,
    html:has(.sub-modal.open) .nepsis-consent-panel,
    html:has(#drawer.open) .nepsis-consent-panel,
    html:has(.drawer.open) .nepsis-consent-panel{visibility:hidden;pointer-events:none}
    @media(max-width:520px){
      .nepsis-consent-panel{
        left:8px;
        right:8px;
        bottom:calc(var(--wc-dock-clearance, 84px) + 6px);
        width:auto;
        max-width:none;
        max-height:30vh;
        transform:none;
        padding:8px 10px;
        border-radius:14px;
      }
      .nepsis-consent-panel h2{font-size:.8rem}
      .nepsis-consent-panel p{font-size:.75rem;display:-webkit-box;-webkit-line-clamp:3;-webkit-box-orient:vertical;overflow:hidden}
      .nepsis-consent-actions{margin-top:6px;gap:6px}
      .nepsis-consent-actions button{min-height:36px;padding:6px 10px;font-size:.78rem}
      .nepsis-consent-actions a{flex:1 0 100%;margin-left:0;width:100%}
    }
    @media(prefers-reduced-motion:no-preference){
      .nepsis-consent-panel{animation:nepsis-consent-in .25s ease-out both}
      @keyframes nepsis-consent-in{from{opacity:0;transform:translate(-50%,12px)}to{opacity:1;transform:translate(-50%,0)}}
    }
    @media(max-width:520px) and (prefers-reduced-motion:no-preference){
      .nepsis-consent-panel{animation:nepsis-consent-in-mobile .25s ease-out both}
      @keyframes nepsis-consent-in-mobile{from{opacity:0;transform:translateY(12px)}to{opacity:1;transform:none}}
    }
  `;
  document.head.appendChild(style);

  const panel=document.createElement("section");
  panel.className="nepsis-consent-panel";panel.hidden=true;panel.setAttribute("role","dialog");panel.setAttribute("aria-modal","false");
  panel.setAttribute("aria-labelledby","nepsis-consent-title");panel.setAttribute("aria-describedby","nepsis-consent-copy");
  const heading=document.createElement("h2");heading.id="nepsis-consent-title";
  const close=document.createElement("button");close.type="button";close.className="nepsis-consent-close";close.textContent="✕";
  const paragraph=document.createElement("p");paragraph.id="nepsis-consent-copy";
  const actions=document.createElement("div");actions.className="nepsis-consent-actions";
  const accept=document.createElement("button");accept.type="button";accept.className="primary";
  const reject=document.createElement("button");reject.type="button";
  const privacy=document.createElement("a");privacy.href=new URL("privacy#analytics-consent",SITE_ROOT).href;
  actions.append(accept,reject,privacy);panel.append(close,heading,paragraph,actions);
  const settings=document.createElement("button");settings.type="button";settings.className="nepsis-consent-settings";settings.hidden=true;settings.setAttribute("aria-haspopup","dialog");
  document.body.append(panel,settings);

  function makeAnalyticsLink() {
    const button=document.createElement("button");
    button.type="button";
    button.className="nepsis-analytics-link";
    button.hidden=true;
    button.setAttribute("aria-haspopup","dialog");
    button.dataset.nepsisAnalyticsSettings="1";
    button.addEventListener("click",showPanel);
    return button;
  }
  function ensureAltTriggers() {
    const drawer=document.getElementById("drawer");
    if(drawer && !drawer.querySelector("[data-nepsis-analytics-settings]")) {
      const close=drawer.querySelector(".close, .nepsis-drawer-close");
      const link=makeAnalyticsLink();
      if(close && close.nextSibling) drawer.insertBefore(link, close.nextSibling);
      else drawer.append(link);
    }
    const footHosts=document.querySelectorAll("footer .foot > span:last-child, footer .foot, footer");
    const foot=footHosts[0];
    if(foot && !foot.querySelector("[data-nepsis-analytics-settings]")) {
      const link=makeAnalyticsLink();
      if(foot.childNodes.length) foot.append(document.createTextNode(" · "), link);
      else foot.append(link);
    }
  }
  function syncAltTriggers(visible) {
    ensureAltTriggers();
    const text=copy[language()].manage;
    document.querySelectorAll("[data-nepsis-analytics-settings]").forEach(el=>{
      el.hidden=!visible;
      el.textContent=text;
    });
  }
  function renderLanguage() {
    const text=copy[language()];
    heading.textContent=text.title;paragraph.textContent=text.body;accept.textContent=text.accept;reject.textContent=text.reject;
    privacy.textContent=text.privacy;settings.textContent=text.manage;close.setAttribute("aria-label",text.close);close.title=text.close;
    document.querySelectorAll("[data-nepsis-analytics-settings]").forEach(el=>{ el.textContent=text.manage; });
  }
  new MutationObserver(renderLanguage).observe(document.documentElement,{attributes:true,attributeFilter:["lang"]});
  function showPanel() { renderLanguage();panel.hidden=false;settings.hidden=true;syncAltTriggers(false);accept.focus(); }
  function hidePanel() { panel.hidden=true;settings.hidden=true;syncAltTriggers(true); }
  function choose(value) {
    const previous=readConsent();
    if(!saveConsent(value)) {
      renderLanguage();
      paragraph.textContent=language()==="el"?"Δεν ήταν δυνατή η αποθήκευση της επιλογής σου σε αυτή τη συσκευή. Τα στατιστικά παραμένουν απενεργοποιημένα.":"Your choice could not be saved on this device. Analytics will remain disabled.";
      return;
    }
    if(value==="denied") {
      if(window.posthog&&typeof window.posthog.opt_out_capturing==="function") window.posthog.opt_out_capturing();
      hidePanel();if(previous==="granted")window.location.reload();return;
    }
    hidePanel();startAnalytics();
  }
  function dismissPanel() {
    try { sessionStorage.setItem("nepsis-consent-dismissed", "1"); } catch (_) {}
    hidePanel();
    const trigger=document.querySelector("[data-nepsis-analytics-settings]:not([hidden])");
    if(trigger) trigger.focus();
  }
  close.addEventListener("click",dismissPanel);
  document.addEventListener("keydown",event=>{
    if(event.key==="Escape"&&!panel.hidden) dismissPanel();
  });
  accept.addEventListener("click",()=>choose("granted"));
  reject.addEventListener("click",()=>choose("denied"));
  settings.addEventListener("click",showPanel);
  document.querySelectorAll("[data-lang], [data-set-lang]").forEach(button=>button.addEventListener("click",()=>window.setTimeout(renderLanguage,0)));

  // Funnel value (v194): book pop-up only here; hero/duration emitted once
  // by motion-phone-down. Same consent gate + property allowlist, no PII.
  function bookSlug() {
    const sheet=document.getElementById("bookPopupSheet");
    const explicit=sheet&&sheet.getAttribute("data-book-slug");
    if(explicit&&/^[a-z0-9-]{1,80}$/.test(explicit)) return explicit;
    const title=window.nepsisBookPopup&&window.nepsisBookPopup.config&&window.nepsisBookPopup.config.title;
    const slug=typeof title==="string"?title.toLowerCase().replace(/[^a-z0-9]+/g,"-").replace(/^-+|-+$/g,"").slice(0,80):"";
    return slug||"weekly-book";
  }
  function bookPopupOpen() {
    const sheet=document.getElementById("bookPopupSheet");
    return !!(sheet&&!sheet.hidden&&(document.body.classList.contains("book-popup-open")||document.documentElement.classList.contains("book-popup-open")));
  }
  let bookPopupViewed=false;
  function syncBookPopupViewed() {
    if(!bookPopupOpen()) { bookPopupViewed=false; return; }
    if(bookPopupViewed) return;
    if(window.nepsisAnalytics.track("book_popup_viewed",{item_id:bookSlug()})) bookPopupViewed=true;
  }
  if(document.body) new MutationObserver(syncBookPopupViewed).observe(document.body,{childList:true,subtree:true,attributes:true,attributeFilter:["class","hidden"]});
  document.addEventListener("click",event=>{
    if(event.target.closest("[data-book-popup-book]")) window.nepsisAnalytics.track("book_popup_clicked",{item_id:bookSlug(),result:"book"});
    else if(event.target.closest("[data-book-popup-plus]")) window.nepsisAnalytics.track("book_popup_clicked",{item_id:bookSlug(),result:"plus"});
    else if(bookPopupOpen()&&event.target.closest("[data-book-popup-close],[data-book-popup-scrim]")) window.nepsisAnalytics.track("book_popup_dismissed",{item_id:bookSlug()});
  },true);
  document.addEventListener("keydown",event=>{
    if(event.key==="Escape"&&bookPopupOpen()) window.nepsisAnalytics.track("book_popup_dismissed",{item_id:bookSlug()});
  },true);
  document.addEventListener("click",event=>{
    if(event.target.closest("#accBtn, #accountBtn, #googleSignIn, #drawerAccBtn")) window.nepsisAnalytics.track("login_started",{section:pageSection()});
    if(pageSection()==="practice" && event.target.closest('a[href*="#progress"]')) window.nepsisAnalytics.track("calendar_opened",{section:"practice_calendar"});
    const articleCta=event.target.closest(".tip-action a");
    if(articleCta&&window.location.pathname.includes("/tips/")&&readConsent()==="granted") {
      // Attribution only, no PII: remember which article sent this visitor to
      // the timer, fire article_cta_clicked now (practice landing may be an
      // in-page transition with no fresh analytics start), and let the next
      // timer_started carry the slug. ctaFired stops the practice-page
      // fallback in startAnalytics() from double-firing.
      rememberUtm();
      try { sessionStorage.setItem(ARTICLE_SOURCE_KEY, JSON.stringify({slug:pageSection(),ctaFired:false})); } catch (_) {}
      flushArticleCta();
    }
    const whop=event.target.closest("[data-whop-upsell]");
    if(whop) window.nepsisAnalytics.track("whop_upsell_clicked",{section:pageSection(),item_id:whop.getAttribute("data-whop-upsell")||"whop"});
  });

  function refreshTriggers() {
    const value=readConsent();
    if(canLoadPostHog()&&(value==="granted"||value==="denied")) syncAltTriggers(true);
    else syncAltTriggers(false);
  }
  ensureAltTriggers();
  const consent=readConsent();
  // While PostHog cannot load on this host (flag off, or not a production host), there is nothing
  // to consent to: show no prompt and no settings link, so the page never claims events are sent.
  if(!canLoadPostHog()){ settings.hidden=true; syncAltTriggers(false); }
  else if(consent==="granted"){settings.hidden=true;renderLanguage();syncAltTriggers(true);startAnalytics();}
  else if(consent==="denied"){settings.hidden=true;renderLanguage();syncAltTriggers(true);}
  else if ((function(){try{return sessionStorage.getItem("nepsis-consent-dismissed")==="1"}catch(_){return false}})()) { syncAltTriggers(true); }
  else if ((function(){try{return localStorage.getItem("nepsis-first-session-done")==="1"}catch(_){return false}})()) { syncAltTriggers(false); showPanel(); }
  else { syncAltTriggers(true); }
  window.addEventListener("nepsis:first-session-completed",()=>{
    if(readConsent()) return;
    try { if(sessionStorage.getItem("nepsis-consent-dismissed")==="1") return; } catch (_) {}
    if(canLoadPostHog()) showPanel();
  });
  // Drawer/footer may mount after this script — refresh a few times.
  [50, 250, 1000].forEach(function(ms){ window.setTimeout(refreshTriggers, ms); });
})();
