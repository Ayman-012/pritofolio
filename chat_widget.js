/* ═══════════════════════════════════════
   AYMAN PORTFOLIO — CHAT WIDGET
   Supabase Realtime Chat with visitor tracking
═══════════════════════════════════════ */

const SUPABASE_URL = 'https://troranrqnsmosgytcovo.supabase.co';
const SUPABASE_KEY = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6InRyb3JhbnJxbnNtb3NneXRjb3ZvIiwicm9sZSI6ImFub24iLCJpYXQiOjE3Nzk1ODIxNTUsImV4cCI6MjA5NTE1ODE1NX0.I6YF3tnEL4a45H4CnJD-VLlDT7_nSP_0U9etLCR5D4s';

const sb = () => ({
  from: (table) => ({
    insert: async (data) => {
      const res = await fetch(`${SUPABASE_URL}/rest/v1/${table}`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'apikey': SUPABASE_KEY, 'Authorization': `Bearer ${SUPABASE_KEY}`, 'Prefer': 'return=representation' },
        body: JSON.stringify(data)
      });
      return res.json();
    },
    select: async (cols = '*', filters = '') => {
      const res = await fetch(`${SUPABASE_URL}/rest/v1/${table}?select=${cols}${filters ? '&' + filters : ''}`, {
        headers: { 'apikey': SUPABASE_KEY, 'Authorization': `Bearer ${SUPABASE_KEY}` }
      });
      return res.json();
    }
  })
});

// Collect visitor info
async function getVisitorInfo() {
  const ua = navigator.userAgent;
  const getBrowser = () => {
    if (ua.includes('Chrome') && !ua.includes('Edg')) return ['Chrome', ua.match(/Chrome\/([\d.]+)/)?.[1]];
    if (ua.includes('Firefox')) return ['Firefox', ua.match(/Firefox\/([\d.]+)/)?.[1]];
    if (ua.includes('Safari') && !ua.includes('Chrome')) return ['Safari', ua.match(/Version\/([\d.]+)/)?.[1]];
    if (ua.includes('Edg')) return ['Edge', ua.match(/Edg\/([\d.]+)/)?.[1]];
    return ['Unknown', ''];
  };
  const getOS = () => {
    if (ua.includes('Windows NT 11')) return 'Windows 11';
    if (ua.includes('Windows NT 10')) return 'Windows 10';
    if (ua.includes('Windows')) return 'Windows';
    if (ua.includes('Mac OS X')) return 'macOS';
    if (ua.includes('Android')) return 'Android';
    if (ua.includes('iPhone') || ua.includes('iPad')) return 'iOS';
    if (ua.includes('Linux')) return 'Linux';
    return 'Unknown';
  };
  const getDevice = () => {
    if (/Mobi|Android/i.test(ua)) return 'Mobile';
    if (/Tablet|iPad/i.test(ua)) return 'Tablet';
    return 'Desktop';
  };

  const [browser, browserVersion] = getBrowser();
  let ipData = {};
  try {
    const r = await fetch('https://ipapi.co/json/');
    ipData = await r.json();
  } catch(e) {}

  return {
    ip_address: ipData.ip || 'Unknown',
    country: ipData.country_name || 'Unknown',
    city: ipData.city || 'Unknown',
    region: ipData.region || 'Unknown',
    browser,
    browser_version: browserVersion || '',
    os: getOS(),
    device_type: getDevice(),
    screen_resolution: `${window.screen.width}x${window.screen.height}`,
    language: navigator.language || 'Unknown',
    timezone: Intl.DateTimeFormat().resolvedOptions().timeZone || 'Unknown',
    referrer: document.referrer || 'Direct',
    user_agent: ua
  };
}

// Realtime subscription
function subscribeToMessages(conversationId, onMessage) {
  const ws = new WebSocket(`wss://troranrqnsmosgytcovo.supabase.co/realtime/v1/websocket?apikey=${SUPABASE_KEY}&vsn=1.0.0`);
  ws.onopen = () => {
    ws.send(JSON.stringify({ topic: 'realtime:public:messages', event: 'phx_join', payload: { config: { broadcast: { self: false }, presence: { key: '' }, postgres_changes: [{ event: 'INSERT', schema: 'public', table: 'messages', filter: `conversation_id=eq.${conversationId}` }] } }, ref: '1' }));
  };
  ws.onmessage = (e) => {
    const msg = JSON.parse(e.data);
    if (msg.event === 'postgres_changes' && msg.payload?.data?.record) {
      onMessage(msg.payload.data.record);
    }
  };
  return ws;
}

