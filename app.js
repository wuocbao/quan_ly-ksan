/* ==========================================================================
   MY HOTEL - Quản Trị & Nghiệp Vụ Khách Sạn
   Phiên bản nâng cao, đầy đủ tính năng
   ========================================================================== */

const K = 'ks_web_v1';
const TT = ['Trống', 'Đã đặt', 'Đang ở', 'Đang dọn'];
const TT_CLASS = ['s0', 's1', 's2', 's3'];

let S = null;
let cur = null;
let tab = 'ph'; // ph, od, bk, ch, mn, qr, ca, dt, lc, nv, st
const F = { tt: '', loai: '', tang: '', q: '', sx: 'ma' };
const R = { m: 'all', v: '' };

let DB = null;
let stateSynced = false;
let ORD = [];
let CHAT = [];
let ALR = [];
let BK = [];
let alrInit = false;
let G = null;
let C = null;
let cart = {};
const DEMO_MODE = false; // Đã tắt chế độ quét QR thử nghiệm (chỉ phòng đã Check-in thực tế mới mở được QR)

let chatTimerInterval = null;
let chatProgrammaticScroll = false;
const IDLE_WARN_SECONDS = 840; // Cảnh báo khi không tương tác trong 14 phút
const CHAT_TOTAL_TIMEOUT_SECONDS = 900; // Tự động đóng & dọn hội thoại sau 15 phút không tương tác
const chatActiveMap = {}; // Lưu mốc tương tác cuối cùng theo từng phòng/kênh: { [room]: timestamp }

