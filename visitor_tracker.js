/* ═══════════════════════════════════════
   VISITOR TRACKER v2 — Full Data Collection
═══════════════════════════════════════ */
(async function() {
  const SUPABASE_URL = 'https://troranrqnsmosgytcovo.supabase.co';
  const SUPABASE_KEY = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6InRyb3JhbnJxbnNtb3NneXRjb3ZvIiwicm9sZSI6ImFub24iLCJpYXQiOjE3Nzk1ODIxNTUsImV4cCI6MjA5NTE1ODE1NX0.I6YF3tnEL4a45H4CnJD-VLlDT7_nSP_0U9etLCR5D4s';

  // منع التكرار لمدة 30 دقيقة
  const lastVisit = sessionStorage.getItem('vt_logged');
  if (lastVisit && Date.now() - parseInt(lastVisit) < 30 * 60 * 1000) return;
  sessionStorage.setItem('vt_logged', Date.now().toString());

  const ua = navigator.userAgent;

  // ── Browser Detection ──
  const getBrowser = () => {
    if (ua.includes('Edg/')) return ['Edge', ua.match(/Edg\/([\d.]+)/)?.[1] || ''];
    if (ua.includes('OPR/')) return ['Opera', ua.match(/OPR\/([\d.]+)/)?.[1] || ''];
    if (ua.includes('Chrome/') && !ua.includes('Chromium')) return ['Chrome', ua.match(/Chrome\/([\d.]+)/)?.[1] || ''];
    if (ua.includes('Firefox/')) return ['Firefox', ua.match(/Firefox\/([\d.]+)/)?.[1] || ''];
    if (ua.includes('Safari/') && !ua.includes('Chrome')) return ['Safari', ua.match(/Version\/([\d.]+)/)?.[1] || ''];
    return ['Unknown', ''];
  };

  // ── OS Detection ──
  const getOS = () => {
    if (ua.includes('Windows NT 10.0')) return ['Windows', '10/11'];
    if (ua.includes('Windows NT 6.3')) return ['Windows', '8.1'];
    if (ua.includes('Windows')) return ['Windows', ''];
    if (ua.includes('iPhone OS')) return ['iOS', ua.match(/iPhone OS ([\d_]+)/)?.[1]?.replace(/_/g, '.') || ''];
    if (ua.includes('iPad')) return ['iPadOS', ua.match(/OS ([\d_]+)/)?.[1]?.replace(/_/g, '.') || ''];
    if (ua.includes('Android')) return ['Android', ua.match(/Android ([\d.]+)/)?.[1] || ''];
    if (ua.includes('Mac OS X')) return ['macOS', ua.match(/Mac OS X ([\d_]+)/)?.[1]?.replace(/_/g, '.') || ''];
    if (ua.includes('Linux')) return ['Linux', ''];
    return ['Unknown', ''];
  };

  // ── Device Detection (improved) ──
  const getDevice = () => {
    const isTouchDevice = navigator.maxTouchPoints > 0;
    if (/iPhone/i.test(ua)) return 'Mobile (iPhone)';
    if (/iPad/i.test(ua)) return 'Tablet (iPad)';
    if (/Android.*Mobile/i.test(ua)) return 'Mobile (Android)';
    if (/Android/i.test(ua)) return 'Tablet (Android)';
    if (/Mobi/i.test(ua)) return 'Mobile';
    if (isTouchDevice && window.screen.width < 1024) return 'Tablet';
    return 'Desktop';
  };

  // ── Connection Type ──
  const getConnection = () => {
    const conn = navigator.connection || navigator.mozConnection || navigator.webkitConnection;
    if (!conn) return { type: null, speed: null };
    return {
      type: conn.effectiveType || conn.type || null,
      speed: conn.downlink ? `${conn.downlink} Mbps` : null
    };
  };

  // ── Battery ──
  const getBattery = async () => {
    try {
      if (!navigator.getBattery) return { level: null, charging: null };
      const battery = await navigator.getBattery();
      return {
        level: Math.round(battery.level * 100) + '%',
        charging: battery.charging
      };
    } catch(e) { return { level: null, charging: null }; }
  };

  // ── Ad Blocker Detection ──
  const detectAdBlocker = async () => {
    try {
      const testEl = document.createElement('div');
      testEl.className = 'ads ad adsbox doubleclick ad-placement';
      testEl.style.cssText = 'position:absolute;width:1px;height:1px;opacity:0;left:-9999px';
      document.body.appendChild(testEl);
      await new Promise(r => setTimeout(r, 100));
      const blocked = testEl.offsetHeight === 0 || testEl.offsetWidth === 0;
      document.body.removeChild(testEl);
      return blocked;
    } catch(e) { return null; }
  };

  // ── Scroll Depth Tracking ──
  let maxScroll = 0;
  const trackScroll = () => {
    const scrolled = (window.scrollY / (document.documentElement.scrollHeight - window.innerHeight)) * 100;
    if (scrolled > maxScroll) maxScroll = Math.min(Math.round(scrolled), 100);
  };
  window.addEventListener('scroll', trackScroll, { passive: true });

  // ── Time on Page ──
  const startTime = Date.now();

  // ── Button Clicks Tracking ──
  const clickedElements = new Set();
  document.addEventListener('click', (e) => {
    const el = e.target.closest('a, button, [data-track]');
    if (el) {
      const label = el.textContent?.trim().slice(0, 50) || el.href || el.id || 'unknown';
      clickedElements.add(label);
    }
  });

  // ── Collect All Data ──
  const [browser, browserVersion] = getBrowser();
  const [os, osVersion] = getOS();
  const connection = getConnection();
  const battery = await getBattery();
  const adBlocker = await detectAdBlocker();

  // IP & Geo
  let ipData = {};
  try {
    const r = await fetch('https://ipapi.co/json/', { cache: 'no-store' });
    if (r.ok) ipData = await r.json();
  } catch(e) {}

  // ── Send Initial Data ──
  const visitData = {
    // Network
    ip_address: ipData.ip || null,
    // Location
    country: ipData.country_name || null,
    country_code: ipData.country_code || null,
    city: ipData.city || null,
    region: ipData.region || null,
    latitude: ipData.latitude || null,
    longitude: ipData.longitude || null,
    isp: ipData.org || null,
    // Browser & OS
    browser,
    browser_version: browserVersion,
    os,
    os_version: osVersion,
    device_type: getDevice(),
    screen_resolution: `${window.screen.width}x${window.screen.height}`,
    viewport_size: `${window.innerWidth}x${window.innerHeight}`,
    // Hardware
    cpu_cores: navigator.hardwareConcurrency || null,
    ram_gb: navigator.deviceMemory || null,
    touch_screen: navigator.maxTouchPoints > 0,
    color_depth: window.screen.colorDepth || null,
    // Preferences
    language: navigator.language || null,
    timezone: Intl.DateTimeFormat().resolvedOptions().timeZone || null,
    dark_mode: window.matchMedia('(prefers-color-scheme: dark)').matches,
    // Session
    referrer: document.referrer || 'Direct',
    user_agent: ua,
    page_url: window.location.href,
    page_title: document.title,
    // Connection
    connection_type: connection.type,
    connection_speed: connection.speed,
    // Battery
    battery_level: battery.level,
    battery_charging: battery.charging,
    // Privacy
    ad_blocker: adBlocker,
    // Behavior (will update on leave)
    scroll_depth: 0,
    time_on_page: 0,
    clicked_elements: null
  };

  let visitId = null;

  try {
    const res = await fetch(`${SUPABASE_URL}/rest/v1/page_visits`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'apikey': SUPABASE_KEY,
        'Authorization': `Bearer ${SUPABASE_KEY}`,
        'Prefer': 'return=representation'
      },
      body: JSON.stringify(visitData)
    });
    const data = await res.json();
    visitId = data[0]?.id;
    window._visit_id = visitId;
  } catch(e) {}

  // ── Update Behavior Data on Page Leave ──
  const updateBehavior = async () => {
    if (!visitId) return;
    const timeOnPage = Math.round((Date.now() - startTime) / 1000);
    const clicks = Array.from(clickedElements).join(', ') || null;
    try {
      await fetch(`${SUPABASE_URL}/rest/v1/page_visits?id=eq.${visitId}`, {
        method: 'PATCH',
        headers: {
          'Content-Type': 'application/json',
          'apikey': SUPABASE_KEY,
          'Authorization': `Bearer ${SUPABASE_KEY}`
        },
        body: JSON.stringify({
          scroll_depth: maxScroll,
          time_on_page: timeOnPage,
          clicked_elements: clicks
        })
      });
    } catch(e) {}
  };

  // Update on page hide (mobile-friendly)
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'hidden') updateBehavior();
  });
  window.addEventListener('beforeunload', updateBehavior);
  window.addEventListener('pagehide', updateBehavior);

  window._vt_data = visitData;
})();