// Widget HTML
function injectWidget() {
  const style = document.createElement('style');
  style.textContent = `
    #chat-bubble { position:fixed; bottom:24px; right:24px; z-index:9998; width:52px; height:52px; background:#00e5a0; border-radius:50%; display:flex; align-items:center; justify-content:center; cursor:pointer; box-shadow:0 4px 20px rgba(0,229,160,0.4); transition:transform .2s; }
    #chat-bubble:hover { transform:scale(1.1); }
    #chat-bubble svg { width:24px; height:24px; fill:#000; }
    #chat-notif { position:absolute; top:-4px; right:-4px; background:#ff4444; color:#fff; border-radius:50%; width:18px; height:18px; font-size:11px; display:none; align-items:center; justify-content:center; font-family:monospace; font-weight:700; }
    #chat-window { position:fixed; bottom:88px; right:24px; width:360px; max-width:calc(100vw - 32px); height:520px; max-height:calc(100vh - 110px); background:#0e1217; border:1px solid #1e2530; border-radius:4px; display:none; flex-direction:column; z-index:9997; box-shadow:0 8px 40px rgba(0,0,0,0.6); overflow:hidden; }
    #chat-window.open { display:flex; }
    #chat-header { background:#080b0f; border-bottom:1px solid #1e2530; padding:14px 16px; display:flex; align-items:center; justify-content:space-between; flex-shrink:0; }
    #chat-header .ch-info { display:flex; align-items:center; gap:10px; }
    #chat-header .ch-dot { width:8px; height:8px; background:#00e5a0; border-radius:50%; animation:chatPulse 2s infinite; }
    @keyframes chatPulse { 0%,100%{opacity:1} 50%{opacity:.4} }
    #chat-header .ch-name { font-family:'Syne',sans-serif; font-weight:700; font-size:14px; color:#e8edf5; }
    #chat-header .ch-status { font-size:11px; color:#5a6478; }
    #chat-close { background:none; border:none; color:#5a6478; cursor:pointer; font-size:20px; line-height:1; padding:2px; }
    #chat-close:hover { color:#e8edf5; }
    #chat-form { padding:20px; display:flex; flex-direction:column; gap:12px; flex-shrink:0; border-bottom:1px solid #1e2530; }
    #chat-form input { background:#111620; border:1px solid #1e2530; color:#e8edf5; padding:10px 14px; font-family:'DM Mono',monospace; font-size:13px; outline:none; transition:border-color .2s; }
    #chat-form input:focus { border-color:#00e5a0; }
    #chat-form input::placeholder { color:#5a6478; }
    #chat-start-btn { background:#00e5a0; color:#000; border:none; padding:10px; font-family:'DM Mono',monospace; font-size:13px; font-weight:500; letter-spacing:1px; text-transform:uppercase; cursor:pointer; transition:opacity .2s; }
    #chat-start-btn:hover { opacity:.85; }
    #chat-messages { flex:1; overflow-y:auto; padding:16px; display:flex; flex-direction:column; gap:10px; }
    #chat-messages::-webkit-scrollbar { width:4px; }
    #chat-messages::-webkit-scrollbar-track { background:transparent; }
    #chat-messages::-webkit-scrollbar-thumb { background:#1e2530; border-radius:2px; }
    .chat-msg { max-width:80%; padding:10px 14px; font-size:13px; line-height:1.6; font-family:'DM Mono',monospace; word-break:break-word; }
    .chat-msg.visitor { align-self:flex-end; background:#00e5a0; color:#000; }
    .chat-msg.admin { align-self:flex-start; background:#111620; color:#e8edf5; border:1px solid #1e2530; }
    .chat-msg .msg-time { font-size:10px; opacity:.5; margin-top:4px; }
    .chat-msg.admin .msg-name { font-size:10px; color:#00e5a0; margin-bottom:4px; font-weight:700; letter-spacing:1px; text-transform:uppercase; }
    #chat-input-area { border-top:1px solid #1e2530; display:flex; flex-shrink:0; }
    #chat-input-area input { flex:1; background:#080b0f; border:none; color:#e8edf5; padding:14px 16px; font-family:'DM Mono',monospace; font-size:13px; outline:none; }
    #chat-input-area input::placeholder { color:#5a6478; }
    #chat-send { background:#00e5a0; border:none; color:#000; padding:14px 18px; cursor:pointer; font-size:16px; transition:opacity .2s; flex-shrink:0; }
    #chat-send:hover { opacity:.85; }
    #chat-loading { display:flex; gap:5px; padding:10px 14px; align-self:flex-start; }
    #chat-loading span { width:6px; height:6px; background:#5a6478; border-radius:50%; animation:typingDot .8s infinite; }
    #chat-loading span:nth-child(2) { animation-delay:.15s; }
    #chat-loading span:nth-child(3) { animation-delay:.3s; }
    @keyframes typingDot { 0%,60%,100%{transform:translateY(0)} 30%{transform:translateY(-6px)} }
  `;
  document.head.appendChild(style);

  document.body.insertAdjacentHTML('beforeend', `
    <div id="chat-bubble">
      <div id="chat-notif"></div>
      <svg viewBox="0 0 24 24"><path d="M20 2H4c-1.1 0-2 .9-2 2v18l4-4h14c1.1 0 2-.9 2-2V4c0-1.1-.9-2-2-2z"/></svg>
    </div>
    <div id="chat-window">
      <div id="chat-header">
        <div class="ch-info">
          <div class="ch-dot"></div>
          <div>
            <div class="ch-name">Ayman</div>
            <div class="ch-status">Usually replies in minutes</div>
          </div>
        </div>
        <button id="chat-close">×</button>
      </div>
      <div id="chat-form">
        <input id="chat-name" placeholder="Your name *" required />
        <input id="chat-email" type="email" placeholder="Your email (optional)" />
        <button id="chat-start-btn">Start Chat →</button>
      </div>
      <div id="chat-messages" style="display:none"></div>
      <div id="chat-input-area" style="display:none">
        <input id="chat-text" placeholder="Type a message..." autocomplete="off" />
        <button id="chat-send">↑</button>
      </div>
    </div>
  `);

  let conversationId = sessionStorage.getItem('chat_conv_id');
  let ws = null;

  const bubble = document.getElementById('chat-bubble');
  const chatWin = document.getElementById('chat-window');
  const closeBtn = document.getElementById('chat-close');
  const startBtn = document.getElementById('chat-start-btn');
  const messagesEl = document.getElementById('chat-messages');
  const inputArea = document.getElementById('chat-input-area');
  const chatForm = document.getElementById('chat-form');
  const chatText = document.getElementById('chat-text');
  const notif = document.getElementById('chat-notif');

  bubble.onclick = () => { chatWin.classList.toggle('open'); notif.style.display = 'none'; };
  closeBtn.onclick = () => chatWin.classList.remove('open');

  function formatTime(ts) {
    return new Date(ts).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
  }

  function appendMessage(msg) {
    const div = document.createElement('div');
    div.className = `chat-msg ${msg.sender}`;
    div.innerHTML = `${msg.sender === 'admin' ? '<div class="msg-name">Ayman</div>' : ''}<div>${msg.content}</div><div class="msg-time">${formatTime(msg.created_at)}</div>`;
    messagesEl.appendChild(div);
    messagesEl.scrollTop = messagesEl.scrollHeight;
  }

  // If existing session, load messages
  if (conversationId) {
    chatForm.style.display = 'none';
    messagesEl.style.display = 'flex';
    inputArea.style.display = 'flex';
    fetch(`${SUPABASE_URL}/rest/v1/messages?conversation_id=eq.${conversationId}&order=created_at.asc`, {
      headers: { 'apikey': SUPABASE_KEY, 'Authorization': `Bearer ${SUPABASE_KEY}` }
    }).then(r => r.json()).then(msgs => {
      msgs.forEach(appendMessage);
      ws = subscribeToMessages(conversationId, (msg) => {
        if (msg.sender === 'admin') {
          appendMessage(msg);
          if (!chatWin.classList.contains('open')) {
            notif.style.display = 'flex';
            notif.textContent = '!';
          }
        }
      });
    });
  }

  startBtn.onclick = async () => {
    const name = document.getElementById('chat-name').value.trim();
    if (!name) { document.getElementById('chat-name').focus(); return; }
    const email = document.getElementById('chat-email').value.trim();
    startBtn.textContent = 'Connecting...';
    startBtn.disabled = true;

    try {
      const convRes = await sb().from('conversations').insert({ visitor_name: name, visitor_email: email || null });
      conversationId = convRes[0].id;
      sessionStorage.setItem('chat_conv_id', conversationId);

      const visitorInfo = await getVisitorInfo();
      await sb().from('visitor_info').insert({ conversation_id: conversationId, ...visitorInfo });

      chatForm.style.display = 'none';
      messagesEl.style.display = 'flex';
      inputArea.style.display = 'flex';

      appendMessage({ sender: 'admin', content: `Hi ${name}! 👋 I'm Ayman. How can I help you today?`, created_at: new Date().toISOString() });

      ws = subscribeToMessages(conversationId, (msg) => {
        if (msg.sender === 'admin') {
          appendMessage(msg);
          if (!chatWin.classList.contains('open')) {
            notif.style.display = 'flex';
            notif.textContent = '!';
          }
        }
      });

      chatText.focus();
    } catch(e) {
      startBtn.textContent = 'Start Chat →';
      startBtn.disabled = false;
    }
  };

  async function sendMessage() {
    const content = chatText.value.trim();
    if (!content || !conversationId) return;
    chatText.value = '';
    await sb().from('messages').insert({ conversation_id: conversationId, sender: 'visitor', content });
    appendMessage({ sender: 'visitor', content, created_at: new Date().toISOString() });
  }

  document.getElementById('chat-send').onclick = sendMessage;
  chatText.onkeydown = (e) => { if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); sendMessage(); } };
}

if (document.readyState === 'loading') {
  document.addEventListener('DOMContentLoaded', injectWidget);
} else {
  injectWidget();
}