const dlg = document.getElementById('dlg');
const esc = s => String(s == null ? '' : s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const escJs = s => String(s == null ? '' : s).replace(/\\/g, '\\\\').replace(/'/g, "\\'").replace(/"/g, '&quot;');
const hashPw = str => {
  const s = 'MH_SALT_2026:' + String(str || '');
  let h1 = 0xdeadbeef ^ s.length, h2 = 0x41c6ce57 ^ s.length;
  for (let i = 0; i < s.length; i++) {
    const ch = s.charCodeAt(i);
    h1 = Math.imul(h1 ^ ch, 2654435761);
    h2 = Math.imul(h2 ^ ch, 1597334677);
  }
  h1 = Math.imul(h1 ^ (h1 >>> 16), 2246822507) ^ Math.imul(h2 ^ (h2 >>> 13), 3266489909);
  h2 = Math.imul(h2 ^ (h2 >>> 16), 2246822507) ^ Math.imul(h1 ^ (h1 >>> 13), 3266489909);
  return 'mh1$' + (h2 >>> 0).toString(16).padStart(8, '0') + (h1 >>> 0).toString(16).padStart(8, '0');
};
const sessionSig = u => hashPw(u.u + '|' + (u.ph || hashPw(u.p || '')) + '|' + u.r);
const sanitizeUserObj = u => {
  if (!u || !u.u) return null;
  const ph = u.ph || (String(u.p || '').startsWith('mh1$') ? u.p : hashPw(u.p || '123456'));
  return { u: String(u.u).trim(), ph, r: u.r === 'QL' ? 'QL' : 'NV', n: u.n || u.u };
};
const sanitizeSettings = st => {
  let savedMailCfg = {};
  try { savedMailCfg = JSON.parse(localStorage.getItem('ks_email_cfg') || '{}'); } catch (e) {}
  const fileMailCfg = window.EMAIL_CONFIG || {};
  const s = Object.assign({}, DEFAULT_SETTINGS, fileMailCfg, savedMailCfg, st || {});
  if (!s.gasMailUrl && (savedMailCfg.gasMailUrl || fileMailCfg.gasMailUrl)) s.gasMailUrl = savedMailCfg.gasMailUrl || fileMailCfg.gasMailUrl;
  if (!s.ejsService && (savedMailCfg.ejsService || fileMailCfg.ejsService)) s.ejsService = savedMailCfg.ejsService || fileMailCfg.ejsService;
  if (!s.ejsTemplate && (savedMailCfg.ejsTemplate || fileMailCfg.ejsTemplate)) s.ejsTemplate = savedMailCfg.ejsTemplate || fileMailCfg.ejsTemplate;
  if (!s.ejsKey && (savedMailCfg.ejsKey || fileMailCfg.ejsKey)) s.ejsKey = savedMailCfg.ejsKey || fileMailCfg.ejsKey;
  if (!s.ownerEmail || s.ownerEmail === 'baoq5342@gmail.com') s.ownerEmail = fileMailCfg.ownerEmail || 'qbao308.01@gmail.com';
  if (!s.email || s.email === 'hotro@myhotel.vn') s.email = 'cskh@myhotel.vn';
  if (!s.hotline || s.hotline.includes('0900 000')) s.hotline = '0901 888 900';
  if (!s.bankAccount || s.bankAccount === '0900000000') s.bankAccount = '0901888900';
  if (!s.hotelAddress || s.hotelAddress.includes('123 Đường Bờ Biển')) {
    s.hotelAddress = '451 Lê Văn Việt, P. Tăng Nhơn Phú A, TP. Thủ Đức, TP. Hồ Chí Minh';
  }
  return s;
};
const money = n => (Math.round(n || 0)).toLocaleString('vi-VN') + ' ₫';
const fmtD = i => i ? i.split('-').reverse().join('/') : '';
const fmtT = t => t ? new Date(t).toLocaleString('vi-VN', { dateStyle: 'short', timeStyle: 'short' }) : '—';
const dur = ms => {
  const h = Math.floor(ms / 3600000);
  const m = Math.floor((ms % 3600000) / 60000);
  return (h > 0 ? h + ' giờ ' : '') + m + ' phút';
};
const room = m => S.rooms.find(r => r.ma === Number(m));
const inCa = () => S.ca.some(c => c.u === cur?.u && c.ra == null);

/* --- Mặc định ban đầu --- */
const DEFAULT_MENU = [
  { id: 'cf', n: 'Cà phê sữa đá', p: 30000, ic: '☕', cat: 'drink', st: 1, img: 'https://images.unsplash.com/photo-1517701604599-bb29b565090c?auto=format&fit=crop&w=500&q=80' },
  { id: 'td', n: 'Trà đào cam sả', p: 35000, ic: '🧋', cat: 'drink', st: 1, img: 'https://images.unsplash.com/photo-1556679343-c7306c1976bc?auto=format&fit=crop&w=500&q=80' },
  { id: 'ns', n: 'Nước suối Dasani', p: 15000, ic: '💧', cat: 'drink', st: 1, img: 'https://images.unsplash.com/photo-1548839140-29a749e1bc4e?auto=format&fit=crop&w=500&q=80' },
  { id: 'cc', n: 'Coca-Cola lon', p: 25000, ic: '🥤', cat: 'drink', st: 1, img: 'https://images.unsplash.com/photo-1622483767028-3f66f32aef97?auto=format&fit=crop&w=500&q=80' },
  { id: 'bi', n: 'Bia Heineken lon', p: 35000, ic: '🍺', cat: 'drink', st: 1, img: 'https://images.unsplash.com/photo-1608270191986-e97d1052136e?auto=format&fit=crop&w=500&q=80' },
  { id: 'bm', n: 'Bánh mì ốp la pate', p: 35000, ic: '🥖', cat: 'food', st: 1, img: 'images/menu-banhmi.jpg', fb: 'https://images.unsplash.com/photo-1509722747041-616f39b57569?auto=format&fit=crop&w=500&q=80' },
  { id: 'pho', n: 'Phở bò đặc biệt', p: 65000, ic: '🍜', cat: 'food', st: 1, img: 'https://images.unsplash.com/photo-1582878826629-29b7ad1cdc43?auto=format&fit=crop&w=500&q=80' },
  { id: 'com', n: 'Cơm gà xối mỡ', p: 70000, ic: '🍗', cat: 'food', st: 1, img: 'images/menu-comga.jpg', fb: 'https://images.unsplash.com/photo-1598515214211-89d3c73ae83b?auto=format&fit=crop&w=500&q=80' },
  { id: 'mx', n: 'Mì xào hải sản', p: 75000, ic: '🍝', cat: 'food', st: 1, img: 'images/menu-mixao.jpg', fb: 'https://images.unsplash.com/photo-1585032226651-759b368d7246?auto=format&fit=crop&w=500&q=80' },
  { id: 'tc', n: 'Đĩa trái cây tươi', p: 45000, ic: '🍉', cat: 'food', st: 1, img: 'https://images.unsplash.com/photo-1619566636858-adf3ef46400b?auto=format&fit=crop&w=500&q=80' },
  { id: 'gu', n: 'Dịch vụ giặt ủi thường', p: 50000, ic: '🧺', cat: 'serv', st: 1, img: 'https://images.unsplash.com/photo-1545173168-9f1947eebb7f?auto=format&fit=crop&w=500&q=80' },
  { id: 'tx', n: 'Thuê xe máy (1 ngày)', p: 150000, ic: '🛵', cat: 'serv', st: 1, img: 'https://images.unsplash.com/photo-1558981403-c5f9899a28bc?auto=format&fit=crop&w=500&q=80' }
];

// Ảnh cũ không khớp món (tự động thay bằng ảnh mới trong DEFAULT_MENU)
const OUTDATED_MENU_IMGS = ['photo-1626804475297-41608ea09aeb', 'photo-1604908176997-125f25cc6f3d', 'photo-1569718212165-3a8278d5f624'];

const DEFAULT_SETTINGS = {
  hotelName: 'MY HOTEL RESORT',
  hotelAddress: '451 Lê Văn Việt, P. Tăng Nhơn Phú A, TP. Thủ Đức, TP. Hồ Chí Minh',
  hotline: '0901 888 900',
  email: 'cskh@myhotel.vn',
  ownerEmail: 'qbao308.01@gmail.com',
  bankName: 'MBBANK',
  bankAccount: '0901888900',
  bankOwner: 'MY HOTEL RESORT'
};

/* --- Quản lý dữ liệu LocalStorage & Firebase --- */
function mergeInvoices(...lists) {
  const map = new Map();
  lists.forEach(arr => {
    if (!Array.isArray(arr)) return;
    arr.forEach(inv => {
      if (!inv || !inv.code) return;
      const prev = map.get(inv.code);
      if (!prev || (inv.t || 0) >= (prev.t || 0)) {
        map.set(inv.code, inv);
      }
    });
  });
  return Array.from(map.values()).sort((a, b) => (b.t || 0) - (a.t || 0));
}

function mergeShifts(...lists) {
  const map = new Map();
  lists.forEach(arr => {
    if (!Array.isArray(arr)) return;
    arr.forEach(c => {
      if (!c || !c.u || !c.vao) return;
      const key = `${c.u}_${c.vao}`;
      const prev = map.get(key);
      if (!prev || (c.ra && !prev.ra) || (c.ra || 0) > (prev.ra || 0)) {
        map.set(key, c);
      }
    });
  });
  return Array.from(map.values());
}

function load() {
  const prevDt = S && Array.isArray(S.dt) ? S.dt : [];
  const prevCa = S && Array.isArray(S.ca) ? S.ca : [];
  const prevUsers = S && Array.isArray(S.users) ? S.users : [];

  try {
    S = JSON.parse(localStorage.getItem(K));
  } catch (e) {
    S = null;
  }

  if (!S || !S.rooms || !S.rooms.length) {
    S = {
      rooms: [],
      users: [
        { u: 'admin', p: 'admin123', r: 'QL', n: 'Quản lý' },
        { u: 'nhanvien1', p: '123456', r: 'NV', n: 'Nhân viên 1' }
      ],
      ca: [],
      dt: [],
      menu: DEFAULT_MENU,
      settings: DEFAULT_SETTINGS,
      seen: {}
    };
    for (let i = 1; i <= 25; i++) {
      const v = i > 15;
      S.rooms.push({
        ma: i,
        loai: v ? 'VIP' : 'Thường',
        gn: v ? 600000 : 300000,
        gg: v ? 120000 : 60000,
        tt: 0,
        k: null
      });
    }
  }

  if (!Array.isArray(S.ca)) S.ca = [];
  if (!Array.isArray(S.dt)) S.dt = [];
  S.ca = mergeShifts(prevCa, S.ca);

  // Bổ sung các mảng nếu bản cũ chưa có & băm mật khẩu một chiều (không lưu plaintext)
  if (!S.users || !Array.isArray(S.users) || !S.users.length) {
    S.users = prevUsers.length ? prevUsers.map(sanitizeUserObj).filter(Boolean) : [
      sanitizeUserObj({ u: 'admin', p: 'admin123', r: 'QL', n: 'Quản lý' }),
      sanitizeUserObj({ u: 'nhanvien1', p: '123456', r: 'NV', n: 'Nhân viên 1' })
    ];
  } else {
    const uMap = new Map();
    prevUsers.forEach(u => { const su = sanitizeUserObj(u); if (su) uMap.set(su.u, su); });
    S.users.forEach(u => { const su = sanitizeUserObj(u); if (su) uMap.set(su.u, su); });
    S.users = Array.from(uMap.values());
    if (!S.users.some(x => x.u === 'admin')) {
      S.users.unshift(sanitizeUserObj({ u: 'admin', p: 'admin123', r: 'QL', n: 'Quản lý' }));
    }
  }
  if (!S.menu || !S.menu.length) S.menu = DEFAULT_MENU;
  else {
    S.menu.forEach(m => {
      const d = DEFAULT_MENU.find(x => x.id === m.id);
      if (d && (!m.img || OUTDATED_MENU_IMGS.some(x => m.img.includes(x)))) m.img = d.img;
      if (d && d.fb) m.fb = d.fb;
    });
  }
  S.settings = sanitizeSettings(S.settings);
  if (!S.seen) S.seen = {};

  // Hợp nhất dữ liệu hóa đơn doanh thu từ key riêng ks_invoices để không bao giờ bị mất khi chuyển trang/đăng nhập lại
  try {
    const localInv = JSON.parse(localStorage.getItem('ks_invoices') || '[]');
    S.dt = mergeInvoices(prevDt, S.dt, localInv);
    if (S.dt.length) {
      localStorage.setItem('ks_invoices', JSON.stringify(S.dt));
    }
  } catch (e) {
    S.dt = mergeInvoices(prevDt, S.dt);
  }

  try {
    const u = sessionStorage.getItem('ks_cur');
    const sig = sessionStorage.getItem('ks_sig');
    if (u && sig) {
      const found = S.users.find(x => x.u === u);
      if (found && sessionSig(found) === sig) cur = found;
      else {
        cur = null;
        sessionStorage.removeItem('ks_cur');
        sessionStorage.removeItem('ks_sig');
      }
    }
  } catch (e) {}

  // Lấy dữ liệu dự phòng từ các key localStorage
  try {
    const localBk = JSON.parse(localStorage.getItem('ks_bookings') || '[]');
    if (localBk.length) {
      localBk.forEach(b => {
        if (!BK.some(x => x.id === b.id)) BK.push(b);
      });
    }
  } catch (e) {}
}

const pushSystemState = () => {
  if (!DB || !S) return;
  try {
    DB.collection('system').doc('state').set({
      rooms: S.rooms || [],
      users: S.users || [],
      menu: S.menu || [],
      settings: S.settings || DEFAULT_SETTINGS,
      ca: S.ca || [],
      dt: S.dt || [],
      updatedAt: Date.now()
    }, { merge: true }).catch(e => console.warn('Sync state warning:', e));
  } catch (e) {}
};

const save = () => {
  if (S) {
    S.dt = mergeInvoices(S.dt);
    try {
      localStorage.setItem(K, JSON.stringify(S));
      localStorage.setItem('ks_invoices', JSON.stringify(S.dt));
    } catch (e) {
      console.error('Lỗi lưu localStorage', e);
    }
  }
  if (DB && S) {
    if (!stateSynced) {
      DB.collection('system').doc('state').get().then(doc => {
        if (doc.exists && doc.data()) {
          const d = doc.data();
          if (Array.isArray(d.dt)) S.dt = mergeInvoices(S.dt, d.dt);
          if (Array.isArray(d.ca)) S.ca = mergeShifts(S.ca, d.ca);
          if (Array.isArray(d.users) && d.users.length) {
            const map = new Map();
            d.users.forEach(u => { const su = sanitizeUserObj(u); if (su) map.set(su.u, su); });
            (S.users || []).forEach(u => { const su = sanitizeUserObj(u); if (su) map.set(su.u, su); });
            S.users = Array.from(map.values());
          }
          try {
            localStorage.setItem(K, JSON.stringify(S));
            localStorage.setItem('ks_invoices', JSON.stringify(S.dt));
          } catch (e) {}
        }
        stateSynced = true;
        pushSystemState();
      }).catch(() => {
        stateSynced = true;
        pushSystemState();
      });
    } else {
      pushSystemState();
    }
  }
};

function toast(t) {
  const e = document.getElementById('toast');
  if (!e) return;
  e.textContent = t;
  e.style.display = 'block';
  clearTimeout(toast.t);
  toast.t = setTimeout(() => { e.style.display = 'none'; }, 3000);
}

function modal(t, body, ok, txt, cancelTxt) {
  dlg.innerHTML = `
    <h3>${t}</h3>
    <div>${body}</div>
    <div class="row">
      <button class="bt" onclick="dlg.close()">${cancelTxt || 'Đóng'}</button>
      ${ok ? `<button class="bt pr" id="okb">${txt || 'Xác nhận'}</button>` : ''}
    </div>
  `;
  if (ok) {
    document.getElementById('okb').onclick = () => {
      if (ok() !== false) dlg.close();
    };
  }
  dlg.showModal();
}

const val = id => {
  const el = document.getElementById(id);
  return el ? el.value.trim() : '';
};

function guard() {
  if (!cur) {
    toast('⚠ Vui lòng đăng nhập hệ thống!');
    return false;
  }
  if (cur.r === 'NV' && !inCa()) {
    toast('⚠ Bạn phải check-in ca làm trước khi thao tác!');
    return false;
  }
  return true;
}

function guardQL() {
  if (!cur || cur.r !== 'QL') {
    toast('🔒 Chức năng này chỉ dành cho Quản lý!');
    return false;
  }
  return true;
}

/* ---------- Theme Mode (Sáng / Tối) ---------- */
function initTheme() {
  const saved = localStorage.getItem('ks_theme') || 'light';
  document.documentElement.setAttribute('data-theme', saved);
}
function toggleTheme() {
  const current = document.documentElement.getAttribute('data-theme') === 'dark' ? 'dark' : 'light';
  const next = current === 'dark' ? 'light' : 'dark';
  document.documentElement.setAttribute('data-theme', next);
  localStorage.setItem('ks_theme', next);
  render();
}

/* ---------- Đăng nhập / Đăng xuất ---------- */
function login() {
  const u = val('lu');
  const p = document.getElementById('lp')?.value || '';
  const ph = hashPw(p);
  const a = S.users.find(x => x.u === u && (x.ph === ph || x.p === p));
  if (!a) {
    const errEl = document.getElementById('le');
    if (errEl) errEl.textContent = 'Sai tên đăng nhập hoặc mật khẩu!';
    return;
  }
  if (!a.ph || a.p) {
    a.ph = ph;
    delete a.p;
    save();
  }
  cur = a;
  tab = 'ph';
  try {
    sessionStorage.setItem('ks_cur', a.u);
    sessionStorage.setItem('ks_sig', sessionSig(a));
  } catch (e) {}
  render();
  toast('Chào mừng ' + a.n + ' (' + (a.r === 'QL' ? 'Quản lý' : 'Nhân viên') + ')!');
}

function doLogout() {
  cur = null;
  try {
    sessionStorage.removeItem('ks_cur');
    sessionStorage.removeItem('ks_sig');
  } catch (e) {}
  render();
}

function logout() {
  if (cur && cur.r === 'NV' && inCa()) {
    modal('Đăng xuất ca làm', '<p>Bạn đang trong ca làm. Bạn có muốn check-out ca và đăng xuất không?</p>', () => {
      const o = S.ca.find(c => c.u === cur.u && c.ra == null);
      if (o) o.ra = Date.now();
      save();
      doLogout();
    }, 'Check-out & Đăng xuất', 'Không');
  } else {
    doLogout();
  }
}

/* ---------- Nghiệp vụ Quản lý Phòng ---------- */
function datPhong(ma) {
  if (!guard()) return;
  const r = room(ma);
  const today = new Date().toLocaleDateString('en-CA');
  modal(
    `📅 Đặt trước phòng ${ma} (${r.loai})`,
    `
    <label>Họ tên khách hàng (*)<input id="f1" placeholder="Ví dụ: Nguyễn Văn A"></label>
    <label>Số điện thoại (*)<input id="f2" type="tel" placeholder="Ví dụ: 0912345678"></label>
    <label>Số CCCD / CMND<input id="f_cccd" placeholder="Số định danh"></label>
    <div style="display:grid;grid-template-columns:1fr 1fr;gap:10px">
      <div><label>Ngày nhận phòng<input id="f3" type="date" min="${today}" value="${today}"></label></div>
      <div><label>Giờ dự kiến<input id="f_gio" type="time" value="14:00"></label></div>
    </div>
    <div style="display:grid;grid-template-columns:1fr 1fr;gap:10px">
      <div>
        <label>Tính tiền theo
          <select id="f4">
            <option value="ngay">Theo ngày (${money(r.gn)}/ngày)</option>
            <option value="gio">Theo giờ (${money(r.gg)}/giờ)</option>
          </select>
        </label>
      </div>
      <div><label>Số ngày / giờ dự kiến<input id="f5" type="number" min="1" max="60" value="1"></label></div>
    </div>
    <label>Tiền cọc trước (nếu có)<input id="f_coc" type="number" min="0" value="0" placeholder="VND"></label>
    <label>Ghi chú<input id="f_note" placeholder="Yêu cầu riêng của khách"></label>
    `,
    () => {
      const ten = val('f1');
      const sdt = val('f2');
      const cccd = val('f_cccd');
      const ngay = val('f3');
      const sl = parseInt(val('f5')) || 1;
      const coc = Math.max(0, parseFloat(val('f_coc')) || 0);
      const note = val('f_note');
      if (!ten || !/^[0-9+\s]{8,15}$/.test(sdt) || !ngay || !(sl > 0)) {
        toast('Vui lòng điền đủ họ tên, SĐT hợp lệ (8-15 số) và ngày nhận');
        return false;
      }
      if (ngay < today) {
        toast('Ngày nhận phòng không được ở trong quá khứ');
        return false;
      }
      r.k = {
        ten,
        sdt,
        cccd,
        ngay,
        gioVao: val('f_gio') || '14:00',
        kieu: val('f4'),
        sl,
        pp: 0,
        coc,
        note,
        items: [],
        checkinTime: null
      };
      r.tt = 1; // Đã đặt
      save();
      render();
      toast(`Đã ghi nhận đặt phòng ${ma}`);
    },
    'Xác nhận đặt phòng'
  );
}

function checkInNhanh(ma) {
  if (!guard()) return;
  const r = room(ma);
  if (r.tt === 1) {
    // Khách đã đặt trước -> Dọn sạch toàn bộ đơn hàng / chat cũ (nhưng giữ lại đơn BK của chính khách này)
    resetRoomDataOnCheckout(ma, true);
    r.tt = 2; // Đang ở
    r.k.checkinTime = Date.now();
    save();
    render();
    toast(`Check-in phòng ${ma} thành công!`);
  } else if (r.tt === 0) {
    // Khách vãng lai check-in trực tiếp
    modal(
      `🔑 Check-in trực tiếp phòng ${ma} (${r.loai})`,
      `
      <label>Họ tên khách (*)<input id="f1" placeholder="Nguyễn Văn A"></label>
      <label>Số điện thoại (*)<input id="f2" type="tel" placeholder="0912345678"></label>
      <label>Số CCCD / CMND<input id="f_cccd"></label>
      <div style="display:grid;grid-template-columns:1fr 1fr;gap:10px">
        <div>
          <label>Hình thức thuê
            <select id="f4">
              <option value="ngay">Theo ngày (${money(r.gn)}/ngày)</option>
              <option value="gio">Theo giờ (${money(r.gg)}/giờ)</option>
            </select>
          </label>
        </div>
        <div><label>Số lượng dự kiến<input id="f5" type="number" min="1" max="60" value="1"></label></div>
      </div>
      <label>Tiền cọc (nếu có)<input id="f_coc" type="number" min="0" value="0"></label>
      `,
      () => {
        const ten = val('f1');
        const sdt = val('f2');
        if (!ten || !/^[0-9+\s]{8,15}$/.test(sdt)) {
          toast('Vui lòng nhập họ tên và số điện thoại hợp lệ (8-15 số)');
          return false;
        }
        // Dọn sạch dữ liệu cũ của phòng trước khi khách mới vào ở
        resetRoomDataOnCheckout(ma);
        r.k = {
          ten,
          sdt,
          cccd: val('f_cccd'),
          ngay: new Date().toLocaleDateString('en-CA'),
          gioVao: new Date().toLocaleTimeString('vi-VN', { hour: '2-digit', minute: '2-digit' }),
          kieu: val('f4'),
          sl: Math.max(1, parseInt(val('f5')) || 1),
          pp: 0,
          coc: Math.max(0, parseFloat(val('f_coc')) || 0),
          note: '',
          items: [],
          checkinTime: Date.now()
        };
        r.tt = 2; // Đang ở
        save();
        render();
        toast(`Check-in trực tiếp phòng ${ma} thành công!`);
      },
      'Check-in ngay'
    );
  }
}

function dichVu(ma) {
  if (!guard()) return;
  const r = room(ma);
  if (!r.k) return;

  const servList = S.menu.filter(m => m.st && m.cat === 'serv');
  const menuOpts = (servList.length ? servList : S.menu.filter(m => m.st)).map(m =>
    `<option value="${m.id}">${m.ic || '🧺'} ${m.n} - ${money(m.p)}</option>`
  ).join('');

  modal(
    `🧺 Thêm Dịch Vụ (Giặt ủi, Thuê xe...) - Phòng ${ma}`,
    `
    <div style="background:color-mix(in srgb, var(--bd) 25%, transparent);padding:10px;border-radius:8px;margin-bottom:12px">
      Khách: <b>${esc(r.k.ten)}</b> · Phụ phí dịch vụ hiện tại: <b>${money(r.k.pp)}</b><br>
      <small class="mut">💡 Lưu ý: Đồ ăn / thức uống khách gọi qua QR sẽ tự động được cộng vào hóa đơn khi Check-out.</small>
    </div>
    <label>Chọn dịch vụ khách sạn (Giặt ủi, thuê xe...)
      <select id="f_menu_item">
        <option value="">-- Chọn dịch vụ --</option>
        ${menuOpts}
      </select>
    </label>
    <div style="display:grid;grid-template-columns:1fr 1fr;gap:10px">
      <div><label>Số lượng<input id="f_menu_qty" type="number" min="1" value="1"></label></div>
      <div><label>Hoặc nhập số tiền dịch vụ khác<input id="f_custom_p" type="number" min="0" placeholder="0 VND"></label></div>
    </div>
    <label>Tên dịch vụ phát sinh (nếu nhập số tiền tùy ý)<input id="f_custom_name" placeholder="Ví dụ: Giặt ủi nhanh, Đưa đón sân bay..."></label>
    `,
    () => {
      const mid = val('f_menu_item');
      const qty = parseInt(val('f_menu_qty')) || 1;
      const customP = parseFloat(val('f_custom_p')) || 0;
      const customName = val('f_custom_name');

      let addPrice = 0;
      let itemName = '';

      if (mid) {
        const item = S.menu.find(m => m.id === mid);
        if (item) {
          addPrice = item.p * qty;
          itemName = `${qty} × ${item.n}`;
        }
      } else if (customP > 0) {
        addPrice = customP;
        itemName = customName || 'Phụ phí dịch vụ';
      }

      if (addPrice <= 0) {
        toast('Vui lòng chọn món hoặc nhập số tiền dịch vụ hợp lệ');
        return false;
      }

      r.k.pp += addPrice;
      r.k.items = r.k.items || [];
      r.k.items.push({ name: itemName, price: addPrice, time: Date.now() });

      save();
      render();
      toast(`Đã thêm ${itemName} (+${money(addPrice)}) vào phòng ${ma}`);
    },
    'Thêm dịch vụ'
  );
}

function chuyenPhong(ma) {
  if (!guard()) return;
  const curR = room(ma);
  if (!curR || !curR.k) return;

  const emptyRooms = S.rooms.filter(r => r.tt === 0);
  if (!emptyRooms.length) {
    toast('Không còn phòng trống nào để chuyển!');
    return;
  }

  const roomOpts = emptyRooms.map(r =>
    `<option value="${r.ma}">Phòng ${r.ma} (${r.loai} - ${money(r.gn)}/ngày · ${money(r.gg)}/giờ)</option>`
  ).join('');

  modal(
    `🔄 Chuyển phòng cho khách từ Phòng ${ma} (${curR.loai})`,
    `
    <p>Khách hàng: <b>${esc(curR.k.ten)}</b></p>
    <label>Chọn phòng trống muốn chuyển tới:
      <select id="f_new_room">
        ${roomOpts}
      </select>
    </label>
    <label style="display:flex;align-items:center;gap:8px;font-weight:500;cursor:pointer;margin-top:10px">
      <input type="checkbox" id="f_keep_rate" style="width:auto">
      <span>Giữ nguyên mức giá của Phòng ${ma} (${money(curR.gn)}/ngày · ${money(curR.gg)}/giờ) nếu chuyển khác hạng phòng</span>
    </label>
    <p class="mut">Toàn bộ thông tin khách hàng, đơn đặt phòng, đơn gọi món, chat và phụ phí dịch vụ (${money(curR.k.pp)}) sẽ được đồng bộ sang phòng mới.</p>
    `,
    () => {
      const targetMa = parseInt(val('f_new_room'));
      const targetR = room(targetMa);
      if (!targetR || targetR.tt !== 0) {
        toast('Phòng đích không hợp lệ hoặc đã có người');
        return false;
      }
      const keepRate = document.getElementById('f_keep_rate')?.checked;
      if (keepRate && targetR.loai !== curR.loai) {
        curR.k.customGn = curR.k.customGn || curR.gn;
        curR.k.customGg = curR.k.customGg || curR.gg;
      } else {
        delete curR.k.customGn;
        delete curR.k.customGg;
      }

      // Chuyển dữ liệu khách & các đơn gọi món / chat / đặt phòng / cảnh báo sang phòng mới
      targetR.k = curR.k;
      targetR.tt = curR.tt;
      curR.k = null;
      curR.tt = 3; // Chuyển phòng cũ thành trạng thái Cần dọn dẹp

      ORD.forEach(o => { if (Number(o.room) === Number(ma)) o.room = targetMa; });
      try { localStorage.setItem('ks_orders', JSON.stringify(ORD)); } catch (e) {}
      CHAT.forEach(m => { if (Number(m.room) === Number(ma)) m.room = targetMa; });
      try { localStorage.setItem('ks_chat', JSON.stringify(CHAT)); } catch (e) {}
      ALR.forEach(a => { if (Number(a.room) === Number(ma)) a.room = targetMa; });
      try { localStorage.setItem('ks_alerts', JSON.stringify(ALR)); } catch (e) {}
      BK.forEach(b => {
        if (Number(b.assignedRoom) === Number(ma)) b.assignedRoom = targetMa;
        if (Array.isArray(b.assignedRooms)) {
          b.assignedRooms = b.assignedRooms.map(rm => Number(rm) === Number(ma) ? targetMa : rm);
        }
      });
      try { localStorage.setItem('ks_bookings', JSON.stringify(BK)); } catch (e) {}

      if (DB) {
        try {
          DB.collection('orders').where('room', '==', Number(ma)).get().then(s => s.forEach(d => d.ref.update({ room: targetMa }))).catch(() => {});
          DB.collection('chat').where('room', '==', Number(ma)).get().then(s => s.forEach(d => d.ref.update({ room: targetMa }))).catch(() => {});
          DB.collection('alerts').where('room', '==', Number(ma)).get().then(s => s.forEach(d => d.ref.update({ room: targetMa }))).catch(() => {});
          DB.collection('bookings').where('assignedRoom', '==', Number(ma)).get().then(s => s.forEach(d => d.ref.update({ assignedRoom: targetMa }))).catch(() => {});
        } catch (e) {}
      }

      save();
      render();
      toast(`Đã chuyển khách từ phòng ${ma} sang phòng ${targetMa}! Phòng ${ma} chuyển sang trạng thái đang dọn.`);
    },
    'Xác nhận chuyển'
  );
}

function doiTrangThaiDon(ma, st) {
  if (!guard()) return;
  const r = room(ma);
  if (!r) return;
  r.tt = st; // 3: đang dọn, 0: dọn xong trống
  if (st === 0) {
    r.k = null;
    resetRoomDataOnCheckout(ma);
  }
  save();
  render();
  toast(st === 3 ? `Phòng ${ma} đã đánh dấu cần dọn dẹp` : `Phòng ${ma} đã dọn xong và sẵn sàng đón khách!`);
}

function resetRoomDataOnCheckout(ma, keepBooking = false) {
  const target = Number(ma);
  const idsToDelete = ORD.filter(o => Number(o.room) === target).map(o => o.id);

  // 1. Xóa toàn bộ đơn gọi món của phòng này
  ORD = ORD.filter(o => Number(o.room) !== target);
  try { localStorage.setItem('ks_orders', JSON.stringify(ORD)); } catch (e) {}

  // 2. Xóa toàn bộ đoạn chat của phòng này
  deleteRoomChat(target, false);

  // 3. Xóa các cảnh báo khẩn cấp của phòng này
  const alrIds = ALR.filter(a => Number(a.room) === target).map(a => a.id);
  ALR = ALR.filter(a => Number(a.room) !== target);
  try { localStorage.setItem('ks_alerts', JSON.stringify(ALR)); } catch (e) {}

  // 4. Tự động xóa luôn đơn đặt phòng trực tuyến (BK) đã xếp vào phòng này khi khách Check-out
  let bkIds = [];
  if (!keepBooking) {
    bkIds = BK.filter(b => Number(b.assignedRoom) === target).map(b => b.id);
    if (bkIds.length) {
      BK = BK.filter(b => Number(b.assignedRoom) !== target);
      try { localStorage.setItem('ks_bookings', JSON.stringify(BK)); } catch (e) {}
    }
  }

  // 5. Đồng bộ xóa trên Firestore (xóa theo cả doc.id trực tiếp và query room cả kiểu Number lẫn String)
  if (DB) {
    try {
      idsToDelete.forEach(id => { if (id) DB.collection('orders').doc(String(id)).delete().catch(() => {}); });
      alrIds.forEach(id => { if (id) DB.collection('alerts').doc(String(id)).delete().catch(() => {}); });
      bkIds.forEach(id => { if (id) DB.collection('bookings').doc(String(id)).delete().catch(() => {}); });
      DB.collection('orders').where('room', '==', target).get().then(s => s.forEach(d => d.ref.delete())).catch(() => {});
      DB.collection('orders').where('room', '==', String(target)).get().then(s => s.forEach(d => d.ref.delete())).catch(() => {});
      DB.collection('chat').where('room', '==', target).get().then(s => s.forEach(d => d.ref.delete())).catch(() => {});
      DB.collection('chat').where('room', '==', String(target)).get().then(s => s.forEach(d => d.ref.delete())).catch(() => {});
      DB.collection('alerts').where('room', '==', target).get().then(s => s.forEach(d => d.ref.delete())).catch(() => {});
      DB.collection('bookings').where('assignedRoom', '==', target).get().then(s => s.forEach(d => d.ref.delete())).catch(() => {});
    } catch (e) {
      console.warn('Lỗi xóa Firestore phòng ' + ma, e);
    }
  }

  // 5. Reset giỏ hàng và trạng thái đã đọc
  if (Number(G) === target) cart = {};
  if (Number(C) === target) C = null;
  if (S.seen && S.seen[ma]) delete S.seen[ma];
}

function checkOut(ma) {
  if (!guard()) return;
  const r = room(ma);
  const k = r.k;
  if (!k) return;

  const isDay = k.kieu === 'ngay';
  const unit = isDay ? 'ngày' : 'giờ';
  const dg = isDay ? (k.customGn || r.gn) : (k.customGg || r.gg);
  // Gợi ý số ngày/giờ thực tế dựa trên thời điểm Check-in nếu lớn hơn số dự kiến
  const elapsedUnits = k.checkinTime
    ? Math.max(1, Math.ceil((Date.now() - k.checkinTime) / (isDay ? 86400000 : 3600000)))
    : (k.sl || 1);
  const defaultSl = Math.max(k.sl || 1, elapsedUnits);

  // Toàn bộ đơn gọi món QR của khách trong kỳ lưu trú (cả đơn chờ giao & đơn đã giao) -> tự động gom vào bill
  const allQrOrders = ORD.filter(o =>
    Number(o.room) === Number(ma) && o.st !== 3 &&
    (!k.checkinTime || !o.t || o.t >= k.checkinTime)
  );
  const pendingOrders = allQrOrders.filter(o => !o.charged);
  const orderItems = [];
  pendingOrders.forEach(o => (o.items || []).forEach(it => {
    orderItems.push({ name: `${it.q} × ${it.n} (gọi món)`, price: it.q * it.p, time: o.t || Date.now() });
  }));
  const pendingOrderTotal = orderItems.reduce((s, it) => s + it.price, 0);
  const totalQrAmount = allQrOrders.reduce((s, o) => s + (o.tot || 0), 0);
  const chargedQrAmount = totalQrAmount - pendingOrderTotal;
  const serviceOnlyAmount = Math.max(0, (k.pp || 0) - chargedQrAmount);

  const calc = () => {
    const curSl = parseInt(document.getElementById('co_sl')?.value) || 0;
    const rawTp = curSl * dg;
    const discRate = (isDay && curSl >= 3) ? 0.15 : 0;
    const tp = Math.round(rawTp * (1 - discRate));
    const pp = (k.pp || 0) + pendingOrderTotal;
    const coc = k.coc || 0;
    const tong = tp + pp;
    const thucThu = Math.max(0, tong - coc);

    const el = document.getElementById('co_preview');
    if (el) {
      el.innerHTML = `
        <div style="line-height:1.6">
          <div style="display:flex;justify-content:space-between">
            <span>Tiền phòng (${curSl} ${unit} × ${money(dg)}${discRate ? ' · <span style="color:var(--ok)">Giảm 15%</span>' : ''}):</span>
            <b>${money(tp)}</b>
          </div>
          <div style="display:flex;justify-content:space-between">
            <span>Dịch vụ phát sinh (giặt ủi, thuê xe...):</span>
            <b>${money(serviceOnlyAmount)}</b>
          </div>
          <div style="display:flex;justify-content:space-between">
            <span>Đồ ăn / uống khách gọi qua QR${allQrOrders.length ? ` (${allQrOrders.length} đơn)` : ''}:</span>
            <b>${money(totalQrAmount)}</b>
          </div>
          ${coc > 0 ? `
          <div style="display:flex;justify-content:space-between;color:var(--ok)">
            <span>Tiền đã cọc trước:</span>
            <b>-${money(coc)}</b>
          </div>` : ''}
          <div style="display:flex;justify-content:space-between;border-top:1px dashed var(--bd);margin-top:6px;padding-top:6px;font-size:16px">
            <span>Thực thu cần thanh toán:</span>
            <b style="color:var(--bz)">${money(thucThu)}</b>
          </div>
        </div>
      `;
    }
  };

  modal(
    `🧾 Check-out & Thanh Toán Phòng ${ma}`,
    `
    <div style="background:color-mix(in srgb, var(--bd) 25%, transparent);padding:10px;border-radius:8px;margin-bottom:12px">
      👤 <b>${esc(k.ten)}</b> · 📞 ${esc(k.sdt)} ${k.cccd ? '· CCCD: ' + esc(k.cccd) : ''}<br>
      <span class="mut">Nhận phòng: ${fmtD(k.ngay)} ${k.gioVao ? '(' + esc(k.gioVao) + ')' : ''}</span>
    </div>
    <div style="display:grid;grid-template-columns:1fr 1fr;gap:10px">
      <div>
        <label>Số ${unit} thực tế ở
          <input id="co_sl" type="number" min="1" value="${defaultSl}" oninput="window._recalcCO()">
        </label>
      </div>
      <div>
        <label>Phương thức thanh toán
          <select id="co_pm">
            <option value="Tiền mặt">💵 Tiền mặt</option>
            <option value="Chuyển khoản QR">📱 Chuyển khoản VietQR</option>
            <option value="Thẻ tín dụng">💳 Quẹt thẻ POS</option>
          </select>
        </label>
      </div>
    </div>
    <div class="inv" id="co_preview"></div>
    `,
    () => {
      const slVal = parseInt(val('co_sl')) || 1;
      const pm = val('co_pm') || 'Tiền mặt';
      const discRate = (isDay && slVal >= 3) ? 0.15 : 0;
      const tp = Math.round(slVal * dg * (1 - discRate));
      const pp = (k.pp || 0) + pendingOrderTotal;
      const coc = k.coc || 0;
      const tong = tp + pp;
      const thucThu = Math.max(0, tong - coc);

      const code = ('HD' + Date.now().toString(36).slice(-4) + Math.random().toString(36).slice(2, 4)).toUpperCase();
      const inv = {
        code,
        t: Date.now(),
        ma,
        loai: r.loai,
        ten: k.ten,
        sdt: k.sdt,
        cccd: k.cccd || '',
        sl: slVal,
        kieu: k.kieu,
        tp,
        pp,
        coc,
        tong,
        thucThu,
        pm,
        u: cur.u,
        items: (k.items || []).concat(orderItems)
      };

      S.dt = mergeInvoices(S.dt, [inv]);
      try {
        localStorage.setItem('ks_invoices', JSON.stringify(S.dt));
      } catch (e) {}

      // Đồng bộ sang Firebase nếu có
      if (DB) {
        try {
          DB.collection('invoices').doc(code).set(inv).catch(e => console.error(e));
        } catch (e) {
          console.error(e);
        }
      }

      // Cập nhật trạng thái phòng -> Chuyển sang đang dọn
      r.tt = 3; // Đang dọn dẹp
      r.k = null;

      // Xóa và reset toàn bộ đơn đặt hàng và đoạn chat của phòng này khi check-out
      resetRoomDataOnCheckout(ma);

      save();
      render();

      // Mở modal in hóa đơn & thông báo
      setTimeout(() => inHoaDon(code), 250);
    },
    'Thanh toán & Xuất hóa đơn'
  );

  window._recalcCO = calc;
  setTimeout(calc, 50);
}

/* ---------- In Hóa Đơn Chuẩn Khách Sạn & VietQR ---------- */
function inHoaDon(code) {
  const inv = S.dt.find(x => x.code === code);
  if (!inv) {
    toast('Không tìm thấy hóa đơn ' + code);
    return;
  }

  const s = S.settings || DEFAULT_SETTINGS;
  const qrUrl = `https://img.vietqr.io/image/${s.bankName || 'MBBANK'}-${s.bankAccount || '0900000000'}-compact2.png?amount=${inv.thucThu}&addInfo=${encodeURIComponent(inv.code + ' ' + inv.ten)}`;

  const itemsList = (inv.items && inv.items.length)
    ? inv.items.map((it, idx) => `<tr><td>${idx + 1}</td><td>${esc(it.name)}</td><td style="text-align:right">${money(it.price)}</td></tr>`).join('')
    : `<tr><td colspan="3" class="mut" style="text-align:center">Không có dịch vụ phát sinh</td></tr>`;

  const billHTML = `
    <div class="invoice-box" id="print_area">
      <div class="invoice-header">
        <div>
          <b style="font-size:18px;color:#0f2b48">${esc(s.hotelName)}</b><br>
          <span style="font-size:12px;color:#555">📍 ${esc(s.hotelAddress)}</span><br>
          <span style="font-size:12px;color:#555">📞 Hotline: ${esc(s.hotline)}</span>
        </div>
        <div style="text-align:right">
          <b style="font-size:16px;color:var(--gold)">MÃ HĐ: ${esc(inv.code)}</b><br>
          <span style="font-size:12px;color:#666">Ngày: ${fmtT(inv.t)}</span>
        </div>
      </div>

      <div class="invoice-title">
        <h2>HÓA ĐƠN THANH TOÁN</h2>
        <span style="font-size:13px;color:#666">Dịch vụ lưu trú & ăn uống</span>
      </div>

      <div class="invoice-meta">
        <div>
          Khách hàng: <b>${esc(inv.ten)}</b><br>
          Số điện thoại: <b>${esc(inv.sdt)}</b><br>
          ${inv.cccd ? 'CCCD: ' + esc(inv.cccd) + '<br>' : ''}
        </div>
        <div style="text-align:right">
          Phòng: <b>${inv.ma} (${esc(inv.loai)})</b><br>
          Thời gian ở: <b>${inv.sl} ${inv.kieu === 'ngay' ? 'ngày' : 'giờ'}</b><br>
          Thu ngân: <b>${esc(inv.u)}</b>
        </div>
      </div>

      <table class="invoice-table">
        <thead>
          <tr>
            <th>#</th>
            <th>Diễn giải dịch vụ</th>
            <th style="text-align:right">Thành tiền</th>
          </tr>
        </thead>
        <tbody>
          <tr>
            <td>1</td>
            <td>Tiền phòng (${inv.sl} ${inv.kieu === 'ngay' ? 'ngày' : 'giờ'}${inv.kieu === 'ngay' && inv.sl >= 3 ? ' - đã giảm 15%' : ''})</td>
            <td style="text-align:right">${money(inv.tp)}</td>
          </tr>
          ${itemsList}
        </tbody>
      </table>

      <div class="invoice-total">
        <div>Tổng cộng chi phí: <b>${money(inv.tong)}</b></div>
        ${inv.coc > 0 ? `<div>Đã thanh toán trước (Cọc): <b>-${money(inv.coc)}</b></div>` : ''}
        <div style="font-size:17px;margin-top:4px">
          SỐ TIỀN THANH TOÁN: <b style="color:#0f2b48">${money(inv.thucThu)}</b>
        </div>
        <div style="font-size:12px;color:#666;margin-top:2px">
          Phương thức: ${esc(inv.pm || 'Tiền mặt')}
        </div>
      </div>

      <div style="display:flex;justify-content:space-between;align-items:center;border:1px dashed #ccc;padding:10px;border-radius:8px;margin-top:14px">
        <div>
          <b style="font-size:13px">Thanh toán chuyển khoản VietQR:</b><br>
          <span style="font-size:12px;color:#555">Ngân hàng: ${esc(s.bankName)} - STK: ${esc(s.bankAccount)}</span><br>
          <span style="font-size:12px;color:#555">Chủ TK: ${esc(s.bankOwner)}</span>
        </div>
        <div>
          <img src="${qrUrl}" alt="VietQR" style="height:90px;width:auto;border-radius:4px" onerror="this.style.display='none'">
        </div>
      </div>

      <div class="invoice-footer">
        <div>
          <b>Khách hàng</b><br>
          <small>(Ký và ghi rõ họ tên)</small>
        </div>
        <div>
          <b>Người lập phiếu</b><br>
          <small>${esc(inv.u)}</small>
        </div>
      </div>
    </div>
  `;

  modal(
    `Hóa đơn thanh toán - ${inv.code}`,
    `
    ${billHTML}
    <div style="text-align:center;margin-top:14px" class="no-print">
      <button class="bt pr" onclick="window.print()">🖨️ In hóa đơn này</button>
    </div>
    `,
    null,
    null,
    'Đóng'
  );
}

/* ---------- Ca làm việc của Nhân viên ---------- */
function toggleCa() {
  const o = S.ca.find(c => c.u === cur.u && c.ra == null);
  if (o) {
    o.ra = Date.now();
    toast(`Đã check-out ca làm. Bạn đã làm việc: ${dur(o.ra - o.vao)}`);
  } else {
    S.ca.push({ u: cur.u, vao: Date.now(), ra: null, note: '' });
    toast('Đã check-in ca làm! Chúc bạn một ca làm việc hiệu quả.');
  }
  save();
  render();
}

function caTable(list) {
  if (!list.length) return '<p class="mut">Chưa có dữ liệu ca làm nào.</p>';
  return `
    <div class="tb card">
      <table>
        <thead>
          <tr>
            <th>Tài khoản</th>
            <th>Vào ca</th>
            <th>Ra ca</th>
            <th>Thời gian làm</th>
            <th>Trạng thái</th>
          </tr>
        </thead>
        <tbody>
          ${list.slice().sort((a, b) => b.vao - a.vao).map(c => `
            <tr>
              <td><b>${esc(c.u)}</b></td>
              <td>${fmtT(c.vao)}</td>
              <td>${c.ra ? fmtT(c.ra) : '—'}</td>
              <td>${c.ra ? dur(c.ra - c.vao) : 'Đang trong ca'}</td>
              <td><span class="bd ${c.ra ? 's0' : 's1'}">${c.ra ? 'Đã kết thúc' : 'Đang làm'}</span></td>
            </tr>
          `).join('')}
        </tbody>
      </table>
    </div>
  `;
}

/* ---------- Quản lý Nhân viên ---------- */
function themNV() {
  if (!guardQL()) return;
  const u = val('nu');
  const p = val('np');
  const n = val('nn');
  if (!u || !p || !n) {
    toast('Vui lòng nhập đủ tên đăng nhập, mật khẩu và họ tên');
    return;
  }
  if (!/^[a-zA-Z0-9_.-]{3,24}$/.test(u)) {
    toast('Tên đăng nhập chỉ gồm chữ, số, dấu gạch dưới (3-24 ký tự)');
    return;
  }
  if (p.length < 4) {
    toast('Mật khẩu phải có ít nhất 4 ký tự');
    return;
  }
  if (S.users.some(x => x.u === u)) {
    toast('Tên đăng nhập đã tồn tại!');
    return;
  }
  S.users.push(sanitizeUserObj({ u, p, r: 'NV', n }));
  save();
  render();
  toast(`Đã tạo tài khoản nhân viên ${u} thành công!`);
}

function xoaNV(u) {
  if (!guardQL()) return;
  if (u === 'admin') {
    toast('Không thể xóa tài khoản Quản trị trưởng');
    return;
  }
  modal(
    'Xóa tài khoản nhân viên',
    `<p>Bạn có chắc chắn muốn xóa tài khoản <b>${esc(u)}</b>?</p>`,
    () => {
      S.users = S.users.filter(x => x.u !== u);
      try { localStorage.setItem(K, JSON.stringify(S)); } catch (e) {}
      if (DB) {
        try {
          DB.collection('system').doc('state').update({ users: S.users, updatedAt: Date.now() }).catch(() => save());
        } catch (e) {}
      } else {
        save();
      }
      render();
      toast('Đã xóa tài khoản ' + u);
    },
    'Xóa',
    'Hủy'
  );
}

function doiMatKhauNV(u) {
  if (!guardQL()) return;
  modal(
    `Đổi mật khẩu cho ${esc(u)}`,
    `<label>Mật khẩu mới (tối thiểu 4 ký tự)<input id="new_pw" type="password"></label>`,
    () => {
      const np = val('new_pw');
      if (!np || np.length < 4) {
        toast('Mật khẩu phải có ít nhất 4 ký tự');
        return false;
      }
      const user = S.users.find(x => x.u === u);
      if (user) {
        user.ph = hashPw(np);
        delete user.p;
        if (cur && cur.u === user.u) {
          try { sessionStorage.setItem('ks_sig', sessionSig(user)); } catch (e) {}
        }
        save();
        toast('Đã cập nhật mật khẩu mới cho ' + u);
      }
    },
    'Lưu mật khẩu'
  );
}

/* ---------- Quản lý Thực đơn (Menu & Dịch vụ) ---------- */
const DEFAULT_CAT_IMG = {
  drink: 'https://images.unsplash.com/photo-1544145945-f90425340c7e?auto=format&fit=crop&w=500&q=80',
  food: 'https://images.unsplash.com/photo-1546069901-ba9599a7e63c?auto=format&fit=crop&w=500&q=80',
  serv: 'https://images.unsplash.com/photo-1545173168-9f1947eebb7f?auto=format&fit=crop&w=500&q=80'
};

function themMon() {
  if (!guard()) return;
  modal(
    'Thêm Món / Dịch vụ Mới',
    `
    <label>Tên món / dịch vụ (*)<input id="mn_name" placeholder="Ví dụ: Nước ép dưa hấu"></label>
    <div style="display:grid;grid-template-columns:1fr 1fr;gap:10px">
      <div><label>Đơn vị giá (VND)<input id="mn_price" type="number" min="0" placeholder="40000"></label></div>
      <div><label>Biểu tượng emoji<input id="mn_ic" placeholder="🥤, 🍲, 🚴"></label></div>
    </div>
    <label>Phân loại
      <select id="mn_cat">
        <option value="drink">Đồ uống (Nước, cà phê, bia...)</option>
        <option value="food">Món ăn (Cơm, phở, mì...)</option>
        <option value="serv">Dịch vụ (Giặt ủi, xe, spa...)</option>
      </select>
    </label>
    <label>Link hình ảnh (tùy chọn - bỏ trống sẽ dùng ảnh mặc định theo nhóm)
      <input id="mn_img" placeholder="https://... hoặc images/ten-anh.jpg">
    </label>
    `,
    () => {
      const name = val('mn_name');
      const price = parseFloat(val('mn_price'));
      const ic = val('mn_ic') || '🍽️';
      const cat = val('mn_cat') || 'food';
      const img = val('mn_img') || DEFAULT_CAT_IMG[cat] || DEFAULT_CAT_IMG.food;

      if (!name || isNaN(price) || price < 0) {
        toast('Tên và đơn giá không hợp lệ');
        return false;
      }
      const id = 'm' + Date.now().toString(36).slice(-5);
      S.menu.push({ id, n: name, p: price, ic, cat, st: 1, img, fb: DEFAULT_CAT_IMG[cat] });
      save();
      render();
      toast(`Đã thêm món "${name}" vào thực đơn`);
    },
    'Thêm vào menu'
  );
}

function suaMon(id) {
  if (!guard()) return;
  const item = S.menu.find(m => m.id === id);
  if (!item) return;
  modal(
    `✏️ Chỉnh sửa: ${esc(item.n)}`,
    `
    <label>Tên món / dịch vụ (*)<input id="mn_name" value="${esc(item.n)}"></label>
    <div style="display:grid;grid-template-columns:1fr 1fr;gap:10px">
      <div><label>Đơn vị giá (VND)<input id="mn_price" type="number" min="0" value="${item.p}"></label></div>
      <div><label>Biểu tượng emoji<input id="mn_ic" value="${esc(item.ic || '🍽️')}"></label></div>
    </div>
    <label>Phân loại
      <select id="mn_cat">
        <option value="drink" ${item.cat === 'drink' ? 'selected' : ''}>Đồ uống (Nước, cà phê, bia...)</option>
        <option value="food" ${item.cat === 'food' ? 'selected' : ''}>Món ăn (Cơm, phở, mì...)</option>
        <option value="serv" ${item.cat === 'serv' ? 'selected' : ''}>Dịch vụ (Giặt ủi, xe, spa...)</option>
      </select>
    </label>
    <label>Link hình ảnh
      <input id="mn_img" value="${esc(item.img || '')}" placeholder="https://... hoặc images/ten-anh.jpg">
    </label>
    `,
    () => {
      const name = val('mn_name');
      const price = parseFloat(val('mn_price'));
      const ic = val('mn_ic') || '🍽️';
      const cat = val('mn_cat') || 'food';
      const img = val('mn_img') || DEFAULT_CAT_IMG[cat] || DEFAULT_CAT_IMG.food;
      if (!name || isNaN(price) || price < 0) {
        toast('Tên và đơn giá không hợp lệ');
        return false;
      }
      item.n = name;
      item.p = price;
      item.ic = ic;
      item.cat = cat;
      item.img = img;
      save();
      render();
      toast(`Đã cập nhật "${name}"`);
    },
    'Lưu thay đổi'
  );
}

function toggleMon(id) {
  if (!guard()) return;
  const item = S.menu.find(m => m.id === id);
  if (item) {
    item.st = item.st ? 0 : 1;
    save();
    render();
    toast(`${item.n}: ${item.st ? 'Còn hàng' : 'Hết hàng'}`);
  }
}

function xoaMon(id) {
  if (!guard()) return;
  modal(
    'Xóa món / dịch vụ',
    '<p>Bạn có chắc muốn xóa món này khỏi menu?</p>',
    () => {
      S.menu = S.menu.filter(m => m.id !== id);
      save();
      render();
      toast('Đã xóa món');
    },
    'Xóa',
    'Hủy'
  );
}

/* ---------- Cài đặt Khách Sạn ---------- */
function saveSettingsFromInputs(silent) {
  const curS = S.settings || DEFAULT_SETTINGS;
  const gasRaw = document.getElementById('st_gas_url') ? val('st_gas_url') : (curS.gasMailUrl || '');
  if (gasRaw && gasRaw.includes('script.google.com') && !gasRaw.includes('/exec')) {
    toast('⚠ Link Apps Script phải kết thúc bằng /exec (không phải /edit). Hãy chọn Triển khai -> Ứng dụng web!');
  }
  S.settings = {
    hotelName: document.getElementById('st_name') ? (val('st_name') || 'MY HOTEL RESORT') : curS.hotelName,
    hotelAddress: document.getElementById('st_addr') ? val('st_addr') : curS.hotelAddress,
    hotline: document.getElementById('st_hotline') ? val('st_hotline') : curS.hotline,
    email: document.getElementById('st_email') ? val('st_email') : curS.email,
    ownerEmail: document.getElementById('st_owner_email') ? val('st_owner_email') : (curS.ownerEmail || 'qbao308.01@gmail.com'),
    bankName: document.getElementById('st_bank') ? (val('st_bank') || 'MBBANK') : curS.bankName,
    bankAccount: document.getElementById('st_acc') ? val('st_acc') : curS.bankAccount,
    bankOwner: document.getElementById('st_owner') ? val('st_owner') : curS.bankOwner,
    ejsService: document.getElementById('st_ejs_service') ? val('st_ejs_service') : (curS.ejsService || ''),
    ejsTemplate: document.getElementById('st_ejs_template') ? val('st_ejs_template') : (curS.ejsTemplate || ''),
    ejsKey: document.getElementById('st_ejs_key') ? val('st_ejs_key') : (curS.ejsKey || ''),
    gasMailUrl: gasRaw
  };
  try {
    localStorage.setItem('ks_email_cfg', JSON.stringify({
      ownerEmail: S.settings.ownerEmail,
      gasMailUrl: S.settings.gasMailUrl,
      ejsService: S.settings.ejsService,
      ejsTemplate: S.settings.ejsTemplate,
      ejsKey: S.settings.ejsKey
    }));
  } catch (e) {}
  save();
  if (!silent) {
    toast('Đã lưu cấu hình khách sạn thành công!');
    render();
  }
}

function luuCaiDat() {
  if (!guardQL()) return;
  saveSettingsFromInputs(false);
}

function backupData() {
  if (!guardQL()) return;
  const fullPayload = Object.assign({}, S, {
    bookings: BK,
    orders: ORD,
    chat: CHAT,
    alerts: ALR,
    exportedAt: new Date().toISOString()
  });
  const dataStr = 'data:text/json;charset=utf-8,' + encodeURIComponent(JSON.stringify(fullPayload, null, 2));
  const a = document.createElement('a');
  a.setAttribute('href', dataStr);
  a.setAttribute('download', `hotel_backup_${new Date().toLocaleDateString('en-CA')}.json`);
  document.body.appendChild(a);
  a.click();
  a.remove();
  toast('Đã tải xuống file sao lưu dữ liệu toàn hệ thống!');
}

function restoreData(evt) {
  if (!guardQL()) return;
  const file = evt.target.files[0];
  if (!file) return;
  const reader = new FileReader();
  reader.onload = e => {
    try {
      const data = JSON.parse(e.target.result);
      if (data && Array.isArray(data.rooms) && Array.isArray(data.users)) {
        S = {
          rooms: data.rooms,
          users: data.users.map(sanitizeUserObj).filter(Boolean),
          ca: Array.isArray(data.ca) ? data.ca : [],
          dt: Array.isArray(data.dt) ? data.dt : [],
          menu: Array.isArray(data.menu) ? data.menu : DEFAULT_MENU,
          settings: sanitizeSettings(data.settings),
          seen: data.seen || {}
        };
        if (Array.isArray(data.bookings)) {
          BK = data.bookings;
          try { localStorage.setItem('ks_bookings', JSON.stringify(BK)); } catch (err) {}
        }
        if (Array.isArray(data.orders)) {
          ORD = data.orders;
          try { localStorage.setItem('ks_orders', JSON.stringify(ORD)); } catch (err) {}
        }
        if (Array.isArray(data.chat)) {
          CHAT = data.chat;
          try { localStorage.setItem('ks_chat', JSON.stringify(CHAT)); } catch (err) {}
        }
        if (Array.isArray(data.alerts)) {
          ALR = data.alerts;
          try { localStorage.setItem('ks_alerts', JSON.stringify(ALR)); } catch (err) {}
        }
        try { localStorage.setItem('ks_invoices', JSON.stringify(S.dt || [])); } catch (err) {}
        if (DB && Array.isArray(S.dt)) {
          S.dt.forEach(inv => {
            if (inv && inv.code) DB.collection('invoices').doc(inv.code).set(inv).catch(() => {});
          });
        }
        save();
        render();
        toast('Đã khôi phục toàn bộ dữ liệu thành công!');
      } else {
        toast('File sao lưu không hợp lệ');
      }
    } catch (err) {
      toast('Lỗi đọc file JSON: ' + err.message);
    }
  };
  reader.readAsText(file);
}

function resetDataDemo() {
  if (!guardQL()) return;
  modal(
    'Khôi phục dữ liệu gốc',
    '<p style="color:var(--bz)">⚠ Thao tác này sẽ đặt lại toàn bộ danh sách phòng, đơn đặt phòng, đơn gọi món, hóa đơn và tài khoản về trạng thái ban đầu!</p>',
    () => {
      localStorage.removeItem(K);
      localStorage.removeItem('ks_invoices');
      localStorage.removeItem('ks_bookings');
      localStorage.removeItem('ks_orders');
      localStorage.removeItem('ks_chat');
      localStorage.removeItem('ks_alerts');
      if (S) {
        S.dt = [];
        S.ca = [];
      }
      S = null;
      BK = [];
      ORD = [];
      CHAT = [];
      ALR = [];
      if (DB) {
        try {
          ['invoices', 'bookings', 'orders', 'chat', 'alerts'].forEach(col => {
            DB.collection(col).get().then(s => s.forEach(d => d.ref.delete())).catch(() => {});
          });
        } catch (e) {}
      }
      load();
      stateSynced = true;
      save();
      render();
      toast('Đã đặt lại toàn bộ dữ liệu mẫu ban đầu!');
    },
    'Đặt lại',
    'Hủy'
  );
}

/* ---------- Giao Diện Quản Trị ---------- */
const LOGO = '<svg width="34" height="34" viewBox="0 0 48 48" fill="none" stroke="#d4a343" stroke-width="2.2" stroke-linecap="round"><path d="M10 34V16l8-6 8 6v18M26 34V22l8 4v8M4 40c4-3 8-3 12 0s8 3 12 0 8-3 12 0"/><path d="M14 20h4M14 26h4"/></svg>';
const BRAND = `<a class="brand" href="index.html" title="Trở về trang chủ">${LOGO}<div><b>MY HOTEL</b><small>HOTEL &amp; RESORT</small></div></a>`;

function loginHTML() {
  return `
    <div class="lg">
      <div class="login card">
        <div style="border-radius:12px;overflow:hidden;margin:-10px -10px 16px;height:130px;position:relative">
          <img src="https://images.unsplash.com/photo-1566073771259-6a8506099945?auto=format&fit=crop&w=800&q=80"
               onerror="this.src='images/admin-bg.jpg'"
               alt="MY HOTEL Resort Lobby" style="width:100%;height:100%;object-fit:cover">
          <div style="position:absolute;inset:0;background:linear-gradient(180deg,rgba(7,23,40,0.25),rgba(7,23,40,0.88));display:flex;align-items:flex-end;padding:12px">
            <div style="display:flex;align-items:center;gap:10px">
              ${LOGO}
              <div>
                <b style="color:#fff;font-family:Georgia,serif;font-size:19px;letter-spacing:0.5px">MY HOTEL RESORT</b>
                <small style="display:block;color:var(--gold);font-size:11px;letter-spacing:1px">PORTAL QUẢN TRỊ</small>
              </div>
            </div>
          </div>
        </div>
        <p class="mut" style="text-align:center;margin-bottom:18px;color:#cbd5e1">Đăng nhập hệ thống điều hành &amp; lễ tân</p>
        <label>Tên đăng nhập
          <input id="lu" autocomplete="username" placeholder="Tên đăng nhập">
        </label>
        <label>Mật khẩu
          <input id="lp" type="password" autocomplete="current-password" placeholder="Mật khẩu" onkeydown="if(event.key==='Enter')login()">
        </label>
        <div class="err" id="le"></div>
        <button class="bt pr" style="width:100%;padding:11px;font-size:15px" onclick="login()">Đăng nhập hệ thống</button>
        <div style="text-align:center;margin-top:14px">
          <a href="index.html" style="font-size:13px;color:var(--gold);text-decoration:underline">← Về trang chủ khách hàng</a>
        </div>
      </div>
    </div>
  `;
}

function roomsHTML() {
  let L = S.rooms.filter(r => {
    const matchTT = F.tt === '' || r.tt == F.tt;
    const matchLoai = !F.loai || r.loai === F.loai;
    const matchTang = !F.tang || (F.tang == 1 ? (r.ma >= 1 && r.ma <= 10) : F.tang == 2 ? (r.ma >= 11 && r.ma <= 20) : (r.ma >= 21 && r.ma <= 25));
    const matchQ = !F.q || String(r.ma).includes(F.q) || (r.k && r.k.ten.toLowerCase().includes(F.q.toLowerCase())) || (r.k && r.k.sdt.includes(F.q));
    return matchTT && matchLoai && matchTang && matchQ;
  });

  if (F.sx === 'gia') L.sort((a, b) => a.gn - b.gn || a.ma - b.ma);
  else if (F.sx === 'tt') L.sort((a, b) => b.tt - a.tt || a.ma - b.ma);
  else L.sort((a, b) => a.ma - b.ma);

  const opt = (v, t, c) => `<option value="${v}" ${c == v ? 'selected' : ''}>${t}</option>`;

  // Thống kê nhanh phòng
  const count0 = S.rooms.filter(r => r.tt === 0).length;
  const count1 = S.rooms.filter(r => r.tt === 1).length;
  const count2 = S.rooms.filter(r => r.tt === 2).length;
  const count3 = S.rooms.filter(r => r.tt === 3).length;

  const f = `
    <div class="stats" style="margin-top:0">
      <div class="card" style="border-left:4px solid var(--gold);cursor:pointer;${F.tt === '' ? 'box-shadow:0 0 0 2px var(--gold)' : ''}" onclick="F.tt='';F.loai='';F.tang='';F.q='';render()">
        <small>🏨 Tất cả phòng</small><b>${S.rooms.length}</b>
      </div>
      <div class="card" style="border-left:4px solid var(--ok);cursor:pointer;${F.tt === '0' ? 'box-shadow:0 0 0 2px var(--ok)' : ''}" onclick="F.tt=F.tt==='0'?'':'0';render()">
        <small>🟢 Phòng trống</small><b>${count0}</b>
      </div>
      <div class="card" style="border-left:4px solid var(--wn);cursor:pointer;${F.tt === '1' ? 'box-shadow:0 0 0 2px var(--wn)' : ''}" onclick="F.tt=F.tt==='1'?'':'1';render()">
        <small>🟡 Đã đặt trước</small><b>${count1}</b>
      </div>
      <div class="card" style="border-left:4px solid var(--bz);cursor:pointer;${F.tt === '2' ? 'box-shadow:0 0 0 2px var(--bz)' : ''}" onclick="F.tt=F.tt==='2'?'':'2';render()">
        <small>🔴 Đang có khách</small><b>${count2}</b>
      </div>
      <div class="card" style="border-left:4px solid var(--purple);cursor:pointer;${F.tt === '3' ? 'box-shadow:0 0 0 2px var(--purple)' : ''}" onclick="F.tt=F.tt==='3'?'':'3';render()">
        <small>🟣 Cần dọn dẹp</small><b>${count3}</b>
      </div>
    </div>

    <div class="fl">
      <label>Tìm kiếm phòng / khách
        <input id="room_search_inp" placeholder="Số phòng, tên, SĐT..." value="${esc(F.q)}" oninput="F.q=this.value;render()">
      </label>
      <label>Trạng thái
        <select onchange="F.tt=this.value;render()">
          ${opt('', 'Tất cả trạng thái', F.tt)}
          ${opt(0, 'Trống (sẵn sàng)', F.tt)}
          ${opt(1, 'Đã đặt trước', F.tt)}
          ${opt(2, 'Đang ở', F.tt)}
          ${opt(3, 'Đang dọn dẹp', F.tt)}
        </select>
      </label>
      <label>Loại phòng
        <select onchange="F.loai=this.value;render()">
          ${opt('', 'Tất cả loại', F.loai)}
          ${opt('Thường', 'Thường', F.loai)}
          ${opt('VIP', 'VIP Suite', F.loai)}
        </select>
      </label>
      <label>Tầng
        <select onchange="F.tang=this.value;render()">
          ${opt('', 'Tất cả các tầng', F.tang)}
          ${opt('1', 'Tầng 1 (P.1 - 10)', F.tang)}
          ${opt('2', 'Tầng 2 (P.11 - 20)', F.tang)}
          ${opt('3', 'Tầng 3 (P.21 - 25)', F.tang)}
        </select>
      </label>
      <label>Sắp xếp
        <select onchange="F.sx=this.value;render()">
          ${opt('ma', 'Theo số phòng', F.sx)}
          ${opt('tt', 'Theo trạng thái', F.sx)}
          ${opt('gia', 'Theo giá phòng', F.sx)}
        </select>
      </label>
    </div>
  `;

  if (!L.length) return f + '<p class="mut" style="text-align:center;padding:30px">Không tìm thấy phòng nào phù hợp bộ lọc.</p>';

  return f + `
    <div class="grid">
      ${L.map(r => {
        const k = r.k;
        let actBtns = '';

        if (r.tt === 0) {
          actBtns = `
            <button class="bt pr sm" onclick="checkInNhanh(${r.ma})">Check-in</button>
            <button class="bt sm" onclick="datPhong(${r.ma})">Đặt trước</button>
          `;
        } else if (r.tt === 1) {
          actBtns = `
            <button class="bt pr sm" onclick="checkInNhanh(${r.ma})">Nhận phòng</button>
            <button class="bt sm" onclick="modal('Hủy đặt phòng','Hủy đặt phòng ${r.ma}?',()=>{room(${r.ma}).tt=0;room(${r.ma}).k=null;save();render();toast('Đã hủy đặt phòng')},'Hủy đặt')">Hủy</button>
          `;
        } else if (r.tt === 2) {
          actBtns = `
            <button class="bt sm" onclick="dichVu(${r.ma})" title="Thêm dịch vụ giặt ủi, thuê xe...">+ Dịch vụ</button>
            <button class="bt sm" onclick="chuyenPhong(${r.ma})" title="Đổi sang phòng trống khác">Chuyển P</button>
            <button class="bt pr sm" onclick="checkOut(${r.ma})">Check-out</button>
          `;
        } else if (r.tt === 3) {
          actBtns = `
            <button class="bt success sm" onclick="doiTrangThaiDon(${r.ma},0)">✓ Dọn xong</button>
          `;
        }

        const roomImg = r.loai === 'VIP'
          ? 'https://images.unsplash.com/photo-1582719478250-c89cae4dc85b?auto=format&fit=crop&w=500&q=75'
          : 'https://images.unsplash.com/photo-1618773928121-c32242e63f39?auto=format&fit=crop&w=500&q=75';
        const fallbackRoomImg = r.loai === 'VIP' ? 'images/phong-vip.jpg' : 'images/phong-thuong.jpg';

        return `
          <div class="card r${r.tt}" style="padding:0;overflow:hidden">
            <div style="position:relative;height:105px;overflow:hidden">
              <img src="${roomImg}" onerror="this.src='${fallbackRoomImg}'" alt="Phòng ${r.ma}" style="width:100%;height:100%;object-fit:cover">
              <div style="position:absolute;inset:0;background:linear-gradient(180deg,rgba(0,0,0,0.2),rgba(0,0,0,0.75))"></div>
              <div style="position:absolute;top:8px;left:10px;right:10px;display:flex;justify-content:space-between;align-items:center">
                <b style="color:#fff;text-shadow:0 1px 4px rgba(0,0,0,0.9);font-size:16px">Phòng ${r.ma}</b>
                <span class="bd ${TT_CLASS[r.tt]}">${TT[r.tt]}</span>
              </div>
              <div style="position:absolute;bottom:6px;left:10px;color:#fff;font-size:12px;text-shadow:0 1px 3px rgba(0,0,0,0.9)">
                ${r.loai === 'VIP' ? '👑 VIP Suite' : '🛏️ Thường'} · ${money(r.gn)}/ngày
              </div>
            </div>
            <div style="padding:12px">
              ${k ? (() => {
                const roomQrOrders = r.tt === 2 ? ORD.filter(o =>
                  Number(o.room) === Number(r.ma) && o.st !== 3 &&
                  (!k.checkinTime || !o.t || o.t >= k.checkinTime)
                ) : [];
                const qrTot = roomQrOrders.reduce((s, o) => s + (o.tot || 0), 0);
                const chargedQr = roomQrOrders.filter(o => o.charged).reduce((s, o) => s + (o.tot || 0), 0);
                const servTot = Math.max(0, (k.pp || 0) - chargedQr);
                return `
                <div class="gi">
                  👤 <b>${esc(k.ten)}</b> · ${esc(k.sdt)}<br>
                  🕒 Nhận: ${fmtD(k.ngay)} (${k.sl} ${k.kieu === 'ngay' ? 'ngày' : 'giờ'})
                  ${servTot ? `<br>🧺 Dịch vụ: <b>${money(servTot)}</b>` : ''}
                  ${qrTot ? `<br>🍽️ Gọi món QR: <b>${money(qrTot)}</b>` : ''}
                  ${k.coc ? `<br>💵 Cọc: <b>${money(k.coc)}</b>` : ''}
                </div>
              `})() : (r.tt === 3 ? '<div class="gi" style="color:var(--purple)">🧹 Đang dọn dẹp vệ sinh phòng</div>' : '<div class="gi" style="opacity:0.6">Phòng trống sẵn sàng đón khách</div>')}
              <div class="act">
                ${actBtns}
                <a href="#phong-${r.ma}-${getRoomQrToken(r)}" target="_blank" class="bt sm" title="Xem giao diện khách quét QR phòng này">QR</a>
              </div>
            </div>
          </div>
        `;
      }).join('')}
    </div>
  `;
}

function setReportMode(m) {
  R.m = m;
  const today = new Date().toLocaleDateString('en-CA');
  if (m === 'day') R.v = today;
  else if (m === 'month') R.v = today.slice(0, 7);
  else if (m === 'year') R.v = today.slice(0, 4);
  else R.v = '';
  render();
}

async function syncDoanhThuCloud() {
  load();
  if (!DB) {
    render();
    toast('✅ Đã làm mới doanh thu từ bộ nhớ trình duyệt!');
    return;
  }
  try {
    const [invSnap, stateDoc] = await Promise.all([
      DB.collection('invoices').get().catch(() => null),
      DB.collection('system').doc('state').get().catch(() => null)
    ]);
    const cloudInv = invSnap && invSnap.docs ? invSnap.docs.map(d => d.data()) : [];
    const stateInv = stateDoc && stateDoc.exists && stateDoc.data() && Array.isArray(stateDoc.data().dt)
      ? stateDoc.data().dt
      : [];
    S.dt = mergeInvoices(S.dt, cloudInv, stateInv);
    const cloudCodes = new Set(cloudInv.map(x => x && x.code).filter(Boolean));
    S.dt.forEach(inv => {
      if (inv && inv.code && !cloudCodes.has(inv.code)) {
        DB.collection('invoices').doc(inv.code).set(inv).catch(() => {});
      }
    });
    stateSynced = true;
    save();
    render();
    toast(`✅ Đã đồng bộ doanh thu thành công (${S.dt.length} hóa đơn)!`);
  } catch (e) {
    render();
    toast('⚠ Không thể kết nối đám mây, đang hiển thị dữ liệu cục bộ.');
  }
}

function doanhThuHTML() {
  if (!Array.isArray(S.dt)) S.dt = [];
  const inp = R.m === 'day' ? 'type="date"' : R.m === 'month' ? 'type="month"' : 'type="number" min="2020" max="2035"';
  const L = S.dt.filter(d => {
    const s = new Date(d.t).toLocaleDateString('en-CA');
    return R.m === 'all' || !R.v || (R.m === 'day' ? s === R.v : R.m === 'month' ? s.slice(0, 7) === R.v : s.slice(0, 4) === R.v);
  }).sort((a, b) => b.t - a.t);

  const sum = k => L.reduce((t, d) => t + (d[k] || 0), 0);
  const totalTong = sum('tong');
  const totalTP = sum('tp');
  const totalPP = sum('pp');
  const totalThucThu = sum('thucThu') || totalTong;

  // Dữ liệu biểu đồ cột 7 ngày gần nhất
  const chartDays = [];
  for (let i = 6; i >= 0; i--) {
    const d = new Date();
    d.setDate(d.getDate() - i);
    const dayStr = d.toLocaleDateString('en-CA');
    const daySum = S.dt.filter(x => new Date(x.t).toLocaleDateString('en-CA') === dayStr)
      .reduce((t, x) => t + (x.thucThu || x.tong || 0), 0);
    chartDays.push({ label: d.toLocaleDateString('vi-VN', { day: '2-digit', month: '2-digit' }), val: daySum });
  }
  const maxDayVal = Math.max(...chartDays.map(x => x.val), 1000000);

  const o = (v, t) => `<option value="${v}" ${R.m === v ? 'selected' : ''}>${t}</option>`;

  return `
    <div class="fl">
      <label>Xem báo cáo theo
        <select onchange="setReportMode(this.value)">
          ${o('all', 'Toàn bộ thời gian')}
          ${o('day', 'Theo ngày cụ thể')}
          ${o('month', 'Theo tháng')}
          ${o('year', 'Theo năm')}
        </select>
      </label>
      ${R.m === 'all' ? '' : `<label>Chọn thời gian<input ${inp} value="${R.v}" onchange="R.v=this.value;render()"></label>`}
      <div style="margin-left:auto;display:flex;gap:8px;flex-wrap:wrap">
        <button class="bt" onclick="syncDoanhThuCloud()" title="Đồng bộ hóa đơn hai chiều với Firebase">🔄 Đồng bộ dữ liệu</button>
        <button class="bt pr" onclick="exportCSV()">📥 Xuất Excel (CSV)</button>
        <button class="bt" onclick="window.print()">🖨️ In báo cáo</button>
      </div>
    </div>

    <div class="stats">
      <div class="card">
        <small>Tổng số hóa đơn</small><b>${L.length}</b>
      </div>
      <div class="card">
        <small>Tiền phòng</small><b>${money(totalTP)}</b>
      </div>
      <div class="card">
        <small>Phụ phí dịch vụ</small><b>${money(totalPP)}</b>
      </div>
      <div class="card" style="border-left:4px solid var(--gold)">
        <small>Tổng thực thu</small><b style="color:var(--gold)">${money(totalThucThu)}</b>
      </div>
    </div>

    <!-- Biểu đồ doanh thu 7 ngày -->
    <div class="card" style="margin-bottom:16px">
      <h3 style="font-size:16px;margin:0 0 10px">📊 Doanh thu 7 ngày gần nhất</h3>
      <div class="chart-bar-container">
        ${chartDays.map(cd => {
          const pct = Math.round((cd.val / maxDayVal) * 100);
          return `
            <div class="chart-col">
              <span class="chart-bar-val">${cd.val > 0 ? (Math.round(cd.val / 1000) + 'k') : ''}</span>
              <div class="chart-bar" style="height:${Math.max(pct, 4)}%" title="${cd.label}: ${money(cd.val)}"></div>
              <span class="chart-bar-lbl">${cd.label}</span>
            </div>
          `;
        }).join('')}
      </div>
    </div>

    <h3 style="margin-top:20px">Danh sách hóa đơn chi tiết (${L.length})</h3>
    ${L.length ? `
      <div class="tb card">
        <table>
          <thead>
            <tr>
              <th>Mã HĐ</th>
              <th>Thời gian</th>
              <th>Phòng</th>
              <th>Khách hàng</th>
              <th>Tiền phòng</th>
              <th>Phụ phí</th>
              <th>Thực thu</th>
              <th>Hình thức</th>
              <th>Thu ngân</th>
              <th>Thao tác</th>
            </tr>
          </thead>
          <tbody>
            ${L.map(d => `
              <tr>
                <td><b>${esc(d.code)}</b></td>
                <td>${fmtT(d.t)}</td>
                <td>Phòng ${d.ma} (${esc(d.loai)})</td>
                <td>${esc(d.ten)}</td>
                <td>${money(d.tp)}</td>
                <td>${money(d.pp)}</td>
                <td><b style="color:var(--gold)">${money(d.thucThu || d.tong)}</b></td>
                <td>${esc(d.pm || 'Tiền mặt')}</td>
                <td>${esc(d.u)}</td>
                <td>
                  <button class="bt sm" onclick="inHoaDon('${d.code}')">Xem / In HĐ</button>
                </td>
              </tr>
            `).join('')}
          </tbody>
        </table>
      </div>
    ` : '<p class="mut">Không có hóa đơn nào trong khoảng thời gian đã chọn.</p>'}
  `;
}

function exportCSV() {
  if (!guardQL()) return;
  if (!S.dt.length) {
    toast('Chưa có hóa đơn nào để xuất dữ liệu');
    return;
  }
  let csv = '\uFEFFMã HĐ,Thời gian,Phòng,Loại phòng,Khách hàng,SĐT,Tiền phòng,Phụ phí,Tổng cộng,Hình thức,Thu ngân\n';
  S.dt.forEach(d => {
    csv += `"${d.code}","${fmtT(d.t)}","${d.ma}","${d.loai}","${d.ten}","${d.sdt || ''}",${d.tp},${d.pp},${d.thucThu || d.tong},"${d.pm || ''}","${d.u}"\n`;
  });
  const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `Danh_Sach_Hoa_Don_${new Date().toLocaleDateString('en-CA')}.csv`;
  document.body.appendChild(a);
  a.click();
  a.remove();
  toast('Đã xuất file CSV thành công!');
}

function caHTML() {
  const o = S.ca.find(c => c.u === cur.u && c.ra == null);
  return `
    <div class="card" style="margin-bottom:16px">
      <h3>Ca làm việc của bạn (${esc(cur.n)})</h3>
      <p style="font-size:15px">
        ${o ? `🟢 Đang trong ca từ lúc: <b>${fmtT(o.vao)}</b> (Đã làm: <b>${dur(Date.now() - o.vao)}</b>)` : '⚪ Bạn hiện chưa vào ca làm.'}
      </p>
      <button class="bt pr" onclick="toggleCa()">
        ${o ? '🛑 Check-out kết thúc ca làm' : '▶️ Check-in bắt đầu ca làm'}
      </button>
    </div>
    <h3>Lịch sử các ca làm của bạn</h3>
    ${caTable(S.ca.filter(c => c.u === cur.u))}
  `;
}

function nvHTML() {
  return `
    <div class="card" style="margin-bottom:16px">
      <h3>➕ Thêm tài khoản nhân viên mới</h3>
      <div class="fl">
        <label>Tên đăng nhập<input id="nu" placeholder="Ví dụ: nhanvien2"></label>
        <label>Mật khẩu<input id="np" type="password" placeholder="Mật khẩu"></label>
        <label>Họ và tên<input id="nn" placeholder="Ví dụ: Trần Thị B"></label>
      </div>
      <button class="bt pr" onclick="themNV()">Tạo tài khoản</button>
    </div>

    <h3>Danh sách nhân sự khách sạn</h3>
    <div class="tb card">
      <table>
        <thead>
          <tr>
            <th>Tài khoản</th>
            <th>Họ và tên</th>
            <th>Vai trò</th>
            <th>Thao tác</th>
          </tr>
        </thead>
        <tbody>
          ${S.users.map(u => `
            <tr>
              <td><b>${esc(u.u)}</b></td>
              <td>${esc(u.n)}</td>
              <td><span class="bd ${u.r === 'QL' ? 's0' : 's-info'}">${u.r === 'QL' ? 'Quản lý' : 'Nhân viên'}</span></td>
              <td>
                <button class="bt sm" onclick="doiMatKhauNV('${escJs(u.u)}')">Đổi MK</button>
                ${u.u !== 'admin' && u.u !== cur.u ? `<button class="bt danger sm" onclick="xoaNV('${escJs(u.u)}')">Xóa</button>` : ''}
              </td>
            </tr>
          `).join('')}
        </tbody>
      </table>
    </div>
  `;
}

function menuTabHTML() {
  return `
    <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:14px">
      <h3 style="margin:0">🍽️ Quản lý Thực Đơn &amp; Dịch Vụ Khách Sạn</h3>
      <button class="bt pr" onclick="themMon()">➕ Thêm món / dịch vụ mới</button>
    </div>

    <div class="tb card">
      <table>
        <thead>
          <tr>
            <th>Hình ảnh</th>
            <th>Tên món / dịch vụ</th>
            <th>Phân loại</th>
            <th>Đơn giá</th>
            <th>Trạng thái</th>
            <th>Thao tác</th>
          </tr>
        </thead>
        <tbody>
          ${S.menu.map(m => `
            <tr>
              <td style="width:60px;padding:6px 10px">
                <div style="width:50px;height:50px;border-radius:10px;overflow:hidden;background:var(--bd);display:flex;align-items:center;justify-content:center;box-shadow:0 2px 6px rgba(0,0,0,0.12)">
                  <img src="${m.img || ('images/' + m.id + '.jpg')}" onerror="this.onerror=null;this.src='${m.fb || ('images/' + m.id + '.jpg')}'" alt="" style="width:100%;height:100%;object-fit:cover">
                </div>
              </td>
              <td><b>${esc(m.n)}</b></td>
              <td>${m.cat === 'drink' ? 'Đồ uống' : m.cat === 'food' ? 'Món ăn' : 'Dịch vụ'}</td>
              <td><b>${money(m.p)}</b></td>
              <td>
                <span class="bd ${m.st ? 's0' : 's2'}">${m.st ? 'Còn phục vụ' : 'Tạm hết'}</span>
              </td>
              <td>
                <button class="bt sm" onclick="suaMon('${escJs(m.id)}')">✏️ Sửa</button>
                <button class="bt sm" onclick="toggleMon('${escJs(m.id)}')">${m.st ? 'Khóa' : 'Mở lại'}</button>
                <button class="bt danger sm" onclick="xoaMon('${escJs(m.id)}')">Xóa</button>
              </td>
            </tr>
          `).join('')}
        </tbody>
      </table>
    </div>
  `;
}

function settingsTabHTML() {
  const s = S.settings || DEFAULT_SETTINGS;
  return `
    <div class="card" style="margin-bottom:16px;max-width:800px">
      <h3>⚙️ Cài Đặt Thông Tin Khách Sạn &amp; Thanh Toán</h3>
      <div class="fl">
        <label>Tên khách sạn / Resort<input id="st_name" value="${esc(s.hotelName)}"></label>
        <label>Hotline lễ tân<input id="st_hotline" value="${esc(s.hotline)}"></label>
      </div>
      <div class="fl">
        <label>Địa chỉ khách sạn<input id="st_addr" value="${esc(s.hotelAddress)}"></label>
        <label>Email hỗ trợ hiển thị trên web<input id="st_email" value="${esc(s.email)}"></label>
      </div>
      <div class="fl">
        <label style="flex:1">📩 Email gốc của bạn (Tự động nhận thông báo &amp; làm email gửi xác nhận khi đơn đặt phòng được duyệt)<input id="st_owner_email" placeholder="qbao308.01@gmail.com" value="${esc(s.ownerEmail || 'qbao308.01@gmail.com')}"></label>
      </div>

      <h4 style="margin:16px 0 6px;color:var(--gold)">Cấu hình VietQR Chuyển Khoản Tự Động</h4>
      <div class="fl">
        <label>Mã ngân hàng (VietQR)<input id="st_bank" placeholder="MBBANK, VCB, TCB, ACB..." value="${esc(s.bankName)}"></label>
        <label>Số tài khoản thụ hưởng<input id="st_acc" placeholder="Số tài khoản" value="${esc(s.bankAccount)}"></label>
        <label>Tên chủ tài khoản<input id="st_owner" placeholder="NGUYEN VAN A" value="${esc(s.bankOwner)}"></label>
      </div>

      <h4 style="margin:16px 0 6px;color:var(--gold)">📧 Gửi Email Xác Nhận Đặt Phòng Tự Động (Auto 100%)</h4>
      <p class="mut" style="margin:0 0 8px;font-size:13px">
        <b>Cách 1 (Khuyên dùng - Nhanh nhất bằng Google Apps Script):</b> Dán Web App URL của Google Apps Script vào ô bên dưới để tự động gửi email từ chính Gmail của bạn tới bất kỳ email khách hàng nào.<br>
        <button type="button" class="bt sm" style="margin-top:4px" onclick="huongDanGAS()">📖 Xem mã &amp; Hướng dẫn tạo link Google Apps Script (1 phút)</button>
      </p>
      <div class="fl">
        <label style="flex:1">Google Apps Script Web App URL (Auto gửi qua Gmail)<input id="st_gas_url" placeholder="https://script.google.com/macros/s/.../exec" value="${esc(s.gasMailUrl || '')}"></label>
      </div>

      <p class="mut" style="margin:10px 0 8px;font-size:13px">
        <b>Cách 2 (EmailJS):</b> Tạo tài khoản tại <a href="https://www.emailjs.com" target="_blank" rel="noopener">emailjs.com</a> → thêm Email Service (Gmail) → tạo Email Template với biến:
        <code>{{to_email}}</code>, <code>{{to_name}}</code>, <code>{{hotel_name}}</code>, <code>{{room_type}}</code>, <code>{{room_number}}</code>, <code>{{checkin_date}}</code>, <code>{{nights}}</code>, <code>{{hotline}}</code>, <code>{{booking_id}}</code>, <code>{{staff_name}}</code>, <code>{{message}}</code>.
        Ô "To Email" trong template đặt là <code>{{to_email}}</code>.
      </p>
      <div class="fl">
        <label>Service ID<input id="st_ejs_service" placeholder="service_xxxxxxx" value="${esc(s.ejsService || '')}"></label>
        <label>Template ID<input id="st_ejs_template" placeholder="template_xxxxxxx" value="${esc(s.ejsTemplate || '')}"></label>
        <label>Public Key<input id="st_ejs_key" placeholder="xxxxxxxxxxxxxxx" value="${esc(s.ejsKey || '')}"></label>
      </div>
      <p class="mut" style="font-size:12.5px;margin:0 0 10px;line-height:1.55">
        Trạng thái gửi mail đi cho khách: ${
          (s.gasMailUrl && s.gasMailUrl.includes('/exec'))
            ? '<b style="color:var(--ok)">✅ Đã bật Gửi Tự Động 100% tới mọi khách hàng (Google Apps Script)</b>'
            : (s.ejsService && s.ejsTemplate && s.ejsKey)
              ? '<b style="color:var(--ok)">✅ Đã bật Gửi Tự Động 100% tới mọi khách hàng (EmailJS)</b>'
              : '<b style="color:var(--wn)">⚠ Chưa điền link Google Apps Script hoặc mã EmailJS — Để gửi mail ĐI tự động tới hộp thư bất kỳ của khách hàng, vui lòng tạo link Apps Script (Cách 1 ở trên, miễn phí 1 phút). Nếu chưa điền, khi duyệt đơn hệ thống sẽ mở sẵn Gmail Web để bạn bấm gửi trong 1 chạm!</b>'
        }
      </p>
      <div style="display:flex;gap:10px;flex-wrap:wrap">
        <button class="bt pr" onclick="luuCaiDat()">💾 Lưu Cài Đặt</button>
        <button type="button" class="bt" onclick="testAndActivateEmail()">📨 Lưu &amp; Gửi Email Thử Nghiệm Ngay</button>
        <button type="button" class="bt sm" onclick="activateFormSubmitDirect()">🔓 Kích hoạt nhận thông báo FormSubmit</button>
      </div>
    </div>

    <div class="card" style="max-width:800px">
      <h3>💾 Sao Lưu &amp; Khôi Phục Dữ Liệu</h3>
      <p class="mut">Tải về toàn bộ cơ sở dữ liệu phòng, hóa đơn, thực đơn để lưu trữ dự phòng hoặc chuyển máy.</p>
      <div style="display:flex;gap:10px;flex-wrap:wrap">
        <button class="bt" onclick="backupData()">📤 Tải file sao lưu (JSON)</button>
        <label class="bt" style="cursor:pointer;margin:0">
          📥 Khôi phục từ file JSON
          <input type="file" accept=".json" style="display:none" onchange="restoreData(event)">
        </label>
        <button class="bt danger" onclick="resetDataDemo()">⚠ Khôi phục dữ liệu demo gốc</button>
      </div>
    </div>
  `;
}

function render() {
  const app = document.getElementById('app');
  if (!app) return;

  const activeEl = document.activeElement;
  const focusId = activeEl && activeEl.id ? activeEl.id : null;
  const selStart = activeEl && typeof activeEl.selectionStart === 'number' ? activeEl.selectionStart : null;
  const selEnd = activeEl && typeof activeEl.selectionEnd === 'number' ? activeEl.selectionEnd : null;

  if (G) {
    app.innerHTML = guestHTML();
    paintMsgs();
    return;
  }

  if (!cur) {
    app.innerHTML = loginHTML();
    return;
  }

  ensureChatTimer();
  purgeExpiredAndCheckedOutChats();

  const unhandledBookings = BK.filter(b => !b.st).length;
  const activeOrders = ORD.filter(o => o.st < 2).length;
  const unreadCount = unreadN();

  const tabs = [
    ['ph', 'Phòng'],
    ['od', 'Gọi món', activeOrders],
    ['bk', 'Đặt online', unhandledBookings],
    ['ch', 'Chat', unreadCount],
    ['mn', 'Thực đơn'],
    ['qr', 'QR phòng']
  ];

  if (cur.r === 'NV') {
    tabs.push(['ca', 'Ca làm']);
  } else {
    tabs.push(['dt', 'Doanh thu'], ['lc', 'Lịch sử ca'], ['nv', 'Nhân viên'], ['st', 'Cài đặt']);
  }

  if (!tabs.some(t => t[0] === tab)) tab = 'ph';

  const body =
    tab === 'ph' ? roomsHTML() :
    tab === 'od' ? ordersHTML() :
    tab === 'bk' ? bookingsHTML() :
    tab === 'ch' ? chatTabHTML() :
    tab === 'mn' ? menuTabHTML() :
    tab === 'qr' ? qrHTML() :
    tab === 'ca' ? caHTML() :
    tab === 'dt' ? doanhThuHTML() :
    tab === 'lc' ? '<h3>Lịch sử toàn bộ ca làm việc</h3>' + caTable(S.ca) :
    tab === 'nv' ? nvHTML() : settingsTabHTML();

  const navH = '<nav>' + tabs.map(t =>
    `<button class="${t[0] === tab ? 'on' : ''}" onclick="tab='${t[0]}';render()">
      ${t[1]} ${t[2] ? `<span class="badge-count">${t[2]}</span>` : ''}
    </button>`
  ).join('') + '</nav>';

  const currentTheme = document.documentElement.getAttribute('data-theme') === 'dark' ? 'dark' : 'light';

  app.innerHTML = `
    <header>
      <div class="hd">
        ${BRAND}
        ${navH}
        <span class="sp"></span>
        <button class="bt icon-btn sm" onclick="toggleTheme()" title="Chuyển chế độ Sáng / Tối">
          ${currentTheme === 'dark' ? '☀️ Sáng' : '🌙 Tối'}
        </button>
        <span class="mut" style="font-size:13px">
          ${esc(cur.n)} (<b>${cur.r === 'QL' ? 'Quản lý' : 'Nhân viên'}</b>)
        </span>
        ${cur.r === 'NV' ? `<span class="bd ${inCa() ? 's0' : 's1'}">${inCa() ? 'Đang trong ca' : 'Chưa vào ca'}</span>` : ''}
        <button class="bt sm" onclick="logout()">Đăng xuất</button>
      </div>
      ${alertBar()}
    </header>
    ${DB ? '' : '<div style="background:rgba(212,163,67,0.15);padding:6px 18px;font-size:12px;color:var(--tx);text-align:center">💡 Đang chạy chế độ lưu trữ trình duyệt (LocalStorage). Kết nối Firebase ở <code>config.js</code> nếu muốn đồng bộ tức thời giữa nhiều thiết bị.</div>'}
    <main>${body}</main>
  `;

  paintMsgs();

  if (focusId) {
    const nextEl = document.getElementById(focusId);
    if (nextEl) {
      nextEl.focus();
      try {
        if (selStart != null && selEnd != null && typeof nextEl.setSelectionRange === 'function') {
          nextEl.setSelectionRange(selStart, selEnd);
        }
      } catch (e) {}
    }
  }
}

/* ==========================================================================
   Gọi Món, Đặt Phòng Online, Chat & Báo Khẩn Cấp
   ========================================================================== */

const BASE = location.href.split('#')[0];
const ST = ['Chờ xác nhận', 'Đang chuẩn bị', 'Đã phục vụ', 'Đã hủy'];
const SC = ['s1', 's3', 's0', 's2'];

const newId = p => {
  try {
    if (window.crypto && window.crypto.getRandomValues) {
      const arr = new Uint8Array(5);
      window.crypto.getRandomValues(arr);
      const hex = Array.from(arr, b => b.toString(16).padStart(2, '0')).join('');
      return p + Date.now().toString(36).slice(-4) + hex;
    }
  } catch (e) {}
  return p + Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
};
const unread = r => CHAT.some(m => m.room === r && m.from === 'khach' && m.t > ((S.seen || {})[r] || 0));
const unreadN = () => [...new Set(CHAT.map(m => m.room))].filter(unread).length;

function seen(r) {
  S.seen = S.seen || {};
  S.seen[r] = Date.now();
  save();
}

let G_TOKEN = '';
function getRoomQrToken(r) {
  if (!r) return '';
  if (r.k && r.k.sdt) {
    const digits = String(r.k.sdt).replace(/\D/g, '');
    if (digits.length >= 4) return digits.slice(-4);
  }
  return 'mh' + (r.ma * 73 + 19).toString(36);
}

function isGuestRoomVerified(r) {
  if (!r || r.tt !== 2) return false;
  if (cur) return true; // Nhân viên/Quản lý đang đăng nhập trên cùng trình duyệt
  const expected = getRoomQrToken(r);
  if (G_TOKEN && G_TOKEN === expected) {
    try { sessionStorage.setItem('ks_qr_auth_' + r.ma, expected); } catch (e) {}
    return true;
  }
  try {
    if (sessionStorage.getItem('ks_qr_auth_' + r.ma) === expected) return true;
  } catch (e) {}
  return false;
}

function verifyGuestRoomPin(ma) {
  const r = room(ma);
  if (!r) return;
  const pin = val('qr_pin_inp').replace(/\D/g, '');
  const expected = getRoomQrToken(r);
  if (pin && (pin === expected || (r.k && String(r.k.sdt || '').replace(/\D/g, '').slice(-4) === pin))) {
    G_TOKEN = expected;
    try { sessionStorage.setItem('ks_qr_auth_' + r.ma, expected); } catch (e) {}
    toast('✅ Xác thực phòng thành công!');
    render();
  } else {
    toast('❌ 4 số cuối SĐT đăng ký phòng không khớp!');
  }
}

function readHash() {
  const m = /^#phong-(\d+)(?:-([a-zA-Z0-9]+))?$/.exec(location.hash);
  G = m && room(+m[1]) ? +m[1] : null;
  G_TOKEN = m && m[2] ? m[2] : '';
}

function refresh() {
  const a = document.activeElement;
  if (a && a.id === 'ci') paintMsgs();
  else render();
}

/* --- Khởi tạo kết nối Firebase và Fallback --- */
async function initDB() {
  try {
    if (window.FIREBASE_CONFIG && window.firebase) {
      if (!firebase.apps.length) {
        firebase.initializeApp(FIREBASE_CONFIG);
      }
      DB = firebase.firestore();
    }
  } catch (e) {
    console.warn('Firebase init warning:', e);
    DB = null;
  }

  // Luôn nạp dữ liệu từ localStorage để không bao giờ bị rỗng
  try {
    ORD = JSON.parse(localStorage.getItem('ks_orders') || '[]');
    CHAT = JSON.parse(localStorage.getItem('ks_chat') || '[]');
    ALR = JSON.parse(localStorage.getItem('ks_alerts') || '[]');
    BK = JSON.parse(localStorage.getItem('ks_bookings') || '[]');
    const localInv = JSON.parse(localStorage.getItem('ks_invoices') || '[]');
    if (S && Array.isArray(localInv) && localInv.length) {
      S.dt = mergeInvoices(S.dt, localInv);
    }
  } catch (e) {}

  if (!DB) {
    stateSynced = true;
    render();
    return;
  }

  const sub = (col, fn) => {
    try {
      DB.collection(col).onSnapshot(s => {
        const arr = s.docs.map(d => d.data());
        fn(arr);
        refresh();
      }, err => console.warn('Snapshot error:', col, err));
    } catch (e) {
      console.warn('Sub error:', col, e);
    }
  };

  let ordInit = false, bkInit = false, chatInit = false;
  const ding = () => {
    try {
      const c = new (window.AudioContext || window.webkitAudioContext)();
      const o = c.createOscillator();
      const g = c.createGain();
      o.frequency.value = 660;
      g.gain.value = 0.15;
      o.connect(g);
      g.connect(c.destination);
      o.start();
      setTimeout(() => { o.stop(); c.close(); }, 180);
    } catch (e) {}
  };

  sub('orders', a => {
    if (ordInit && !G && cur && a.length > ORD.length) {
      ding();
      toast('🍽️ Có đơn gọi món QR mới từ khách hàng!');
    }
    ordInit = true;
    ORD = a;
    localStorage.setItem('ks_orders', JSON.stringify(a));
  });
  sub('bookings', a => {
    if (bkInit && !G && cur && a.length > BK.length) {
      ding();
      toast('📅 Có yêu cầu đặt phòng trực tuyến mới!');
    }
    bkInit = true;
    BK = a;
    localStorage.setItem('ks_bookings', JSON.stringify(a));
  });
  sub('chat', a => {
    const prevIds = new Set(CHAT.map(x => x.id));
    if (chatInit && !G && cur && a.length > CHAT.length) {
      const newest = a.find(x => !prevIds.has(x.id)) || a[a.length - 1];
      if (newest && newest.from === 'khach') {
        ding();
        const label = Number(newest.room) === 0 ? '👩‍💼 Khách CSKH Website 24/7' : `Phòng ${newest.room}`;
        toast(`💬 Tin nhắn mới từ ${label}: "${newest.text.slice(0, 45)}..."`);
        if (C == null) C = Number(newest.room);
      }
    }
    chatInit = true;
    CHAT = a;
    localStorage.setItem('ks_chat', JSON.stringify(a));
  });
  sub('alerts', a => {
    if (alrInit && !G && cur) {
      const old = new Set(ALR.map(x => x.id));
      if (a.some(x => x.st === 0 && !old.has(x.id))) beep();
    }
    alrInit = true;
    ALR = a;
    localStorage.setItem('ks_alerts', JSON.stringify(a));
  });

  let invInit = false;
  sub('invoices', a => {
    if (!S) return;
    const cloudCodes = new Set((a || []).map(x => x && x.code).filter(Boolean));
    S.dt = mergeInvoices(S.dt, a);
    // Đẩy bù các hóa đơn chỉ mới có ở local lên collection invoices của Firestore
    if (!invInit) {
      invInit = true;
      S.dt.forEach(inv => {
        if (inv && inv.code && !cloudCodes.has(inv.code)) {
          DB.collection('invoices').doc(inv.code).set(inv).catch(() => {});
        }
      });
    }
    try {
      localStorage.setItem('ks_invoices', JSON.stringify(S.dt));
      localStorage.setItem(K, JSON.stringify(S));
    } catch (e) {}
  });

  // Đồng bộ thời gian thực trạng thái Phòng, Thực đơn, Cài đặt, Hóa đơn cho nhiều thiết bị truy cập cùng lúc
  try {
    DB.collection('system').doc('state').onSnapshot(doc => {
      stateSynced = true;
      if (!doc.exists) {
        if (cur || (S && S.dt && S.dt.length)) save();
        return;
      }
      const d = doc.data();
      if (!d) return;
      if (Array.isArray(d.rooms) && d.rooms.length) S.rooms = d.rooms;
      if (Array.isArray(d.users) && d.users.length) {
        // Hợp nhất danh sách tài khoản từ Firestore và LocalStorage (luôn băm mật khẩu)
        const map = new Map();
        (S.users || []).forEach(u => {
          const su = sanitizeUserObj(u);
          if (su) map.set(su.u, su);
        });
        d.users.forEach(u => {
          const su = sanitizeUserObj(u);
          if (su) map.set(su.u, su);
        });
        S.users = Array.from(map.values());
        if (!S.users.some(x => x.u === 'admin')) {
          S.users.unshift(sanitizeUserObj({ u: 'admin', p: 'admin123', r: 'QL', n: 'Quản lý' }));
        }
      } else if (S.users && S.users.length) {
        // Nếu trên Firestore chưa có trường users -> đẩy danh sách hiện tại lên
        save();
      }
      if (Array.isArray(d.menu) && d.menu.length) {
        S.menu = d.menu;
        S.menu.forEach(m => {
          const def = DEFAULT_MENU.find(x => x.id === m.id);
          if (def && (!m.img || OUTDATED_MENU_IMGS.some(x => m.img.includes(x)))) m.img = def.img;
        });
      }
      if (d.settings) S.settings = sanitizeSettings(d.settings);
      if (Array.isArray(d.ca)) S.ca = mergeShifts(S.ca, d.ca);
      if (Array.isArray(d.dt)) {
        const beforeLen = (S.dt || []).length;
        S.dt = mergeInvoices(S.dt, d.dt);
        // Nếu máy local đang có nhiều hóa đơn hơn bản state trên mây -> đẩy bản hợp nhất lên lại mây
        if (S.dt.length > d.dt.length && S.dt.length >= beforeLen) {
          pushSystemState();
        }
      }
      try {
        localStorage.setItem('ks_invoices', JSON.stringify(S.dt || []));
        localStorage.setItem(K, JSON.stringify(S));
      } catch (e) {}
      refresh();
    }, err => {
      stateSynced = true;
      console.warn('System state snapshot warning:', err);
    });
  } catch (e) {
    stateSynced = true;
  }

  render();
}

function put(col, o) {
  // Cập nhật mảng local & localStorage
  const L = col === 'orders' ? ORD : col === 'chat' ? CHAT : col === 'alerts' ? ALR : BK;
  const i = L.findIndex(x => x.id === o.id);
  if (i < 0) L.push(o);
  else L[i] = o;

  try {
    localStorage.setItem('ks_' + col, JSON.stringify(L));
  } catch (e) {}

  // Đẩy lên Firebase nếu có
  if (DB) {
    try {
      DB.collection(col).doc(o.id).set(o).catch(e => {
        console.warn('DB set warning:', e);
      });
    } catch (e) {
      console.warn('DB put catch:', e);
    }
  }

  refresh();
}

/* --- Xử lý Đặt Phòng Online từ Khách Hàng --- */
function xoaBooking(id) {
  if (!guard()) return;
  BK = BK.filter(x => x.id !== id);
  try { localStorage.setItem('ks_bookings', JSON.stringify(BK)); } catch (e) {}
  if (DB && id) {
    try { DB.collection('bookings').doc(String(id)).delete().catch(() => {}); } catch (e) {}
  }
  toast('🗑️ Đã xóa đơn đặt phòng');
  render();
}

function xoaHetBookingDaXuLy() {
  if (!guard()) return;
  const doneList = BK.filter(b => b.st === 1 || b.st === 2);
  if (!doneList.length) {
    toast('Không có đơn đã xử lý nào để xóa');
    return;
  }
  const doneIds = doneList.map(b => b.id);
  BK = BK.filter(b => !b.st);
  try { localStorage.setItem('ks_bookings', JSON.stringify(BK)); } catch (e) {}
  if (DB) {
    doneIds.forEach(id => {
      if (id) DB.collection('bookings').doc(String(id)).delete().catch(() => {});
    });
  }
  toast(`🗑️ Đã dọn sạch ${doneIds.length} đơn đặt phòng cũ!`);
  render();
}

function danhDauDaLienHe(id) {
  if (!guard()) return;
  const b = BK.find(x => x.id === id);
  if (!b) return;
  const nb = Object.assign({}, b, { contacted: true, contactedBy: cur.n, emailStatus: 'sending' });
  put('bookings', nb);
  toast('📞 Đã đánh dấu Đã liên hệ khách — bạn vẫn có thể bấm Xếp phòng ngay khi khách chốt!');
  sendBookingConfirmEmail(nb);
}

function bookingsHTML() {
  const L = BK.slice().sort((a, b) => (a.st || 0) - (b.st || 0) || (b.t || 0) - (a.t || 0));
  if (!L.length) return '<p class="mut" style="text-align:center;padding:30px">Chưa có yêu cầu đặt phòng trực tuyến nào từ khách hàng.</p>';
  const hasDone = L.some(b => b.st === 1 || b.st === 2);

  return `
    <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:12px;flex-wrap:wrap;gap:8px">
      <h3 style="margin:0">Danh sách yêu cầu đặt phòng trực tuyến (${L.length})</h3>
      ${hasDone ? `<button class="bt danger sm" onclick="xoaHetBookingDaXuLy()">🗑️ Dọn sạch các đơn đã xếp phòng / đã hủy</button>` : ''}
    </div>
    <div class="grid">
      ${L.map(b => {
        const est = calcBookingEstAmount(b);
        const roomLabel = Array.isArray(b.assignedRooms) && b.assignedRooms.length
          ? b.assignedRooms.map(x => 'P.' + x).join(', ')
          : (b.assignedRoom ? 'Phòng ' + b.assignedRoom : '');
        return `
        <div class="card" style="border-left:4px solid ${b.st === 1 ? 'var(--ok)' : b.st === 2 ? 'var(--bz)' : 'var(--wn)'}">
          <div class="top">
            <b>${esc(b.ten)}</b>
            <span class="bd ${b.st === 1 ? 's0' : b.st === 2 ? 's2' : 's1'}">
              ${b.st === 1 ? 'Đã xếp phòng' : b.st === 2 ? 'Đã hủy' : (b.contacted ? '📞 Đã liên hệ · Chờ xếp phòng' : 'Mới - Chờ xử lý')}
            </span>
          </div>
          <div class="gi">
            📞 <b><a href="tel:${esc(b.sdt)}">${esc(b.sdt)}</a></b><br>
            ✉️ <b>${esc(b.email || 'Chưa có email')}</b><br>
            ${b.emailStatus ? `<span class="mut">Email: ${b.emailStatus === 'sent' ? '<b style="color:var(--ok)">✅ Đã gửi xác nhận</b>' : b.emailStatus === 'need_activate' ? '<b style="color:var(--wn)">⚠ Cần bấm Activate Form trong Gmail (hoặc bấm Gửi lại)</b>' : b.emailStatus === 'failed' ? '<b style="color:var(--bz)">❌ Gửi thất bại — kiểm tra cấu hình</b>' : b.emailStatus === 'sending' || b.emailStatus === 'pending' ? '⏳ Đang gửi xác nhận' : b.emailStatus === 'manual' ? '✉️ Đã mở bảng gửi Gmail Web' : 'Chưa gửi'}</span><br>` : ''}
            Loại phòng: <b>${esc(b.loai)}</b>${b.soPhong && b.soPhong > 1 ? ` (<b>${b.soPhong} phòng</b>)` : ''}<br>
            ${b.branch ? `Chi nhánh: <b>${esc(b.branch)}</b><br>` : ''}
            Nhận phòng: <b>${fmtD(b.ngay)}</b>${b.kieu === 'gio' && b.gioVao ? ' lúc ' + esc(b.gioVao) : ''} (${bkDur(b)})<br>
            ${b.khach ? `Khách: ${esc(b.khach)}<br>` : ''}
            ${b.payMode ? `Thanh toán: <b>${(b.payMode === 'deposit_30' || String(b.payMode).includes('VietQR')) ? `💳 Cọc 30% VietQR (${money(est.deposit)})` : '🏨 Thanh toán tại quầy'}</b><br>` : ''}
            Tạm tính: <b style="color:var(--gold)">${money(est.total)}</b>${est.extraFee ? ` <small>(gồm phụ thu giường phụ ${money(est.extraFee)})</small>` : ''}<br>
            ${b.note ? `📝 Ghi chú: <i>${esc(b.note)}</i><br>` : ''}
            <span class="mut">Gửi lúc: ${fmtT(b.t)}</span>
          </div>
          <div class="act">
            ${!b.st ? `
              <button class="bt pr sm" onclick="xepPhongTuBooking('${escJs(b.id)}')">Xếp phòng ngay</button>
              ${!b.contacted ? `<button class="bt sm" onclick="danhDauDaLienHe('${escJs(b.id)}')">📞 Đã liên hệ</button>` : ''}
              <button class="bt sm" onclick="guiLaiEmail('${escJs(b.id)}')">📧 Gửi mail</button>
              <button class="bt sm" onclick="doiBK('${escJs(b.id)}', 2)">✕ Hủy đơn</button>
              <button class="bt danger sm" onclick="xoaBooking('${escJs(b.id)}')">🗑️ Xóa</button>
            ` : `
              ${roomLabel ? `<span class="mut">Đã xếp: <b>${esc(roomLabel)}</b></span>` : ''}
              ${b.st === 1 ? `<button class="bt sm" onclick="guiLaiEmail('${escJs(b.id)}')">📧 ${b.emailStatus === 'sent' ? 'Gửi lại mail' : 'Gửi mail'}</button>` : ''}
              <button class="bt danger sm" onclick="xoaBooking('${escJs(b.id)}')">🗑️ Xóa đơn</button>
            `}
          </div>
        </div>
      `;
      }).join('')}
    </div>
  `;
}

function doiBK(id, st) {
  if (!guard()) return;
  const b = BK.find(x => x.id === id);
  if (b) {
    const nb = Object.assign({}, b, { st, by: cur.n });
    if (st === 1) {
      nb.approved = true;
      nb.emailStatus = 'sending';
    }
    put('bookings', nb);
    toast(st === 1 ? 'Đã duyệt đơn — đang tự động gửi email xác nhận' : 'Đã hủy yêu cầu đặt phòng');
    if (st === 1) sendBookingConfirmEmail(nb);
  }
}

/* --- Gửi email xác nhận khi lễ tân duyệt đơn --- */
function outboundEmailConfigured() {
  const s = (S && S.settings) || {};
  const hasGas = !!(s.gasMailUrl && s.gasMailUrl.startsWith('https://script.google.com/') && s.gasMailUrl.includes('/exec'));
  const hasEjs = !!(s.ejsService && s.ejsTemplate && s.ejsKey);
  return hasGas || hasEjs;
}

function emailConfigured() {
  return outboundEmailConfigured();
}

function activateFormSubmitDirect() {
  const s = (S && S.settings) || DEFAULT_SETTINGS;
  const ownerMail = (val('st_owner_email') || s.ownerEmail || 'qbao308.01@gmail.com').trim();
  const f = document.createElement('form');
  f.method = 'POST';
  f.action = 'https://formsubmit.co/' + encodeURIComponent(ownerMail);
  f.target = '_blank';
  const fields = {
    _subject: '[MY HOTEL] Kích hoạt nhận thông báo đặt phòng tự động',
    'Hệ thống': 'MY HOTEL RESORT',
    'Email nhận thông báo': ownerMail,
    'Hướng dẫn': 'Sau khi hoàn tất bước xác nhận trên trang này, hãy mở hộp thư Gmail của bạn và bấm nút Activate Form!'
  };
  Object.keys(fields).forEach(k => {
    const inp = document.createElement('input');
    inp.type = 'hidden';
    inp.name = k;
    inp.value = fields[k];
    f.appendChild(inp);
  });
  document.body.appendChild(f);
  f.submit();
  f.remove();
  toast('🔓 Đã mở trang kích hoạt FormSubmit ở tab mới! Sau khi gửi xong, hãy mở Gmail bấm Activate Form.');
}

function huongDanGAS() {
  const ownerMail = ((S && S.settings && S.settings.ownerEmail) || 'qbao308.01@gmail.com').trim();
  const code = `// 1. Bấm nút "Chạy" (Run) hàm kichHoatQuyenGuiMail này 1 lần để cấp quyền gửi Gmail
function kichHoatQuyenGuiMail() {
  MailApp.sendEmail("${ownerMail}", "[MY HOTEL] Đã cấp quyền gửi mail tự động!", "Kết nối Gmail với hệ thống MY HOTEL thành công 100%!");
}

// 2. Hàm nhận lệnh từ Website MY HOTEL để gửi mail đi cho bất kỳ khách hàng nào
function doPost(e) {
  try {
    var d = JSON.parse(e.postData.contents);
    var opts = {
      to: String(d.to || "").trim(),
      subject: d.subject || "[MY HOTEL] Thông báo đặt phòng",
      body: d.body || ""
    };
    if (d.cc && String(d.cc).trim()) opts.cc = String(d.cc).trim();
    if (d.html && String(d.html).trim()) opts.htmlBody = d.html;
    if (d.replyTo && String(d.replyTo).trim()) opts.replyTo = String(d.replyTo).trim();
    MailApp.sendEmail(opts);
    return ContentService.createTextOutput(JSON.stringify({ ok: true })).setMimeType(ContentService.MimeType.JSON);
  } catch (err) {
    return ContentService.createTextOutput(JSON.stringify({ ok: false, error: String(err) })).setMimeType(ContentService.MimeType.JSON);
  }
}`;
  modal(
    '🚀 Bật Gửi Mail Đi Tự Động 100% Tới Mọi Khách Hàng (Miễn phí 1 phút)',
    `
    <p class="mut" style="margin:0 0 8px;font-size:13px;line-height:1.5">
      💡 Vì website chạy tĩnh trên GitHub Pages (không có máy chủ SMTP riêng), bạn chỉ cần gắn đoạn mã 15 dòng dưới đây vào <b>Google Apps Script</b> để Gmail của bạn (<code>${esc(ownerMail)}</code>) tự động gửi thư xác nhận sang trọng tới <b>bất kỳ email nào của khách hàng</b>:
    </p>
    <ol style="padding-left:18px;font-size:13.5px;line-height:1.65;margin:0 0 8px">
      <li>Mở <a href="https://script.google.com/home/start" target="_blank" rel="noopener" style="color:var(--gold);font-weight:700">script.google.com</a> → Bấm <b>Dự án mới (New project)</b>.</li>
      <li>Xóa hết mã cũ, dán đoạn mã bên dưới vào và bấm biểu tượng 💾 <b>Lưu</b>:</li>
    </ol>
    <textarea id="gas_code_box" rows="10" readonly style="font-family:monospace;font-size:12px">${esc(code)}</textarea>
    <div style="margin:6px 0 10px">
      <button type="button" class="bt pr sm" onclick="navigator.clipboard.writeText(document.getElementById('gas_code_box').value);toast('📋 Đã sao chép mã Apps Script!')">📋 Sao chép đoạn mã chuẩn</button>
    </div>
    <ol start="3" style="padding-left:18px;font-size:13.5px;line-height:1.65;margin:0">
      <li>Trên thanh công cụ Apps Script, chọn hàm <code>kichHoatQuyenGuiMail</code> rồi bấm <b>Chạy (Run)</b> → Bấm <i>Xem lại quyền (Review permissions) → Chọn Gmail của bạn → Nâng cao (Advanced) → Đi tới dự án → Cho phép (Allow)</i>.</li>
      <li>Bấm nút xanh <b>Triển khai (Deploy)</b> ở góc phải trên → <b>Tùy chọn triển khai mới (New deployment)</b>.</li>
      <li>Bấm biểu tượng bánh răng ⚙️ chọn loại: <b>Ứng dụng web (Web app)</b> → Ô <i>Ai có quyền truy cập (Who has access)</i> bắt buộc chọn <b>Bất kỳ ai (Anyone)</b> → Bấm <b>Triển khai</b>.</li>
      <li>Copy đường link kết thúc bằng chữ <code>/exec</code> dán vào ô <b>Google Apps Script Web App URL</b> trong tab <b>Cài đặt</b> (hoặc gửi link đó vào khung chat này để mình gắn cứng vào code cho mọi máy đều chạy!).</li>
    </ol>
    `,
    null,
    null,
    'Đã hiểu'
  );
}

function setBookingEmailStatus(id, emailStatus) {
  const b = BK.find(x => x.id === id);
  if (b) put('bookings', Object.assign({}, b, { emailStatus }));
}

function calcBookingEstAmount(b) {
  const isHour = b.kieu === 'gio';
  const isVip = (b.loai || '').toUpperCase().includes('VIP');
  const rate = isHour ? (isVip ? 120000 : 60000) : (isVip ? 600000 : 300000);
  const qty = (isHour ? b.gio : b.dem) || 1;
  const roomsCnt = Math.max(1, Number(b.soPhong) || 1);
  const hasExtraBed = !isVip && String(b.khach || '').includes('3-4');
  const extraFeePerRoom = hasExtraBed ? (isHour ? 30000 : 100000) * qty : 0;
  const extraFee = extraFeePerRoom * roomsCnt;
  const disc = (!isHour && qty >= 3) ? 0.15 : 0;
  const rawTotal = (rate * qty * roomsCnt) + extraFee;
  const total = Math.round(rawTotal * (1 - disc));
  const isDeposit = b.payMode === 'deposit_30' || String(b.payMode || '').includes('VietQR');
  const deposit = isDeposit ? Math.round(total * 0.3) : 0;
  const depositPerRoom = isDeposit ? Math.round(deposit / roomsCnt) : 0;
  return { rate, qty, roomsCnt, extraFee, extraFeePerRoom, disc, total, deposit, depositPerRoom };
}

function getPublicRoomServiceBaseUrl() {
  if (location.protocol === 'http:' || location.protocol === 'https:') {
    const cleanPath = location.pathname
      .replace(/\/admin\/?(index\.html)?$/i, '/quantri.html')
      .replace(/\/index\.html$/i, '/quantri.html');
    const finalPath = cleanPath.endsWith('.html')
      ? cleanPath
      : (cleanPath.replace(/\/+$/, '') + '/quantri.html');
    return location.origin + finalPath;
  }
  return 'https://wuocbao.github.io/quan_ly-ksan/quantri.html';
}

function qrEmailTableHTML(url) {
  if (typeof qrcode !== 'function') {
    const fallbackImg = `https://quickchart.io/qr?size=220&margin=2&text=${encodeURIComponent(url)}`;
    return `<img src="${esc(fallbackImg)}" width="180" height="180" alt="QR Code" style="display:block;margin:0 auto">`;
  }
  try {
    const q = qrcode(0, 'L');
    q.addData(url);
    q.make();
    const n = q.getModuleCount();
    const cell = n > 37 ? 4 : 5;
    const totalPx = n * cell;

    // Hàng định hình cột kiêm viền trắng phía trên (giúp Gmail hiển thị chuẩn kích thước từng ô vuông mà không dùng thẻ <img>)
    let topRow = '';
    for (let c = 0; c < n; c++) {
      topRow += `<td width="${cell}" style="width:${cell}px;height:${cell}px;padding:0"></td>`;
    }

    let rowsHtml = `<tr style="height:${cell}px">${topRow}</tr>`;
    for (let r = 0; r < n; r++) {
      let rowCells = '';
      let c = 0;
      while (c < n) {
        const dark = q.isDark(r, c);
        let span = 1;
        while (c + span < n && q.isDark(r, c + span) === dark) {
          span++;
        }
        const sp = span > 1 ? ` colspan="${span}"` : '';
        if (dark) {
          rowCells += `<td${sp} bgcolor="#000000" style="height:${cell}px;padding:0;background:#000000"></td>`;
        } else {
          rowCells += `<td${sp} style="height:${cell}px;padding:0"></td>`;
        }
        c += span;
      }
      rowsHtml += `<tr style="height:${cell}px">${rowCells}</tr>`;
    }

    return `
      <div style="display:inline-block;padding:12px;background:#ffffff;border:2px solid #cbd5e1;border-radius:10px;margin:6px auto">
        <table width="${totalPx}" cellpadding="0" cellspacing="0" border="0" bgcolor="#ffffff" style="width:${totalPx}px;border-collapse:collapse;border-spacing:0;table-layout:fixed;margin:0 auto;background:#ffffff;font-size:0;line-height:0">
          <tbody>${rowsHtml}</tbody>
        </table>
      </div>
    `;
  } catch (e) {
    const fallbackImg = `https://quickchart.io/qr?size=220&margin=2&text=${encodeURIComponent(url)}`;
    return `<img src="${esc(fallbackImg)}" width="180" height="180" alt="QR Code" style="display:block;margin:0 auto">`;
  }
}

function getBookingQrRooms(b) {
  if (!b) return [];
  const baseUrl = getPublicRoomServiceBaseUrl();
  const rawNums = Array.isArray(b.assignedRooms) && b.assignedRooms.length
    ? b.assignedRooms
    : (b.assignedRoom ? [b.assignedRoom] : []);
  const phoneDigits = String(b.sdt || '').replace(/\D/g, '');
  return rawNums.map(ma => {
    const num = Number(ma);
    const r = S && Array.isArray(S.rooms) ? room(num) : null;
    const pin = (r && r.k && r.k.sdt)
      ? getRoomQrToken(r)
      : (phoneDigits.length >= 4 ? phoneDigits.slice(-4) : ('mh' + (num * 73 + 19).toString(36)));
    const menuUrl = `${baseUrl}#phong-${num}-${pin}`;
    const qrImgUrl = `https://quickchart.io/qr?size=240&margin=2&text=${encodeURIComponent(menuUrl)}`;
    return {
      ma: num,
      loai: r ? r.loai : (b.loai || 'Thường'),
      pin,
      menuUrl,
      qrImgUrl
    };
  });
}

function bookingEmailText(b) {
  const s = S.settings || DEFAULT_SETTINGS;
  const est = calcBookingEstAmount(b);
  const qrRooms = getBookingQrRooms(b);
  const roomStr = qrRooms.length
    ? qrRooms.map(q => `Phòng ${q.ma}`).join(', ')
    : (b.assignedRoom ? `Phòng ${b.assignedRoom}` : '');
  const qrTextBlock = qrRooms.length
    ? `\n🍽️ MÃ QR & LINK GỌI ĐỒ ĂN TẬN PHÒNG (Sử dụng ngay sau khi Check-in):\n` +
      qrRooms.map(q =>
        `• Phòng ${q.ma} (${q.loai} · Mã PIN: ${q.pin}):\n` +
        `  - Link mở thực đơn gọi món & chat Lễ tân: ${q.menuUrl}\n` +
        `  - Hình ảnh Mã QR phòng: ${q.qrImgUrl}`
      ).join('\n') + '\n'
    : `\n🍽️ TIỆN ÍCH GỌI MÓN QR: Ngay sau khi xếp phòng và Check-in, Quý khách có thể quét mã QR đặt tại phòng để gọi đồ ăn, thức uống và chat với lễ tân 24/7.\n`;

  return `Kính gửi Quý khách ${b.ten},

${s.hotelName || 'MY HOTEL'} xin xác nhận đơn đặt phòng trực tuyến của Quý khách đã được DUYỆT.

• Mã đơn đặt phòng: ${b.id}
• Họ và tên khách: ${b.ten} (${b.sdt})${b.branch ? `\n• Chi nhánh: ${b.branch}` : ''}
• Loại phòng: ${b.loai || '—'}${est.roomsCnt > 1 ? ` (${est.roomsCnt} phòng)` : ''}${roomStr ? `\n• Số phòng đã xếp: ${roomStr}` : ''}
• Ngày nhận phòng: ${fmtD(b.ngay)} (${b.kieu === 'gio' ? 'lúc ' + (b.gioVao || '14:00') : 'từ 14:00'})
• Hình thức thuê: ${b.kieu === 'gio' ? 'Theo giờ' : 'Theo ngày'} – ${bkDur(b)}
• Tạm tính tiền phòng: ${money(est.total)}${est.disc ? ' (Đã giảm 15% ưu đãi từ 3 đêm)' : ''}
${qrTextBlock}
Khi đến nhận phòng, Quý khách vui lòng mang theo CCCD/Hộ chiếu.

Mọi thắc mắc xin liên hệ hotline ${s.hotline || ''}${s.email ? ' hoặc email ' + s.email : ''}.
Địa chỉ: ${s.hotelAddress || ''}

Trân trọng,
${cur ? cur.n : 'Lễ tân'} – ${s.hotelName || 'MY HOTEL'}`;
}

function bookingEmailHTML(b) {
  const s = S.settings || DEFAULT_SETTINGS;
  const est = calcBookingEstAmount(b);
  const qrRooms = getBookingQrRooms(b);
  const roomStr = qrRooms.length
    ? qrRooms.map(q => `Phòng ${q.ma}`).join(', ')
    : (b.assignedRoom ? `Phòng ${esc(b.assignedRoom)}` : 'Sẽ thông báo khi Check-in');

  const qrSectionHTML = qrRooms.length ? `
    <div style="margin:18px 0;padding:16px;background:#f8fafc;border:2px dashed #d4a343;border-radius:12px;text-align:center">
      <div style="font-size:15px;font-weight:bold;color:#0f2b48;margin-bottom:4px">MÃ QR GỌI ĐỒ ĂN &amp; DỊCH VỤ TẠI PHÒNG</div>
      <div style="font-size:12.5px;color:#475569;margin-bottom:12px">Quét mã QR dưới đây bằng camera điện thoại (hoặc bấm nút mở thực đơn) sau khi Check-in để gọi đồ ăn, nước uống nóng sốt lên tận phòng &amp; chat Lễ tân 24/7</div>
      ${qrRooms.map((q, idx) => `
        <div style="background:#ffffff;border:1px solid #e2e8f0;border-radius:10px;padding:14px;margin:10px auto;max-width:280px">
          <div style="font-weight:bold;color:#b88b30;font-size:15px;margin-bottom:6px">PHÒNG ${q.ma} (${esc(q.loai)})</div>
          ${idx < 2 ? qrEmailTableHTML(q.menuUrl) : ''}
          <div style="font-size:12px;color:#64748b;margin:8px 0 10px">Mã PIN xác thực phòng: <b style="color:#0f2b48;letter-spacing:1px">${esc(q.pin)}</b></div>
          <a href="${esc(q.menuUrl)}" target="_blank" rel="noopener" style="display:inline-block;padding:10px 18px;background:#d4a343;color:#1b1405;text-decoration:none;font-weight:bold;border-radius:8px;font-size:13px">▸ Mở Menu Gọi Đồ Ăn Phòng ${q.ma}</a>
        </div>
      `).join('')}
      <div style="font-size:11.5px;color:#64748b;margin-top:6px">* Lưu ý: Thực đơn gọi món qua QR sẽ tự động mở khóa ngay khi Quý khách hoàn tất thủ tục nhận phòng (Check-in) tại quầy lễ tân.</div>
    </div>
  ` : `
    <div style="margin:16px 0;padding:12px 14px;background:#fffbeb;border:1px solid #fde68a;border-radius:10px;font-size:13px;color:#92400e">
      <b>Tiện ích gọi đồ ăn qua QR tại phòng:</b> Mã QR gọi món riêng của phòng sẽ được gửi ngay khi lễ tân xếp số phòng cụ thể (hoặc Quý khách quét trực tiếp mã QR đặt tại bàn trong phòng sau khi Check-in).
    </div>
  `;

  return `
    <div style="font-family:Arial,sans-serif;max-width:560px;margin:0 auto;border:1px solid #d9e3dc;border-radius:12px;overflow:hidden;color:#1e293b;background:#ffffff">
      <div style="background:#0f2b48;color:#ffffff;padding:18px 22px;border-bottom:3px solid #d4a343">
        <h2 style="margin:0;color:#d4a343;font-family:Georgia,serif">${esc(s.hotelName || 'MY HOTEL RESORT')}</h2>
        <p style="margin:4px 0 0;font-size:13px;color:#cbd5e1">Xác nhận đặt phòng &amp; Mã QR dịch vụ tại phòng</p>
      </div>
      <div style="padding:20px 22px;font-size:14px;line-height:1.6">
        <p>Kính gửi Quý khách <b>${esc(b.ten)}</b>,</p>
        <p>Đơn đặt phòng trực tuyến của Quý khách tại <b>${esc(s.hotelName || 'MY HOTEL RESORT')}</b> đã được lễ tân <b>XÁC NHẬN</b>:</p>
        <table style="width:100%;border-collapse:collapse;margin:14px 0;font-size:13.5px">
          <tr><td style="padding:8px;border-bottom:1px solid #e2e8f0;color:#64748b">Mã đơn đặt phòng</td><td style="padding:8px;border-bottom:1px solid #e2e8f0"><b>${esc(b.id)}</b></td></tr>
          <tr><td style="padding:8px;border-bottom:1px solid #e2e8f0;color:#64748b">Khách hàng</td><td style="padding:8px;border-bottom:1px solid #e2e8f0"><b>${esc(b.ten)}</b> · ${esc(b.sdt)}</td></tr>
          ${b.branch ? `<tr><td style="padding:8px;border-bottom:1px solid #e2e8f0;color:#64748b">Chi nhánh</td><td style="padding:8px;border-bottom:1px solid #e2e8f0"><b>${esc(b.branch)}</b></td></tr>` : ''}
          <tr><td style="padding:8px;border-bottom:1px solid #e2e8f0;color:#64748b">Hạng phòng</td><td style="padding:8px;border-bottom:1px solid #e2e8f0"><b>${esc(b.loai)}</b>${est.roomsCnt > 1 ? ` (${est.roomsCnt} phòng)` : ''}</td></tr>
          <tr><td style="padding:8px;border-bottom:1px solid #e2e8f0;color:#64748b">Số phòng được xếp</td><td style="padding:8px;border-bottom:1px solid #e2e8f0"><b style="color:#16a34a">${roomStr}</b></td></tr>
          <tr><td style="padding:8px;border-bottom:1px solid #e2e8f0;color:#64748b">Ngày nhận phòng</td><td style="padding:8px;border-bottom:1px solid #e2e8f0">${fmtD(b.ngay)} (${b.kieu === 'gio' ? 'lúc ' + esc(b.gioVao || '14:00') : 'từ 14:00'})</td></tr>
          <tr><td style="padding:8px;border-bottom:1px solid #e2e8f0;color:#64748b">Thời lượng lưu trú</td><td style="padding:8px;border-bottom:1px solid #e2e8f0">${b.kieu === 'gio' ? 'Theo giờ' : 'Theo ngày'} – <b>${bkDur(b)}</b></td></tr>
          <tr><td style="padding:8px;border-bottom:1px solid #e2e8f0;color:#64748b">Tổng tiền tạm tính</td><td style="padding:8px;border-bottom:1px solid #e2e8f0"><b style="color:#b88b30;font-size:15px">${money(est.total)}</b>${est.disc ? ' <small style="color:#16a34a">(Giảm 15%)</small>' : ''}</td></tr>
        </table>
        ${qrSectionHTML}
        <p>Khi đến nhận phòng, Quý khách vui lòng xuất trình <b>CCCD/Hộ chiếu</b> tại quầy lễ tân.</p>
        <p style="margin-bottom:0">Trân trọng,<br><b>${esc(cur ? cur.n : 'Lễ tân')} – ${esc(s.hotelName || 'MY HOTEL RESORT')}</b></p>
      </div>
      <div style="background:#071728;color:#cbd5e1;padding:12px 22px;font-size:12px">
        📍 ${esc(s.hotelAddress || '')} · 📞 Hotline: ${esc(s.hotline || '')}
      </div>
    </div>
  `;
}

async function sendViaGAS(gasUrl, payload) {
  const url = String(gasUrl || '').trim();
  if (!url.startsWith('https://script.google.com/')) {
    throw new Error('Link Google Apps Script không hợp lệ.');
  }
  if (!url.includes('/exec')) {
    throw new Error('Bạn đang dán link chỉnh sửa (/edit). Hãy bấm Triển khai -> Ứng dụng web để lấy link kết thúc bằng /exec!');
  }
  const resp = await fetch(url, {
    method: 'POST',
    redirect: 'follow',
    headers: { 'Content-Type': 'text/plain;charset=utf-8' },
    body: JSON.stringify(payload)
  });
  const txt = await resp.text();
  if (txt && (txt.includes('<!DOCTYPE html') || txt.includes('accounts.google.com'))) {
    throw new Error('Apps Script chưa được cấp quyền "Bất kỳ ai (Anyone)" hoặc bạn chưa bấm Chạy hàm kichHoatQuyenGuiMail để cấp quyền Gmail!');
  }
  try {
    const j = JSON.parse(txt);
    if (j && j.ok === false) throw new Error(j.error || 'Lỗi từ Google Apps Script');
  } catch (e) {
    if (e && e.message && !e.message.includes('JSON')) throw e;
  }
  return true;
}

async function copyRichBookingEmail(bookingId) {
  const b = BK.find(x => x.id === bookingId);
  if (!b) return;
  const html = bookingEmailHTML(b);
  const text = bookingEmailText(b);
  try {
    if (navigator.clipboard && window.ClipboardItem) {
      const item = new ClipboardItem({
        'text/html': new Blob([html], { type: 'text/html' }),
        'text/plain': new Blob([text], { type: 'text/plain' })
      });
      await navigator.clipboard.write([item]);
      toast('🖼️ Đã chép Thư Đẹp kèm Ảnh Mã QR! Bạn chỉ cần nhấn Ctrl+V vào ô soạn thư Gmail.');
      return;
    }
  } catch (e) {}
  try {
    await navigator.clipboard.writeText(text);
    toast('📋 Đã sao chép nội dung email kèm link QR!');
  } catch (e) {}
}

function openMailtoFallback(b, reasonMsg) {
  const s = S.settings || DEFAULT_SETTINGS;
  const ownerMail = (s.ownerEmail || 'qbao308.01@gmail.com').trim();
  const targetTo = (b.email || ownerMail).trim();
  const ccParam = (b.email && ownerMail && b.email.trim() !== ownerMail) ? `&cc=${encodeURIComponent(ownerMail)}` : '';
  const subject = `[${s.hotelName || 'MY HOTEL'}] Xác nhận đặt phòng ${b.id}`;
  const body = bookingEmailText(b);
  const qrRooms = getBookingQrRooms(b);
  const gmailUrl = `https://mail.google.com/mail/?view=cm&fs=1&to=${encodeURIComponent(targetTo)}${ccParam}&su=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`;
  const mailtoUrl = `mailto:${encodeURIComponent(targetTo)}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`;
  const isOutboundMissing = reasonMsg === 'outbound_not_configured';
  const isNeedActivate = reasonMsg && String(reasonMsg).toLowerCase().includes('activation');

  const qrPreviewHTML = qrRooms.length ? `
    <div style="background:color-mix(in srgb, var(--gold) 12%, transparent);border:1px dashed var(--gold);border-radius:10px;padding:10px 12px;margin-bottom:12px;text-align:center">
      <div style="font-size:13px;font-weight:700;color:var(--gold);margin-bottom:6px">🍽️ Mã QR Gọi Đồ Ăn Tận Phòng Đính Kèm Theo Email</div>
      <div style="display:flex;gap:12px;justify-content:center;flex-wrap:wrap">
        ${qrRooms.map(q => `
          <div style="background:#fff;color:#0f2b48;padding:8px 10px;border-radius:8px;border:1px solid #e2e8f0;font-size:12px">
            <b>Phòng ${q.ma}</b> · PIN: <b>${esc(q.pin)}</b>
            <div style="width:120px;margin:4px auto">${qrSvg(q.menuUrl)}</div>
          </div>
        `).join('')}
      </div>
      <small class="mut" style="display:block;margin-top:6px">💡 Khi gửi tự động bằng Google Apps Script (hoặc bấm <b>"🖼️ Chép Thư Đẹp kèm Ảnh QR"</b> rồi nhấn <b>Ctrl+V</b> vào Gmail), khách hàng sẽ nhận được nguyên khung ảnh mã QR này trong thư!</small>
    </div>
  ` : `
    <div style="background:rgba(234,179,8,0.12);border:1px dashed var(--wn);border-radius:8px;padding:8px 12px;margin-bottom:10px;font-size:12.5px">
      💡 Đơn này chưa được xếp số phòng cụ thể. Hãy bấm <b>"Xếp phòng ngay"</b> trước để hệ thống tự động tạo và đính kèm <b>Mã QR gọi đồ ăn của đúng phòng</b> vào email cho khách!
    </div>
  `;

  modal(
    `📧 Gửi Email Xác Nhận Đi Cho Khách — ${esc(b.ten)}`,
    `
    ${isOutboundMissing ? `
      <div style="background:rgba(234,179,8,0.15);border:1px solid var(--wn);padding:10px 12px;border-radius:10px;margin-bottom:12px;font-size:13px;line-height:1.55">
        💡 <b>Chưa gắn cổng gửi mail tự động đi cho khách:</b><br>
        • Bấm <b>"✉️ Mở Gmail Web gửi ngay"</b> bên dưới (hoặc bấm <b>"🖼️ Chép Thư Đẹp kèm Ảnh QR"</b> rồi dán <code>Ctrl+V</code> vào Gmail) để gửi ngay cho <b>${esc(targetTo)}</b>!<br>
        • Hoặc bấm <b>"⚙️ Bật Auto Gửi Gmail 100% (1 phút)"</b> để từ đơn sau hệ thống tự động gửi ngầm kèm ảnh QR không cần bấm tay.
      </div>
    ` : isNeedActivate ? `
      <div style="background:rgba(234,179,8,0.15);border:1px solid var(--wn);padding:10px 12px;border-radius:10px;margin-bottom:12px;font-size:13px;line-height:1.55">
        🔔 <b>Cần kích hoạt nhận mail FormSubmit hoặc bật Apps Script:</b><br>
        FormSubmit chỉ dùng để gửi thông báo <b>về</b> chủ khách sạn. Để gửi mail xác nhận kèm ảnh QR <b>đi cho khách hàng (${esc(targetTo)})</b>, bạn hãy bấm nút gửi qua Gmail bên dưới hoặc cài Google Apps Script (1 phút).
      </div>
    ` : reasonMsg ? `
      <div style="background:rgba(220,38,38,0.12);border:1px solid var(--bz);padding:10px 12px;border-radius:10px;margin-bottom:12px;font-size:13px;line-height:1.55">
        ⚠ <b>Chi tiết lỗi gửi tự động:</b> ${esc(reasonMsg)}<br>
        Bạn có thể bấm nút bên dưới để gửi ngay qua Gmail Web trong lúc kiểm tra lại cấu hình.
      </div>
    ` : ''}
    ${qrPreviewHTML}
    <div style="background:color-mix(in srgb, var(--bd) 30%, transparent);padding:10px 12px;border-radius:10px;margin-bottom:10px;font-size:13px;line-height:1.6">
      <div><b>Gửi đến (To):</b> ${esc(targetTo)}</div>
      <div><b>Tiêu đề:</b> ${esc(subject)}</div>
    </div>
    <label>Nội dung email xác nhận gửi khách (đã kèm Link &amp; Mã QR gọi món)
      <textarea id="em_preview_box" rows="7" readonly style="font-size:12.5px;line-height:1.5;font-family:inherit">${esc(body)}</textarea>
    </label>
    <div style="display:flex;gap:8px;flex-wrap:wrap;margin-top:12px">
      <a href="${gmailUrl}" target="_blank" rel="noopener" class="bt pr" onclick="copyRichBookingEmail('${escJs(b.id)}');setBookingEmailStatus('${escJs(b.id)}','sent');dlg.close()">✉️ Mở Gmail Web gửi ngay</a>
      <button type="button" class="bt" onclick="copyRichBookingEmail('${escJs(b.id)}')">🖼️ Chép Thư Đẹp kèm Ảnh QR</button>
      <a href="${mailtoUrl}" class="bt" onclick="setBookingEmailStatus('${escJs(b.id)}','sent');dlg.close()">📨 Mở Ứng dụng Mail</a>
      <button type="button" class="bt sm" onclick="dlg.close();huongDanGAS()">⚙️ Bật Auto Gửi Gmail 100%</button>
    </div>
    `,
    null,
    null,
    'Đóng'
  );
}

function testAndActivateEmail() {
  if (!guardQL()) return;
  saveSettingsFromInputs(true);
  const s = S.settings || DEFAULT_SETTINGS;
  const ownerMail = (s.ownerEmail || 'qbao308.01@gmail.com').trim();
  const gasUrl = (s.gasMailUrl || '').trim();
  const sampleBooking = {
    id: 'BK_TEST_QR',
    ten: 'Khách Hàng Thử Nghiệm',
    sdt: s.hotline || '0901888900',
    email: ownerMail,
    branch: 'CN TP. Hồ Chí Minh (451 Lê Văn Việt)',
    loai: 'VIP',
    soPhong: 1,
    assignedRoom: 16,
    assignedRooms: [16],
    ngay: new Date().toLocaleDateString('en-CA'),
    kieu: 'ngay',
    dem: 2
  };
  const sampleQr = getBookingQrRooms(sampleBooking)[0];

  // 1. Kiểm tra nếu đã điền Google Apps Script URL
  if (gasUrl) {
    toast('⏳ Đang gửi email mẫu kèm Mã QR Phòng 16 qua Google Apps Script...');
    sendViaGAS(gasUrl, {
      to: ownerMail,
      subject: '[MY HOTEL] Kiểm tra Email Xác Nhận Đặt Phòng (Kèm Mã QR Gọi Món)!',
      body: bookingEmailText(sampleBooking),
      html: bookingEmailHTML(sampleBooking)
    }).then(() => {
      render();
      toast(`✅ Đã gửi email mẫu kèm Mã QR Phòng 16 tới ${ownerMail}! Hãy kiểm tra hộp thư.`);
    }).catch(err => {
      modal(
        '❌ Chưa gửi được qua Google Apps Script',
        `<p style="color:var(--bz);line-height:1.6"><b>Nguyên nhân:</b> ${esc(err.message || String(err))}</p>
         <p style="font-size:13.5px;line-height:1.6">Hãy bấm nút bên dưới để xem lại đoạn mã chuẩn (không lỗi trường CC rỗng) và nhớ chọn <b>Ai có quyền truy cập: Bất kỳ ai (Anyone)</b> khi Triển khai Web App.</p>`,
        () => { setTimeout(huongDanGAS, 100); },
        '📖 Xem lại mã chuẩn & Hướng dẫn'
      );
    });
    return;
  }

  // 2. Kiểm tra nếu đã điền EmailJS
  if (s.ejsService && s.ejsTemplate && s.ejsKey) {
    if (typeof emailjs === 'undefined') {
      toast('❌ Không tải được thư viện EmailJS trên trình duyệt!');
      return;
    }
    toast('⏳ Đang gửi email thử nghiệm kèm QR qua EmailJS...');
    emailjs.send(s.ejsService, s.ejsTemplate, {
      to_email: ownerMail,
      email: ownerMail,
      user_email: ownerMail,
      reply_to: ownerMail,
      to_name: sampleBooking.ten,
      name: sampleBooking.ten,
      hotel_name: s.hotelName || 'MY HOTEL RESORT',
      subject: '[MY HOTEL] Kiểm tra EmailJS kèm Mã QR Phòng thành công!',
      room_type: 'VIP Suite',
      room_number: 'Phòng 16',
      checkin_date: fmtD(sampleBooking.ngay),
      nights: '2 đêm',
      hotline: s.hotline || '0901 888 900',
      booking_id: sampleBooking.id,
      staff_name: cur ? cur.n : 'Quản lý',
      qr_room_url: sampleQr ? sampleQr.menuUrl : '',
      qr_image_url: sampleQr ? sampleQr.qrImgUrl : '',
      qr_pin: sampleQr ? sampleQr.pin : '',
      html_message: bookingEmailHTML(sampleBooking),
      message: bookingEmailText(sampleBooking)
    }, { publicKey: s.ejsKey }).then(() => {
      render();
      toast(`✅ Đã gửi email test kèm QR qua EmailJS tới ${ownerMail}!`);
    }).catch(err => {
      const detail = (err && (err.text || err.message)) || JSON.stringify(err);
      modal(
        '❌ Lỗi cấu hình EmailJS',
        `<p style="color:var(--bz);line-height:1.6"><b>EmailJS phản hồi:</b> ${esc(detail)}</p>
         <p style="font-size:13.5px;line-height:1.6">💡 Hãy kiểm tra lại <b>Service ID</b>, <b>Template ID</b>, <b>Public Key</b>, và đảm bảo trong Email Template trên emailjs.com ô <b>To Email</b> được điền là <code>{{to_email}}</code>.</p>`,
        null,
        null,
        'Đóng'
      );
    });
    return;
  }

  // 3. Chưa điền cả Apps Script lẫn EmailJS -> Hướng dẫn rõ ràng
  modal(
    '📧 Hướng dẫn bật Gửi Mail Đi Tự Động (Kèm Ảnh Mã QR Phòng)',
    `
    <p style="line-height:1.6;font-size:14px">
      Hiện tại bạn <b>chưa điền Link Google Apps Script</b> và <b>chưa điền mã EmailJS</b>:
    </p>
    <ul style="line-height:1.7;font-size:13.5px;padding-left:20px">
      <li><b>Để tự động gửi thư xác nhận HTML sang trọng KÈM ẢNH MÃ QR GỌI ĐỒ ĂN TẠI PHÒNG tới bất kỳ email nào của khách hàng:</b> Bấm nút <b>"🚀 Tạo Link Google Apps Script (1 phút)"</b> bên dưới, làm theo hướng dẫn và dán link <code>.../exec</code> vào ô URL.</li>
      <li><b>Nếu chỉ muốn kích hoạt nhận thông báo đơn mới VỀ hộp thư <code>${esc(ownerMail)}</code> qua FormSubmit:</b> Bấm nút <b>"🔓 Mở trang Kích hoạt FormSubmit"</b>, hoàn tất xác nhận rồi mở Gmail bấm <i>Activate Form</i>.</li>
    </ul>
    <div style="display:flex;gap:8px;flex-wrap:wrap;margin-top:14px">
      <button type="button" class="bt pr" onclick="dlg.close();huongDanGAS()">🚀 Tạo Link Google Apps Script (Khuyên dùng)</button>
      <button type="button" class="bt" onclick="dlg.close();activateFormSubmitDirect()">🔓 Mở trang Kích hoạt FormSubmit</button>
    </div>
    `,
    null,
    null,
    'Đóng'
  );
}

function sendBookingConfirmEmail(b, forceInteractive) {
  if (!b) return;
  const s = S.settings || DEFAULT_SETTINGS;
  const ownerMail = (s.ownerEmail || 'qbao308.01@gmail.com').trim();
  const guestMail = (b.email || '').trim();
  const subject = `[${s.hotelName || 'MY HOTEL'}] Xác nhận đặt phòng ${b.id} - ${b.ten}`;
  const est = calcBookingEstAmount(b);
  const qrRooms = getBookingQrRooms(b);
  const firstQr = qrRooms[0] || null;
  const roomAssignedStr = qrRooms.length
    ? qrRooms.map(q => 'Phòng ' + q.ma).join(', ')
    : (b.assignedRoom ? `Phòng ${b.assignedRoom}` : 'Sẽ được xếp khi nhận phòng');

  // 1. Gửi tự động 100% qua Google Apps Script Web App URL (Gửi thẳng tới email khách & CC về chủ KS, có sẵn ảnh Mã QR phòng)
  if (s.gasMailUrl && s.gasMailUrl.startsWith('https://script.google.com/')) {
    sendViaGAS(s.gasMailUrl, {
      to: guestMail || ownerMail,
      cc: (guestMail && ownerMail && guestMail !== ownerMail) ? ownerMail : '',
      replyTo: ownerMail,
      subject,
      body: bookingEmailText(b),
      html: bookingEmailHTML(b)
    }).then(() => {
      setBookingEmailStatus(b.id, 'sent');
      toast(`📧 Đã tự động gửi email xác nhận (kèm Mã QR phòng) tới ${guestMail || ownerMail}!`);
    }).catch(e => {
      console.warn('GAS mail error:', e);
      setBookingEmailStatus(b.id, 'failed');
      openMailtoFallback(b, e && e.message ? e.message : String(e));
    });
    return;
  }

  // 2. Gửi tự động 100% qua EmailJS (nếu đã cấu hình 3 mã EmailJS)
  if (s.ejsService && s.ejsTemplate && s.ejsKey && typeof emailjs !== 'undefined') {
    const targetRecipient = guestMail || ownerMail;
    emailjs.send(s.ejsService, s.ejsTemplate, {
      to_email: targetRecipient,
      email: targetRecipient,
      user_email: targetRecipient,
      reply_to: ownerMail,
      to_name: b.ten,
      name: b.ten,
      subject,
      hotel_name: s.hotelName,
      room_type: b.loai || '',
      room_number: roomAssignedStr,
      checkin_date: fmtD(b.ngay),
      nights: bkDur(b),
      hotline: s.hotline,
      booking_id: b.id,
      staff_name: cur ? cur.n : 'Lễ tân',
      qr_room_url: firstQr ? firstQr.menuUrl : '',
      qr_image_url: firstQr ? firstQr.qrImgUrl : '',
      qr_pin: firstQr ? firstQr.pin : '',
      html_message: bookingEmailHTML(b),
      message: bookingEmailText(b)
    }, { publicKey: s.ejsKey }).then(() => {
      setBookingEmailStatus(b.id, 'sent');
      toast(`📧 Đã tự động gửi email xác nhận (kèm Mã QR phòng) tới ${targetRecipient}!`);
    }).catch(e => {
      console.warn('EmailJS error:', e);
      const errDetail = (e && (e.text || e.message)) || 'Lỗi kết nối EmailJS';
      setBookingEmailStatus(b.id, 'failed');
      openMailtoFallback(b, 'EmailJS: ' + errDetail);
    });
    return;
  }

  // 3. Nếu chưa cấu hình Google Apps Script hoặc EmailJS:
  // 3a. Gửi thông báo ngầm về hộp thư chủ KS (FormSubmit) nếu đã kích hoạt
  if (ownerMail) {
    fetch(`https://formsubmit.co/ajax/${encodeURIComponent(ownerMail)}`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'Accept': 'application/json' },
      body: JSON.stringify({
        _subject: subject,
        _template: 'table',
        _cc: (guestMail && guestMail !== ownerMail) ? guestMail : undefined,
        _replyto: guestMail || undefined,
        'Trạng thái đơn': '✅ ĐÃ DUYỆT & XÁC NHẬN ĐẶT PHÒNG',
        'Mã đặt phòng': b.id,
        'Họ tên khách hàng': b.ten,
        'Số điện thoại': b.sdt,
        'Email khách hàng': guestMail || 'Không có',
        'Loại phòng': b.loai || 'Thường',
        'Phòng được xếp': roomAssignedStr,
        'Ngày nhận phòng': `${fmtD(b.ngay)} (${b.kieu === 'gio' ? 'lúc ' + (b.gioVao || '14:00') : 'từ 14:00'})`,
        'Thời lượng thuê': `${b.kieu === 'gio' ? 'Theo giờ' : 'Theo ngày'} – ${bkDur(b)}`,
        'Tổng tiền tạm tính': money(est.total),
        'Nội dung xác nhận': bookingEmailText(b)
      })
    }).then(r => r.json()).then(res => {
      if (!guestMail && res && (res.success === true || res.success === 'true')) {
        setBookingEmailStatus(b.id, 'sent');
        toast(`📧 Đã gửi thông báo xác nhận về hộp thư quản lý ${ownerMail}!`);
      }
    }).catch(() => {});
  }

  // 3b. Vì FormSubmit không thể tự gửi thư đi tới email riêng của khách (chưa xác minh), mở ngay hộp thoại gửi nhanh 1 chạm qua Gmail cho khách!
  if (guestMail || forceInteractive) {
    setBookingEmailStatus(b.id, 'manual');
    setTimeout(() => openMailtoFallback(b, 'outbound_not_configured'), 150);
  } else {
    setBookingEmailStatus(b.id, 'unavailable');
  }
}

