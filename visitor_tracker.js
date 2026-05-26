/* ═══════════════════════════════════════
   VISITOR TRACKER — Legal & Anonymous
   Collects only publicly available info
═══════════════════════════════════════ */
(async function() {
  const SUPABASE_URL = 'https://troranrqnsmosgytcovo.supabase.co';
  const SUPABASE_KEY = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6InRyb3JhbnJxbnNtb3NneXRjb3ZvIiwicm9sZSI6ImFub24iLCJpYXQiOjE3Nzk1ODIxNTUsImV4cCI6MjA5NTE1ODE1NX0.I6YF3tnEL4a45H4CnJD-VLlDT7_nSP_0U9etLCR5D4s';

  // منع التكرار — سجّل مرة واحدة كل 30 دقيقة لنفس الزائر
  const lastVisit = sessionStorage.getItem('vt_logged');
  if (lastVisit && Date.now() - parseInt(lastVisit) < 30 * 60 * 1000) return;
  sessionStorage.setItem('vt_logged', Date.now().toString());

  const ua = navigator.userAgent;

  const getBrowser = () => {
    if (ua.includes('Edg/')) return ['Edge', ua.match(/Edg\/([\d.]+)/)?.[1] || ''];
    if (ua.includes('OPR/')) return ['Opera', ua.match(/OPR\/([\d.]+)/)?.[1] || ''];
    if (ua.includes('Chrome/') && !ua.includes('Chromium')) return ['Chrome', ua.match(/Chrome\/([\d.]+)/)?.[1] || ''];
    if (ua.includes('Firefox/')) return ['Firefox', ua.match(/Firefox\/([\d.]+)/)?.[1] || ''];
    if (ua.includes('Safari/') && !ua.includes('Chrome')) return ['Safari', ua.match(/Version\/([\d.]+)/)?.[1] || ''];
    if (ua.includes('MSIE') || ua.includes('Trident/')) return ['Internet Explorer', ''];
    return ['Unknown', ''];
  };

  const getOS = () => {
    if (ua.includes('Windows NT 10.0') && ua.includes('Win64')) {
      return ['Windows', ua.includes('Windows NT 10.0') ? '10/11' : '10'];
    }
    if (ua.includes('Windows NT 6.3')) return ['Windows', '8.1'];
    if (ua.includes('Windows')) return ['Windows', ''];
    if (ua.includes('iPhone OS')) return ['iOS', ua.match(/iPhone OS ([\d_]+)/)?.[1]?.replace(/_/g, '.') || ''];
    if (ua.includes('iPad')) return ['iPadOS', ua.match(/OS ([\d_]+)/)?.[1]?.replace(/_/g, '.') || ''];
    if (ua.includes('Android')) return ['Android', ua.match(/Android ([\d.]+)/)?.[1] || ''];
    if (ua.includes('Mac OS X')) return ['macOS', ua.match(/Mac OS X ([\d_]+)/)?.[1]?.replace(/_/g, '.') || ''];
    if (ua.includes('Linux')) return ['Linux', ''];
    return ['Unknown', ''];
  };

  const getDevice = () => {
    if (/iPhone/i.test(ua)) return 'Mobile (iPhone)';
    if (/iPad/i.test(ua)) return 'Tablet (iPad)';
    if (/Android.*Mobile/i.test(ua)) return 'Mobile (Android)';
    if (/Android/i.test(ua)) return 'Tablet (Android)';
    if (/Mobi/i.test(ua)) return 'Mobile';
    return 'Desktop';
  };

  const [browser, browserVersion] = getBrowser();
  const [os, osVersion] = getOS();

  // جلب معلومات الـ IP والموقع الجغرافي
  let ipData = {};
  try {
    const r = await fetch('https://ipapi.co/json/', { cache: 'no-store' });
    if (r.ok) ipData = await r.json();
  } catch(e) {}

  const visitData = {
    ip_address: ipData.ip || null,
    country: ipData.country_name || null,
    country_code: ipData.country_code || null,
    city: ipData.city || null,
    region: ipData.region || null,
    latitude: ipData.latitude || null,
    longitude: ipData.longitude || null,
    isp: ipData.org || null,
    browser,
    browser_version: browserVersion,
    os,
    os_version: osVersion,
    device_type: getDevice(),
    screen_resolution: `${window.screen.width}x${window.screen.height}`,
    language: navigator.language || null,
    timezone: Intl.DateTimeFormat().resolvedOptions().timeZone || null,
    referrer: document.referrer || 'Direct',
    user_agent: ua,
    page_url: window.location.href,
    page_title: document.title
  };

  try {
    await fetch(`${SUPABASE_URL}/rest/v1/page_visits`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'apikey': SUPABASE_KEY,
        'Authorization': `Bearer ${SUPABASE_KEY}`
      },
      body: JSON.stringify(visitData)
    });
  } catch(e) {}

  // حفظ الـ visit ID في الـ session عشان نربطه بالشات لو بدأ
  window._vt_data = visitData;
})();