function guiLaiEmail(id) {
  if (!guard()) return;
  const b = BK.find(x => x.id === id);
  if (!b) return;
  setBookingEmailStatus(id, 'sending');
  sendBookingConfirmEmail(b, true);
}

// Thời lượng đặt phòng: theo ngày (đêm) hoặc theo giờ
function bkDur(b) {
  return b.kieu === 'gio' ? `${b.gio || b.dem || 1} giờ` : `${b.dem || 1} đêm`;
}

function xepPhongTuBooking(id) {
  if (!guard()) return;
  const b = BK.find(x => x.id === id);
  if (!b) return;

  // Lọc các phòng trống phù hợp loại phòng
  const emptyRooms = S.rooms.filter(r => r.tt === 0 && (!b.loai || r.loai === b.loai || b.loai.includes(r.loai)));
  const fallbackRooms = S.rooms.filter(r => r.tt === 0);
  const targetList = emptyRooms.length ? emptyRooms : fallbackRooms;

  if (!targetList.length) {
    toast('Hiện không còn phòng trống nào để xếp!');
    return;
  }

  const est = calcBookingEstAmount(b);
  const needCnt = Math.min(est.roomsCnt, targetList.length);

  const roomCheckboxes = targetList.map((r, idx) => `
    <label style="display:flex;align-items:center;gap:8px;padding:6px 10px;border:1px solid var(--bd);border-radius:8px;margin:4px 0;cursor:pointer;font-weight:500">
      <input type="checkbox" class="assign-rm-cb" value="${r.ma}" ${idx < needCnt ? 'checked' : ''} style="width:auto">
      <span><b>Phòng ${r.ma}</b> (${r.loai} - ${money(r.gn)}/ngày · ${money(r.gg)}/giờ)</span>
    </label>
  `).join('');

  modal(
    `Xếp phòng cho khách: ${esc(b.ten)}`,
    `
    <p style="margin:0 0 8px">
      📞 SĐT: <b>${esc(b.sdt)}</b> · Loại phòng: <b>${esc(b.loai)}</b> · Yêu cầu: <b>${est.roomsCnt} phòng</b> (${bkDur(b)})
      ${est.extraFee ? `<br>🛏️ Phụ thu giường phụ (Nhóm 3-4 khách): <b>+${money(est.extraFeePerRoom)}/phòng</b>` : ''}
      ${est.deposit ? `<br>💳 Cọc VietQR 30% dự kiến: <b>${money(est.deposit)}</b> (${money(est.depositPerRoom)}/phòng)` : ''}
    </p>
    <label>Chọn ${est.roomsCnt > 1 ? `các phòng trống (đã chọn sẵn ${needCnt} phòng)` : 'phòng trống'}:</label>
    <div style="max-height:200px;overflow-y:auto;margin-bottom:10px">${roomCheckboxes}</div>
    <label>Xác nhận số tiền cọc thực nhận trên mỗi phòng (VND)
      <input id="f_assign_coc" type="number" min="0" value="${est.depositPerRoom}">
    </label>
    `,
    () => {
      const checked = Array.from(document.querySelectorAll('.assign-rm-cb:checked')).map(el => parseInt(el.value)).filter(Boolean);
      if (!checked.length) {
        toast('Vui lòng tích chọn ít nhất 1 phòng trống!');
        return false;
      }
      const cocPerRoom = Math.max(0, parseFloat(val('f_assign_coc')) || 0);
      const validRooms = checked.map(ma => room(ma)).filter(r => r && r.tt === 0);
      if (!validRooms.length) {
        toast('Phòng được chọn không hợp lệ hoặc đã có người');
        return false;
      }

      validRooms.forEach(r => {
        const initItems = [];
        if (est.extraFeePerRoom > 0) {
          initItems.push({ name: 'Phụ thu giường phụ (Nhóm 3-4 người)', price: est.extraFeePerRoom, time: Date.now() });
        }
        r.k = {
          ten: b.ten,
          sdt: b.sdt,
          cccd: '',
          ngay: b.ngay || new Date().toLocaleDateString('en-CA'),
          gioVao: b.kieu === 'gio' ? (b.gioVao || '14:00') : '14:00',
          kieu: b.kieu === 'gio' ? 'gio' : 'ngay',
          sl: (b.kieu === 'gio' ? b.gio : b.dem) || 1,
          pp: est.extraFeePerRoom,
          coc: cocPerRoom,
          note: b.note || '',
          items: initItems
        };
        r.tt = 1; // Đã đặt trước
      });
      save();

      const assignedIds = validRooms.map(r => r.ma);
      // Cập nhật booking
      const nb = Object.assign({}, b, {
        st: 1,
        assignedRoom: assignedIds[0],
        assignedRooms: assignedIds,
        approved: true,
        emailStatus: 'sending',
        by: cur.n
      });
      put('bookings', nb);
      render();
      toast(`Đã xếp khách ${b.ten} vào Phòng ${assignedIds.join(', ')} thành công!`);
      sendBookingConfirmEmail(nb);
    },
    'Xác nhận xếp phòng'
  );
}

/* --- Xử lý Đơn Gọi Món --- */
function doiDon(id, st) {
  if (!guard()) return;
  const o = ORD.find(x => x.id === id);
  if (!o) return;

  const r = room(o.room);
  const ok = st === 2 && !o.charged && r && r.tt === 2;

  if (ok) {
    r.k.pp += o.tot;
    r.k.items = r.k.items || [];
    o.items.forEach(it => {
      r.k.items.push({ name: `${it.q} × ${it.n}`, price: it.q * it.p, time: Date.now() });
    });
    save();
  }

  put('orders', Object.assign({}, o, { st, by: cur.u, charged: !!(ok || o.charged) }));

  if (st === 2) {
    toast(ok ? `Đã phục vụ và cộng ${money(o.tot)} vào phụ phí phòng ${o.room}` : 'Đã phục vụ (phòng chưa có khách ở để tính phụ phí)');
  } else {
    toast('Đã cập nhật trạng thái đơn gọi món');
  }
}

function ordersHTML() {
  const L = ORD.slice().sort((a, b) => a.st - b.st || (b.t || 0) - (a.t || 0));
  if (!L.length) return '<p class="mut" style="text-align:center;padding:30px">Chưa có đơn gọi món ăn / đồ uống nào.</p>';

  return `
    <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:12px">
      <h3 style="margin:0">Đơn gọi món từ khách phòng (${L.length})</h3>
    </div>
    <div class="grid">
      ${L.map(o => `
        <div class="card" style="border-left:4px solid ${o.st === 2 ? 'var(--ok)' : o.st === 1 ? 'var(--info)' : 'var(--wn)'}">
          <div class="top">
            <b>Phòng ${o.room}</b>
            <span class="bd ${SC[o.st]}">${ST[o.st]}</span>
          </div>
          <div class="mut">${fmtT(o.t)}</div>
          <div class="gi">
            ${o.items.map(i => `<b>${i.q}</b> × ${esc(i.n)} (${money(i.p)})`).join('<br>')}
          </div>
          <div style="display:flex;justify-content:space-between;align-items:center;margin-top:6px">
            <span>Tổng tiền:</span>
            <b style="color:var(--gold);font-size:16px">${money(o.tot)}</b>
          </div>
          <div class="act">
            ${o.st === 0 ? `<button class="bt pr sm" onclick="doiDon('${escJs(o.id)}', 1)">Nhận chế biến</button>` : ''}
            ${o.st === 1 ? `<button class="bt success sm" onclick="doiDon('${escJs(o.id)}', 2)">✓ Đã giao món</button>` : ''}
            ${o.st < 2 ? `<button class="bt danger sm" onclick="doiDon('${escJs(o.id)}', 3)">✕ Hủy đơn</button>` : ''}
            <button class="bt sm" onclick="tab='ch';C=${o.room};render()">Chat với phòng</button>
          </div>
        </div>
      `).join('')}
    </div>
  `;
}

/* --- Xử lý Tin Nhắn Chat --- */
function msgsHTML(r) {
  const me = G ? 'khach' : 'nv';
  const rawList = CHAT.filter(m => Number(m.room) === Number(r)).sort((a, b) => a.t - b.t);
  if (!rawList.length) return '<span class="mut" style="text-align:center;display:block;padding:20px">Chưa có tin nhắn nào. Gửi lời chào để bắt đầu hội thoại!</span>';

  // Tự động gộp/lọc bỏ các tin nhắn spam trùng lặp liên tiếp
  const L = rawList.filter((m, idx) => idx === 0 || m.text !== rawList[idx - 1].text || m.from !== rawList[idx - 1].from);

  return L.map(m => `
    <div class="bub ${m.from === me ? 'me' : ''}">
      <small>${esc(m.name)} · ${new Date(m.t).toLocaleTimeString('vi-VN', { hour: '2-digit', minute: '2-digit' })}</small>
      ${esc(m.text)}
    </div>
  `).join('');
}

function paintMsgs() {
  const e = document.getElementById('msgs');
  if (e) {
    const targetRoom = G != null ? G : C;
    e.innerHTML = msgsHTML(targetRoom);
    chatProgrammaticScroll = true;
    e.scrollTop = e.scrollHeight;
    setTimeout(() => { chatProgrammaticScroll = false; }, 60);
  }
}

function quickReply(text) {
  const el = document.getElementById('ci');
  if (el) {
    el.value = text;
    el.focus();
  }
  onChatUserActive();
}

function getRoomLastActive(roomNum) {
  if (roomNum == null) return Date.now();
  const manualTs = chatActiveMap[roomNum] || 0;
  const roomMsgs = CHAT.filter(m => Number(m.room) === Number(roomNum));
  const lastMsgTs = roomMsgs.reduce((max, m) => Math.max(max, m.t || 0), 0);
  const best = Math.max(manualTs, lastMsgTs);
  if (best > 0) return best;
  // Nếu phòng chưa có tin nhắn nào và vừa mở lần đầu
  chatActiveMap[roomNum] = Date.now();
  return chatActiveMap[roomNum];
}

function isRoomChatClosed(roomNum) {
  if (roomNum == null) return false;
  const elapsed = Math.floor((Date.now() - getRoomLastActive(roomNum)) / 1000);
  return elapsed >= CHAT_TOTAL_TIMEOUT_SECONDS;
}

function updateChatNoticeDOM() {
  const activeRoom = G != null ? G : C;
  if (activeRoom == null) return;
  const noticeEl = document.getElementById('chat_timer_notice');
  const countEl = document.getElementById('chat_countdown');
  if (!noticeEl) return;

  const elapsed = Math.floor((Date.now() - getRoomLastActive(activeRoom)) / 1000);
  if (elapsed >= IDLE_WARN_SECONDS && elapsed < CHAT_TOTAL_TIMEOUT_SECONDS) {
    noticeEl.style.display = 'flex';
    const remaining = Math.max(0, CHAT_TOTAL_TIMEOUT_SECONDS - elapsed);
    if (countEl) countEl.textContent = remaining;
    if (remaining <= 15) noticeEl.classList.add('urgent');
    else noticeEl.classList.remove('urgent');
  } else {
    noticeEl.style.display = 'none';
    noticeEl.classList.remove('urgent');
  }
}

function onChatUserActive() {
  const activeRoom = G != null ? G : C;
  if (activeRoom != null) {
    chatActiveMap[activeRoom] = Date.now();
  }
  updateChatNoticeDOM();
  ensureChatTimer();
}

function resetChatTimer(showConfirmation = true) {
  onChatUserActive();
}

// Xóa sạch toàn bộ tin nhắn hội thoại của một phòng/kênh khỏi cả LocalStorage & Firestore
function deleteRoomChat(roomNum, showMsg = false) {
  const target = Number(roomNum);
  const hasAny = CHAT.some(m => Number(m.room) === target);
  CHAT = CHAT.filter(m => Number(m.room) !== target);
  delete chatActiveMap[roomNum];
  if (S && S.seen && S.seen[roomNum]) delete S.seen[roomNum];
  try { localStorage.setItem('ks_chat', JSON.stringify(CHAT)); } catch (e) {}

  if (DB) {
    try {
      DB.collection('chat').where('room', '==', target).get()
        .then(s => s.forEach(d => d.ref.delete()))
        .catch(() => {});
    } catch (e) {}
  }

  if (C != null && Number(C) === target) {
    const remainingRooms = [...new Set(CHAT.map(m => m.room))].sort((a, b) => a - b);
    C = remainingRooms.length ? remainingRooms[0] : null;
  }

  if (showMsg && hasAny) {
    toast(`🗑️ Đã tự động đóng và xóa cuộc hội thoại ${target === 0 ? 'CSKH Website' : 'Phòng ' + target}`);
  }
}

// Dọn dẹp ngầm các cuộc hội thoại & đơn gọi món cũ của phòng đã trả (không còn ở) hoặc chat đã quá 1 phút không tương tác
function purgeExpiredAndCheckedOutChats() {
  let purged = false;

  // A. Tự động xóa các đơn gọi món (ORD) của những phòng không còn ở trạng thái Đang ở (tt !== 2) hoặc đơn cũ từ lượt khách trước (o.t < checkinTime)
  if (!DEMO_MODE && S && Array.isArray(S.rooms) && ORD.length) {
    const staleOrders = ORD.filter(o => {
      const rm = room(o.room);
      if (!rm || rm.tt !== 2) return true;
      if (rm.k && rm.k.checkinTime && o.t && o.t < rm.k.checkinTime) return true;
      return false;
    });
    if (staleOrders.length) {
      const staleIds = new Set(staleOrders.map(o => o.id));
      ORD = ORD.filter(o => !staleIds.has(o.id));
      try { localStorage.setItem('ks_orders', JSON.stringify(ORD)); } catch (e) {}
      if (DB) {
        staleOrders.forEach(o => {
          if (o.id) DB.collection('orders').doc(String(o.id)).delete().catch(() => {});
        });
      }
      purged = true;
    }
  }

  // B. Tự động xóa các đơn đặt phòng trực tuyến (BK) đã xếp vào phòng mà phòng đó hiện đã trả / trống (tt === 0 hoặc tt === 3)
  if (!DEMO_MODE && S && Array.isArray(S.rooms) && BK.length) {
    const staleBks = BK.filter(b => {
      if (b.st === 2) return true; // Đơn đã hủy -> xóa luôn
      if (b.st === 1 && b.assignedRoom) {
        const rm = room(b.assignedRoom);
        // Nếu phòng đã được trả (tt === 0: Trống hoặc tt === 3: Đang dọn) -> xóa đơn đặt phòng cũ này
        if (!rm || rm.tt === 0 || rm.tt === 3) return true;
      }
      // Nếu đơn đã duyệt (st === 1) mà không gắn phòng và đã qua hơn 24 giờ -> tự dọn
      if (b.st === 1 && !b.assignedRoom && b.t && (Date.now() - b.t > 86400000)) return true;
      return false;
    });
    if (staleBks.length) {
      const staleBkIds = new Set(staleBks.map(b => b.id));
      BK = BK.filter(b => !staleBkIds.has(b.id));
      try { localStorage.setItem('ks_bookings', JSON.stringify(BK)); } catch (e) {}
      if (DB) {
        staleBks.forEach(b => {
          if (b.id) DB.collection('bookings').doc(String(b.id)).delete().catch(() => {});
        });
      }
      purged = true;
    }
  }

  // C. Dọn dẹp hội thoại (CHAT)
  const roomsInChat = [...new Set(CHAT.map(m => m.room))];
  roomsInChat.forEach(rNum => {
    const rm = room(rNum);
    // 1. Nếu là phòng khách sạn (rNum > 0) mà phòng đó không còn ở trạng thái Đang ở (tt !== 2) và không ở chế độ Demo -> xóa ngay
    if (!DEMO_MODE && Number(rNum) > 0 && (!rm || rm.tt !== 2)) {
      deleteRoomChat(rNum, false);
      purged = true;
      return;
    }
    // 2. Nếu cuộc hội thoại đã quá hạn 1 phút không tương tác -> tự động đóng & xóa luôn
    if (isRoomChatClosed(rNum)) {
      deleteRoomChat(rNum, true);
      purged = true;
    }
  });
  return purged;
}

function ensureChatTimer() {
  if (chatTimerInterval) {
    setTimeout(updateChatNoticeDOM, 0);
    return;
  }
  chatTimerInterval = setInterval(() => {
    if (purgeExpiredAndCheckedOutChats()) {
      render();
      return;
    }
    const activeRoom = G != null ? G : (tab === 'ch' ? C : null);
    if (activeRoom != null) {
      updateChatNoticeDOM();
    }
  }, 500);
}

function reopenChat(roomNum, who) {
  chatActiveMap[roomNum] = Date.now();
  render();
  ensureChatTimer();
}

function chatBox(roomNum, who) {
  const isKhach = who === 'khach';
  const roomTitle = roomNum === 0 ? 'Khách CSKH Website 24/7' : `Khách phòng ${roomNum}`;

  ensureChatTimer();

  return `
    <div style="display:flex;justify-content:space-between;align-items:center;margin-top:16px;margin-bottom:8px">
      <h3 style="margin:0">💬 Hội thoại ${isKhach ? 'với Lễ tân khách sạn' : `với ${roomTitle}`}</h3>
      ${!isKhach ? `<button class="bt danger sm" onclick="deleteRoomChat(${roomNum}, true);render()">🗑️ Kết thúc &amp; Xóa hội thoại</button>` : ''}
    </div>
    <div class="card">
      <!-- Thông báo đếm ngược: ẨN MẶC ĐỊNH, CHỈ HIỆN KHI KHÔNG TƯƠNG TÁC KHOẢNG 5 GIÂY -->
      <div class="chat-timer-notice" id="chat_timer_notice" style="display:none">
        <div style="display:flex;align-items:center;gap:8px">
          <span>⏳</span>
          <span>Không có tương tác. Cửa sổ chat sẽ tự động đóng sau <b id="chat_countdown">60</b>s.</span>
        </div>
      </div>

      <div id="msgs" class="msgs" onscroll="if(!chatProgrammaticScroll)onChatUserActive()" onclick="onChatUserActive()"></div>

      <!-- Câu trả lời nhanh -->
      <div class="chat-quick">
        ${isKhach ? `
          <button onclick="quickReply('Lễ tân ơi, cho mình hỏi?')">Lễ tân ơi?</button>
          <button onclick="quickReply('Cho mình xin thêm nước suối và khăn tắm với!')">Xin thêm đồ</button>
          <button onclick="quickReply('Món mình gọi bao lâu nữa có ạ?')">Kiểm tra món</button>
          <button onclick="quickReply('Cảm ơn lễ tân nhiều nhé!')">Cảm ơn</button>
        ` : `
          <button onclick="quickReply('Dạ MY HOTEL xin nghe, em có thể hỗ trợ gì cho quý khách ạ?')">Chào hỏi</button>
          <button onclick="quickReply('Dạ món của quý khách đang được bếp chế biến và sẽ mang lên trong 10-15 phút ạ!')">Báo thời gian món</button>
          <button onclick="quickReply('Dạ nhân viên buồng phòng đang mang đồ lên ngay cho quý khách ạ!')">Báo buồng phòng</button>
          <button onclick="quickReply('Dạ vâng, cảm ơn quý khách. Chúc quý khách kỳ nghỉ tuyệt vời!')">Chúc kỳ nghỉ</button>
        `}
      </div>

      <div class="fl" style="margin:6px 0 0;flex-wrap:nowrap;gap:8px">
        <input id="ci" placeholder="Nhập tin nhắn..." oninput="onChatUserActive()" onkeydown="onChatUserActive();if(event.key==='Enter')guiChat('${who}', ${roomNum})">
        <button class="bt pr" onclick="guiChat('${who}', ${roomNum})">Gửi</button>
      </div>
    </div>
  `;
}

function guiChat(who, roomNum) {
  const text = val('ci').slice(0, 500);
  if (!text) return;
  const now = Date.now();
  if (who === 'khach' && now - lastGuestChatTs < 1500) {
    toast('⏳ Bạn đang gửi tin nhắn quá nhanh, vui lòng chậm lại!');
    return;
  }
  if (who === 'khach') lastGuestChatTs = now;
  onChatUserActive();
  put('chat', {
    id: newId('c'),
    room: roomNum,
    from: who,
    name: who === 'nv' ? (cur ? cur.n : 'Lễ tân') : `Khách P.${roomNum}`,
    text,
    t: now
  });
  const el = document.getElementById('ci');
  if (el) el.value = '';
}

function chatTabHTML() {
  purgeExpiredAndCheckedOutChats();
  const rs = [...new Set(CHAT.map(m => Number(m.room)))].sort((a, b) => a - b);
  if (C == null && rs.length) C = rs[0];
  if (C != null && !rs.includes(Number(C))) C = rs.length ? rs[0] : null;
  if (C != null) seen(C);

  return `
    <div style="margin-bottom:12px">
      <h3>Chọn kênh hoặc phòng để hội thoại:</h3>
      <div class="fl" style="gap:8px">
        ${rs.length ? rs.map(r => `
          <button class="bt ${C === r ? 'pr' : ''}" onclick="C=${r};render()">
            ${r === 0 ? '👩‍💼 CSKH Website 24/7' : 'Phòng ' + r} ${unread(r) && C !== r ? '<span class="badge-count">Mới</span>' : ''}
          </button>
        `).join('') : '<span class="mut">Chưa có tin nhắn nào từ khách hàng.</span>'}
      </div>
    </div>
    ${C != null ? chatBox(C, 'nv') : '<p class="mut" style="text-align:center;padding:20px">Vui lòng bấm chọn kênh CSKH Website 24/7 hoặc số phòng ở trên để mở khung chat.</p>'}
  `;
}

/* --- QR Code Trang Quản Trị --- */
function qrSvg(url) {
  if (typeof qrcode !== 'function') return '<p class="mut">Không tải được thư viện QR</p>';
  try {
    const q = qrcode(0, 'M');
    q.addData(url);
    q.make();
    return q.createSvgTag({ cellSize: 4, margin: 2, scalable: true });
  } catch (e) {
    return '<p class="mut">Lỗi tạo QR</p>';
  }
}

function qrHTML() {
  return `
    <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:12px">
      <div>
        <h3 style="margin:0">Mã QR Gọi Món &amp; Tiện Ích Phòng</h3>
        <p class="mut" style="margin:4px 0 0">In và dán mã QR trong từng phòng. Khách quét mã để gọi món, chat và báo khẩn cấp.</p>
      </div>
      <button class="bt pr" onclick="window.print()">🖨️ In tất cả mã QR</button>
    </div>
    <div class="grid">
      ${S.rooms.map(r => {
        const tok = getRoomQrToken(r);
        return `
        <div class="card" style="text-align:center">
          <b style="font-size:16px;color:var(--gold)">PHÒNG ${r.ma} (${r.loai})</b>
          <div style="background:#fff;padding:8px;border-radius:10px;margin:10px auto;max-width:180px">
            ${qrSvg(BASE + '#phong-' + r.ma + '-' + tok)}
          </div>
          <div class="mut" style="font-size:11.5px;margin-bottom:6px">Mã PIN xác thực: <b>${esc(tok)}</b></div>
          <a href="#phong-${r.ma}-${tok}" target="_blank" class="bt sm" style="width:100%">Mở thử trang khách</a>
        </div>
      `;
      }).join('')}
    </div>
  `;
}

/* --- Báo Khẩn Cấp (SOS) --- */
function beep() {
  try {
    const c = new (window.AudioContext || window.webkitAudioContext)();
    const o = c.createOscillator();
    o.frequency.value = 880;
    o.connect(c.destination);
    o.start();
    setTimeout(() => { o.stop(); c.close(); }, 800);
  } catch (e) {}
}

function baoKC() {
  if (ALR.some(a => a.room === G && a.st < 2 && Date.now() - a.t < 60000)) {
    toast('Bạn vừa gửi báo động khẩn cấp! Nhân viên đang khẩn trương có mặt.');
    return;
  }
  modal(
    `🚨 BÁO ĐỘNG KHẨN CẤP - PHÒNG ${G}`,
    `
    <label>Tình huống khẩn cấp
      <select id="f_sos_type">
        <option>Cấp cứu y tế / Sức khỏe</option>
        <option>Hỏa hoạn / Khói cháy</option>
        <option>An ninh / Có người lạ đột nhập</option>
        <option>Sự cố điện nước / Nguy hiểm</option>
        <option>Cần hỗ trợ lễ tân gấp</option>
      </select>
    </label>
    <label>Mô tả tình hình (không bắt buộc) 
      <input id="f_sos_note" placeholder="Chi tiết sự việc...">
    </label>
    <div style="background:#fee2e2;color:#991b1b;padding:10px;border-radius:8px;font-size:13px;margin-top:10px">
      ⚠ Trường hợp đe dọa trực tiếp tính mạng: Vui lòng gọi ngay <b>115</b> (Cấp cứu), <b>114</b> (Cứu hỏa), <b>113</b> (Công an).
    </div>
    `,
    () => {
      put('alerts', {
        id: newId('a'),
        room: G,
        type: val('f_sos_type'),
        note: val('f_sos_note'),
        t: Date.now(),
        st: 0,
        by: ''
      });
      toast('ĐÃ GỬI BÁO ĐỘNG KHẨN CẤP! Nhân viên đang đến ngay!');
    },
    'GỬI BÁO ĐỘNG NGAY'
  );
}

function doiAlert(id, st) {
  const a = ALR.find(x => x.id === id);
  if (!a) return;
  put('alerts', Object.assign({}, a, { st, by: (st === 1 || !a.by) ? cur.n : a.by }));
  toast(st === 1 ? 'Đã tiếp nhận báo động khẩn cấp' : 'Đã xử lý xong sự cố');
}

function alertBar() {
  const L = ALR.filter(a => a.st < 2).sort((a, b) => a.t - b.t);
  document.title = (L.length ? '🚨 (' + L.length + ') ' : '') + 'MY HOTEL';
  if (!L.length) return '';

  return `
    <div class="alr">
      ${L.map(a => `
        <div class="ar">
          <div>
            <b>🚨 KHẨN CẤP – PHÒNG ${a.room}</b>: ${esc(a.type)} ${a.note ? '· ' + esc(a.note) : ''}<br>
            <small>${fmtT(a.t)} · ${a.st === 1 ? 'Đã tiếp nhận bởi: ' + esc(a.by) : 'Đang chờ xử lý gấp!'}</small>
          </div>
          <div class="act" style="margin:0">
            ${a.st === 0 ? `<button class="bt sm" style="background:#fff;color:#000" onclick="doiAlert('${a.id}', 1)">Tiếp nhận</button>` : ''}
            <button class="bt success sm" onclick="doiAlert('${a.id}', 2)">✓ Đã xử lý xong</button>
          </div>
        </div>
      `).join('')}
    </div>
  `;
}

function guestAlerts() {
  const L = ALR.filter(a => a.room === G && a.st < 2);
  if (!L.length) return '';
  return `
    <div class="card" style="margin-bottom:14px;border-color:var(--bz);background:color-mix(in srgb, var(--bz) 8%, transparent)">
      ${L.map(a => `
        🚨 <b>${esc(a.type)}</b> (${fmtT(a.t)}):
        ${a.st === 1 ? '<b style="color:var(--ok)">Nhân viên đã tiếp nhận và đang đến</b>' : '<span style="color:var(--bz)">Đã phát tín hiệu đến toàn bộ lễ tân...</span>'}
      `).join('<br>')}
    </div>
  `;
}

/* ==========================================================================
   Giao Diện Dành Riêng Cho Khách Hàng Quét Mã QR Phòng (#phong-X)
   ========================================================================== */

function qty(id, d) {
  cart[id] = Math.max(0, (cart[id] || 0) + d);
  render();
}

function guiDon() {
  const now = Date.now();
  if (now - lastOrderTs < 10000) {
    const wait = Math.ceil((10000 - (now - lastOrderTs)) / 1000);
    toast(`⏳ Bạn vừa gửi đơn xong! Vui lòng đợi ${wait}s trước khi gửi đơn tiếp theo.`);
    return;
  }
  const activeItems = S.menu.filter(m => (cart[m.id] || 0) > 0).map(m => ({
    n: m.n,
    q: cart[m.id],
    p: m.p
  }));

  if (!activeItems.length) {
    toast('Vui lòng bấm chọn số lượng món bạn muốn gọi!');
    return;
  }

  lastOrderTs = now;
  const tot = activeItems.reduce((t, i) => t + i.q * i.p, 0);

  put('orders', {
    id: newId('o'),
    room: G,
    items: activeItems,
    tot,
    t: Date.now(),
    st: 0
  });

  cart = {};
  toast('Đã gửi đơn gọi món thành công! Bếp sẽ chuẩn bị ngay cho bạn.');
  render();
}

function ordList(L) {
  if (!L.length) return '<p class="mut" style="text-align:center;padding:14px">Bạn chưa có đơn gọi món nào.</p>';
  return L.map(o => `
    <div class="card" style="margin-bottom:10px">
      <div class="top">
        <span class="mut">${fmtT(o.t)}</span>
        <span class="bd ${SC[o.st]}">${ST[o.st]}</span>
      </div>
      <div class="gi">
        ${o.items.map(i => `${i.q} × ${esc(i.n)}`).join(', ')}
      </div>
      <div style="text-align:right">
        Tổng tiền: <b style="color:var(--gold);font-size:16px">${money(o.tot)}</b>
      </div>
    </div>
  `).join('');
}

function guestInactiveQRHTML(currentRoom) {
  const s = S.settings || DEFAULT_SETTINGS;
  const statusName = currentRoom ? TT[currentRoom.tt] : 'Chưa xác định';
  const statusClass = currentRoom ? TT_CLASS[currentRoom.tt] : 's1';

  return `
    <header>
      <div class="hd">
        ${BRAND}
        <span class="sp"></span>
        <span class="bd ${statusClass}" style="font-size:13px;padding:4px 12px">
          Phòng ${G} (${statusName})
        </span>
        <button class="bt icon-btn sm" onclick="toggleTheme()" title="Sáng / Tối">🌓</button>
      </div>
    </header>

    <main style="max-width:540px;margin:32px auto;text-align:center">
      <div class="card" style="padding:36px 24px;border-top:4px solid var(--wn);box-shadow:var(--shadow)">
        <div style="width:72px;height:72px;margin:0 auto 16px;border-radius:50%;background:rgba(234,179,8,0.15);display:flex;align-items:center;justify-content:center;font-size:36px">
          🔒
        </div>
        <h2 style="font-family:Georgia,serif;font-size:22px;margin:0 0 10px;color:var(--tx)">
          MÃ QR PHÒNG ${G} CHƯA KÍCH HOẠT
        </h2>
        <p class="mut" style="font-size:15px;line-height:1.6;margin:0 auto 20px;max-width:440px">
          Dịch vụ gọi món tại phòng, chat lễ tân và tiện ích qua mã QR chỉ có hiệu lực sau khi quý khách đã hoàn tất thủ tục <b>Check-in (nhận phòng)</b> tại quầy lễ tân.
        </p>

        <div style="background:color-mix(in srgb, var(--bd) 35%, transparent);border-radius:12px;padding:16px;text-align:left;margin-bottom:24px;font-size:14px;line-height:1.7">
          <div style="display:flex;justify-content:space-between;margin-bottom:6px">
            <span class="mut">Số phòng:</span>
            <b>Phòng ${G} (${currentRoom ? currentRoom.loai : ''})</b>
          </div>
          <div style="display:flex;justify-content:space-between;margin-bottom:6px">
            <span class="mut">Trạng thái phòng:</span>
            <span class="bd ${statusClass}">${statusName}</span>
          </div>
          <div style="display:flex;justify-content:space-between;margin-bottom:6px">
            <span class="mut">Hotline Lễ tân:</span>
            <b><a href="tel:${esc(s.hotline)}" style="color:var(--gold)">${esc(s.hotline || '0900 000 000')}</a></b>
          </div>
          <div style="display:flex;justify-content:space-between">
            <span class="mut">Giờ nhận phòng tiêu chuẩn:</span>
            <span>14:00 · Phục vụ 24/7</span>
          </div>
        </div>

        <div style="display:flex;gap:10px;justify-content:center;flex-wrap:wrap">
          <button class="bt pr" onclick="location.reload()">🔄 Kiểm tra lại trạng thái</button>
          <a href="index.html" class="bt">🏨 Về trang chủ</a>
        </div>
      </div>
    </main>
  `;
}

let guestMenuCat = 'all';

function setGuestMenuCat(c) {
  guestMenuCat = c;
  render();
}

let lastQuickReqTs = 0;
let lastOrderTs = 0;
let lastGuestChatTs = 0;

function quickRoomReq(label, msgText) {
  const now = Date.now();
  if (now - lastQuickReqTs < 15000) {
    const wait = Math.ceil((15000 - (now - lastQuickReqTs)) / 1000);
    toast(`⏳ Vui lòng đợi ${wait} giây trước khi gửi yêu cầu tiếp theo!`);
    return;
  }
  lastQuickReqTs = now;
  put('chat', {
    id: newId('c'),
    room: G,
    from: 'khach',
    name: `Khách P.${G}`,
    text: `🛎️ [Yêu cầu nhanh] ${msgText}`,
    t: now
  });
  chatActiveMap[G] = now;
  toast(`✅ Đã gửi yêu cầu "${label}" tới Lễ tân!`);
  render();
}

function viewGuestBillModal() {
  const currentRoom = room(G);
  const k = currentRoom && currentRoom.k ? currentRoom.k : {
    ten: 'Khách lưu trú (Chế độ Demo)',
    ngay: new Date().toLocaleDateString('en-CA'),
    gioVao: '14:00',
    kieu: 'ngay',
    sl: 1,
    pp: 0,
    coc: 0
  };
  const isDay = k.kieu !== 'gio';
  const dg = currentRoom ? (isDay ? currentRoom.gn : currentRoom.gg) : 300000;
  const sl = k.sl || 1;
  const discRate = (isDay && sl >= 3) ? 0.15 : 0;
  const tp = Math.round(sl * dg * (1 - discRate));

  const roomOrders = ORD.filter(o =>
    Number(o.room) === Number(G) && o.st !== 3 &&
    (!k.checkinTime || !o.t || o.t >= k.checkinTime)
  );
  const qrTot = roomOrders.reduce((s, o) => s + (o.tot || 0), 0);
  const chargedQr = roomOrders.filter(o => o.charged).reduce((s, o) => s + (o.tot || 0), 0);
  const servTot = Math.max(0, (k.pp || 0) - chargedQr);
  const tong = tp + servTot + qrTot;
  const conLai = Math.max(0, tong - (k.coc || 0));

  modal(
    `🧾 Tạm Tính Chi Phí Lưu Trú — Phòng ${G}`,
    `
    <div style="background:color-mix(in srgb, var(--bd) 25%, transparent);padding:12px;border-radius:10px;font-size:13.5px;line-height:1.7">
      <div style="display:flex;justify-content:space-between">
        <span class="mut">Khách hàng:</span><b>${esc(k.ten)}</b>
      </div>
      <div style="display:flex;justify-content:space-between">
        <span class="mut">Thời gian nhận phòng:</span><b>${fmtD(k.ngay)} (${esc(k.gioVao || '14:00')})</b>
      </div>
      <div style="display:flex;justify-content:space-between;border-top:1px dashed var(--bd);margin-top:6px;padding-top:6px">
        <span>Tiền phòng (${sl} ${isDay ? 'ngày' : 'giờ'} × ${money(dg)}${discRate ? ' · Giảm 15%' : ''}):</span>
        <b>${money(tp)}</b>
      </div>
      <div style="display:flex;justify-content:space-between">
        <span>Dịch vụ lễ tân (Giặt ủi, thuê xe...):</span>
        <b>${money(servTot)}</b>
      </div>
      <div style="display:flex;justify-content:space-between">
        <span>Đồ ăn / uống gọi qua QR (${roomOrders.length} đơn):</span>
        <b>${money(qrTot)}</b>
      </div>
      ${k.coc ? `<div style="display:flex;justify-content:space-between;color:var(--ok)"><span>Đã đặt cọc trước:</span><b>-${money(k.coc)}</b></div>` : ''}
      <div style="display:flex;justify-content:space-between;border-top:2px solid var(--bd);margin-top:8px;padding-top:8px;font-size:16px">
        <b>Tổng dự kiến cần thanh toán:</b>
        <b style="color:var(--gold)">${money(conLai)}</b>
      </div>
    </div>
    `,
    null,
    null,
    'Đóng'
  );
}

function guestHTML() {
  const currentRoom = room(G);

  // Chỉ khi phòng đã Check-in (tt === 2: Đang ở) thì quét QR mới có hiệu lực
  if (!DEMO_MODE && (!currentRoom || currentRoom.tt !== 2)) {
    return guestInactiveQRHTML(currentRoom);
  }

  // Bảo mật chống đoán URL #phong-1..25: yêu cầu Token trong mã QR hoặc 4 số cuối SĐT khách đang lưu trú
  if (!DEMO_MODE && !isGuestRoomVerified(currentRoom)) {
    return `
      <header>
        <div class="hd">
          ${BRAND}
          <span class="sp"></span>
          <span class="bd s0" style="font-size:13px;padding:4px 12px">Phòng ${G} (${currentRoom.loai})</span>
          <button class="bt icon-btn sm" onclick="toggleTheme()" aria-label="Chuyển giao diện Sáng / Tối" title="Sáng / Tối">🌓</button>
        </div>
      </header>
      <main style="max-width:460px;margin:36px auto;text-align:center">
        <div class="card" style="padding:28px 22px;border-top:4px solid var(--gold)">
          <div style="font-size:36px;margin-bottom:8px">🔐</div>
          <h2 style="font-family:Georgia,serif;font-size:20px;margin:0 0 8px">Xác Thực Khách Lưu Trú Phòng ${G}</h2>
          <p class="mut" style="font-size:13.5px;line-height:1.6;margin:0 0 16px">Để bảo vệ quyền riêng tư và tránh gọi món nhầm phòng, Quý khách vui lòng quét trực tiếp mã QR đặt tại bàn trong phòng hoặc nhập <b>4 số cuối SĐT</b> đã đăng ký khi Check-in.</p>
          <input id="qr_pin_inp" type="tel" maxlength="6" placeholder="Nhập 4 số cuối SĐT (VD: 6789)" style="text-align:center;font-size:16px;font-weight:700;letter-spacing:2px;margin-bottom:12px" onkeydown="if(event.key==='Enter')verifyGuestRoomPin(${G})">
          <button class="bt pr" style="width:100%;padding:11px" onclick="verifyGuestRoomPin(${G})">Xác Nhận Truy Cập Phòng ${G}</button>
        </div>
      </main>
    `;
  }

  const tot = S.menu.reduce((t, m) => t + (cart[m.id] || 0) * m.p, 0);
  const availMenu = S.menu.filter(m => m.st && m.cat !== 'serv' && (guestMenuCat === 'all' || m.cat === guestMenuCat));

  return `
    <header>
      <div class="hd">
        ${BRAND}
        <span class="sp"></span>
        <button class="bt sm" onclick="viewGuestBillModal()" title="Xem tạm tính hóa đơn phòng">🧾 Xem Bill tạm tính</button>
        <span class="bd ${DEMO_MODE ? 's1' : 's0'}" style="font-size:14px;padding:4px 12px">
          ${DEMO_MODE ? 'THỬ NGHIỆM · ' : ''}Phòng ${G} (${currentRoom ? currentRoom.loai : ''})
        </span>
        <button class="bt icon-btn sm" onclick="toggleTheme()" title="Sáng / Tối">🌓</button>
      </div>
    </header>

    <main>
      ${DEMO_MODE ? '<div class="card" style="margin-bottom:14px;text-align:center;border-color:var(--wn)">🧪 Chế độ thử nghiệm QR — bỏ qua trạng thái check-in.</div>' : ''}
      <button class="sos" onclick="baoKC()">🚨 BÁO ĐỘNG KHẨN CẤP / CẦN TRỢ GIÚP</button>
      ${guestAlerts()}

      <!-- Tiện ích 1 chạm tại phòng -->
      <div class="card" style="margin-bottom:14px">
        <div class="top" style="margin-bottom:8px">
          <div>
            <h3 style="margin:0;font-size:16px">🛎️ Yêu Cầu Dịch Vụ Nhanh (1 Chạm)</h3>
            <span class="mut" style="font-size:12.5px">Bấm để gửi yêu cầu trực tiếp lên quầy Lễ tân &amp; Buồng phòng</span>
          </div>
        </div>
        <div style="display:flex;gap:8px;flex-wrap:wrap">
          <button class="bt sm" onclick="quickRoomReq('Dọn vệ sinh phòng', 'Nhờ buồng phòng lên dọn vệ sinh giúp phòng mình nhé!')">🧹 Dọn vệ sinh phòng</button>
          <button class="bt sm" onclick="quickRoomReq('Thêm khăn tắm & nước suối', 'Cho phòng mình xin thêm khăn tắm sạch và 2 chai nước suối ạ!')">🧺 Thêm khăn &amp; nước</button>
          <button class="bt sm" onclick="quickRoomReq('Gửi đồ giặt ủi', 'Phòng mình có đồ cần giặt ủi, nhờ nhân viên lên nhận giúp ạ!')">👕 Gửi đồ giặt ủi</button>
          <button class="bt sm" onclick="quickRoomReq('Yêu cầu trả phòng (Check-out)', 'Phòng mình chuẩn bị Check-out, nhờ lễ tân kiểm tra phòng và chuẩn bị hóa đơn giúp nhé!')">🧾 Chuẩn bị Check-out</button>
          <button class="bt pr sm" onclick="viewGuestBillModal()">💰 Xem tạm tính tiền phòng</button>
        </div>
      </div>

      <div class="card">
        <div class="top" style="margin-bottom:12px;flex-wrap:wrap;gap:8px">
          <div>
            <h3 style="margin:0">🍽️ Thực Đơn Ăn Uống Tại Phòng</h3>
            <span class="mut">Món ăn và thức uống sẽ được nhân viên mang đến tận phòng và tự động cộng vào hóa đơn trả phòng</span>
          </div>
          <div style="display:flex;gap:6px">
            <button class="bt sm ${guestMenuCat === 'all' ? 'pr' : ''}" onclick="setGuestMenuCat('all')">Tất cả</button>
            <button class="bt sm ${guestMenuCat === 'food' ? 'pr' : ''}" onclick="setGuestMenuCat('food')">🍜 Món ăn</button>
            <button class="bt sm ${guestMenuCat === 'drink' ? 'pr' : ''}" onclick="setGuestMenuCat('drink')">☕ Đồ uống</button>
          </div>
        </div>

        <div style="display:flex;flex-direction:column;gap:10px">
          ${availMenu.map(m => `
            <div class="top" style="padding:10px 0;border-bottom:1px solid var(--bd);gap:14px;align-items:center">
              <span class="ph" style="width:72px;height:72px;border-radius:12px;overflow:hidden;flex:none;box-shadow:0 3px 10px rgba(0,0,0,0.12)">
                <img src="${m.img || ('images/' + m.id + '.jpg')}" onerror="this.onerror=null;this.src='${m.fb || ('images/' + m.id + '.jpg')}'" alt="" style="width:100%;height:100%;object-fit:cover">
              </span>
              <div style="flex:1">
                <b style="font-size:15px">${esc(m.n)}</b><br>
                <span style="color:var(--gold);font-weight:700;font-size:15px">${money(m.p)}</span>
              </div>
              <div style="display:flex;align-items:center;gap:6px">
                <button class="bt sm" style="width:34px;height:34px;padding:0;font-size:18px" onclick="qty('${m.id}', -1)">−</button>
                <b style="min-width:26px;text-align:center;font-size:16px">${cart[m.id] || 0}</b>
                <button class="bt sm" style="width:34px;height:34px;padding:0;font-size:18px" onclick="qty('${m.id}', 1)">+</button>
              </div>
            </div>
          `).join('')}
        </div>

        <div class="top" style="margin-top:16px;padding-top:12px;border-top:2px solid var(--bd)">
          <div>
            <span class="mut">Tạm tính giỏ hàng:</span><br>
            <b style="font-size:20px;color:var(--gold)">${money(tot)}</b>
          </div>
          <button class="bt pr" style="padding:10px 20px" onclick="guiDon()">Gửi Đơn Lên Lễ Tân</button>
        </div>
      </div>

      <h3 style="margin-top:22px">📋 Đơn đã gọi của phòng bạn</h3>
      ${ordList(ORD.filter(o =>
        Number(o.room) === Number(G) &&
        (!currentRoom || !currentRoom.k || !currentRoom.k.checkinTime || !o.t || o.t >= currentRoom.k.checkinTime)
      ).sort((a, b) => b.t - a.t))}

      ${chatBox(G, 'khach')}
    </main>
  `;
}

/* --- Lắng nghe sự kiện --- */
window.addEventListener('hashchange', () => {
  readHash();
  render();
});

// Lắng nghe thay đổi Storage từ tab khác (như index.html hoặc tab lễ tân)
window.addEventListener('storage', e => {
  if (e.key === K || e.key === 'ks_web_v1') {
    load();
    refresh();
  }
  if (e.key === 'ks_invoices') {
    try {
      const nextInv = JSON.parse(e.newValue || '[]');
      if (S) {
        S.dt = mergeInvoices(S.dt, nextInv);
        refresh();
      }
    } catch (err) {}
  }
  if (e.key === 'ks_bookings') {
    try {
      BK = JSON.parse(e.newValue || '[]');
      refresh();
    } catch (err) {}
  }
  if (e.key === 'ks_orders') {
    try {
      ORD = JSON.parse(e.newValue || '[]');
      refresh();
    } catch (err) {}
  }
  if (e.key === 'ks_chat') {
    try {
      const next = JSON.parse(e.newValue || '[]');
      if (!G && cur && next.length > CHAT.length) {
        const last = next[next.length - 1];
        if (last && last.from === 'khach') {
          const label = Number(last.room) === 0 ? '👩‍💼 Khách CSKH Website 24/7' : `Phòng ${last.room}`;
          toast(`💬 Tin nhắn mới từ ${label}: "${last.text.slice(0, 45)}..."`);
          if (C == null) C = Number(last.room);
        }
      }
      CHAT = next;
      refresh();
    } catch (err) {}
  }
  if (e.key === 'ks_alerts') {
    try {
      ALR = JSON.parse(e.newValue || '[]');
      refresh();
    } catch (err) {}
  }
});

// Khởi chạy
if (dlg) {
  dlg.addEventListener('click', e => {
    if (e.target === dlg) dlg.close();
  });
}
initTheme();
load();
readHash();
render();
initDB();
