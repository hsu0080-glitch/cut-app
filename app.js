// ===== UTILITIES =====
function uuid() {
  return 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, function(c) {
    const r = Math.random() * 16 | 0;
    const v = c === 'x' ? r : (r & 0x3 | 0x8);
    return v.toString(16);
  });
}

function formatPrice(n) {
  if (!n) return '–';
  return Number(n).toLocaleString('ko-KR') + '원';
}

function formatDate(dateStr) {
  if (!dateStr) return '–';
  const d = new Date(dateStr + 'T00:00:00');
  const days = ['일', '월', '화', '수', '목', '금', '토'];
  return `${d.getFullYear()}년 ${d.getMonth() + 1}월 ${d.getDate()}일 (${days[d.getDay()]})`;
}

function todayISO() {
  const d = new Date();
  return d.toISOString().split('T')[0];
}

function escapeHtml(str) {
  if (!str) return '';
  return String(str)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

const toastContainer = document.createElement('div');
toastContainer.className = 'toast-container';
document.body.appendChild(toastContainer);

function showToast(msg, type = 'success') {
  const t = document.createElement('div');
  t.className = `toast ${type}`;
  t.textContent = msg;
  toastContainer.appendChild(t);
  setTimeout(() => t.remove(), 3000);
}

// ===== DATABASE =====
const DB = {
  load() {
    return JSON.parse(localStorage.getItem('salon_customers') || '[]');
  },
  save(customers) {
    localStorage.setItem('salon_customers', JSON.stringify(customers));
  },
  addCustomer(data) {
    const customers = this.load();
    const customer = {
      id: uuid(),
      name: data.name,
      gender: data.gender || 'female',
      phone: data.phone || '',
      memo: data.memo || '',
      createdAt: new Date().toISOString(),
      visits: []
    };
    customers.unshift(customer);
    this.save(customers);
    return customer;
  },
  updateCustomer(id, data) {
    const customers = this.load();
    const idx = customers.findIndex(c => c.id === id);
    if (idx !== -1) {
      customers[idx] = { ...customers[idx], ...data };
      this.save(customers);
      return customers[idx];
    }
    return null;
  },
  deleteCustomer(id) {
    const customers = this.load().filter(c => c.id !== id);
    this.save(customers);
  },
  addVisit(customerId, visitData) {
    const customers = this.load();
    const c = customers.find(c => c.id === customerId);
    if (!c) return null;
    const visit = {
      id: uuid(),
      date: visitData.date,
      services: visitData.services || [],
      price: visitData.price || 0,
      memo: visitData.memo || '',
      hairImageData: visitData.hairImageData || null,
      createdAt: new Date().toISOString()
    };
    if (!c.visits) c.visits = [];
    c.visits.unshift(visit);
    this.save(customers);
    return visit;
  },
  updateVisit(customerId, visitId, data) {
    const customers = this.load();
    const c = customers.find(c => c.id === customerId);
    if (!c) return null;
    const idx = (c.visits || []).findIndex(v => v.id === visitId);
    if (idx !== -1) {
      c.visits[idx] = { ...c.visits[idx], ...data };
      this.save(customers);
      return c.visits[idx];
    }
    return null;
  },
  deleteVisit(customerId, visitId) {
    const customers = this.load();
    const c = customers.find(c => c.id === customerId);
    if (c && c.visits) {
      c.visits = c.visits.filter(v => v.id !== visitId);
      this.save(customers);
    }
  }
};

const BookingDB = {
  load() {
    return JSON.parse(localStorage.getItem('salon_bookings') || '[]');
  },
  save(bookings) {
    localStorage.setItem('salon_bookings', JSON.stringify(bookings));
  },
  add(booking) {
    const b = this.load();
    b.push(booking);
    this.save(b);
  },
  deleteById(id) {
    this.save(this.load().filter(b => b.id !== id));
  }
};

// ===== STATE =====
let state = {
  selectedCustomerId: null,
  drawingMode: 'brush',
  brushColor: '#1A0A00',
  brushSize: 10,
  isDrawing: false,
  drawHistory: [],
  currentEditingCustomerId: null,
  currentEditingVisitId: null,
  searchQuery: '',
  adminTab: 'customers',
  pinInput: '',
  bStep: 1,
  bSelectedTime: ''
};

// ===== VIEW NAVIGATION =====
function showView(viewId) {
  document.querySelectorAll('.view').forEach(v => v.classList.remove('view-active'));
  document.getElementById(viewId).classList.add('view-active');
  document.getElementById(viewId).scrollTop = 0;
}

function goHome() {
  closeAllModals();
  showView('view-landing');
}

function goCustomer() {
  showView('view-customer');
  renderCustomerPage();
}

function goAdmin() {
  openModal('adminPinModal');
  state.pinInput = '';
  updatePinDisplay();
  document.getElementById('pinError').textContent = '';
}

// ===== MODAL HELPERS =====
function openModal(id) {
  document.getElementById(id).classList.add('active');
}

function closeModal(id) {
  document.getElementById(id).classList.remove('active');
}

function closeAllModals() {
  document.querySelectorAll('.modal-overlay').forEach(m => m.classList.remove('active'));
}

// ===== ADMIN PIN =====
const ADMIN_PIN = '1234';

function updatePinDisplay() {
  for (let i = 0; i < 4; i++) {
    const dot = document.getElementById('pd' + i);
    if (dot) dot.classList.toggle('filled', i < state.pinInput.length);
  }
}

function handlePinKey(num) {
  if (state.pinInput.length >= 4) return;
  state.pinInput += num;
  updatePinDisplay();
  if (state.pinInput.length === 4) {
    setTimeout(checkPin, 200);
  }
}

function checkPin() {
  if (state.pinInput === ADMIN_PIN) {
    closeModal('adminPinModal');
    state.pinInput = '';
    updatePinDisplay();
    showView('view-admin');
    renderSidebar();
    renderWelcome();
  } else {
    document.getElementById('pinError').textContent = '올바르지 않은 PIN입니다';
    const display = document.getElementById('pinDisplay');
    display.style.animation = 'shake 0.4s ease';
    setTimeout(() => { display.style.animation = ''; }, 400);
    state.pinInput = '';
    setTimeout(updatePinDisplay, 400);
  }
}

// Shake keyframe
(function() {
  const s = document.createElement('style');
  s.textContent = '@keyframes shake { 0%,100%{transform:translateX(0)} 25%{transform:translateX(-8px)} 75%{transform:translateX(8px)} }';
  document.head.appendChild(s);
})();

document.querySelectorAll('.pin-key[data-num]').forEach(btn => {
  btn.addEventListener('click', () => handlePinKey(btn.dataset.num));
});
document.getElementById('pinClear').addEventListener('click', () => {
  state.pinInput = state.pinInput.slice(0, -1);
  updatePinDisplay();
  document.getElementById('pinError').textContent = '';
});
document.getElementById('pinEnter').addEventListener('click', () => {
  if (state.pinInput.length === 4) checkPin();
});

// ===== CUSTOMER PAGE DATA =====
const SERVICES_DATA = [
  { icon: '✂️', name: '커트', desc: '트렌디한 스타일부터 클래식까지 얼굴형에 맞는 완벽한 커트.', prices: [{ label: '여성', val: '30,000원~' }, { label: '남성', val: '18,000원~' }], featured: false },
  { icon: '🎨', name: '염색', desc: '최고급 염모제로 두피 손상 없이 원하는 컬러를 완성합니다.', prices: [{ label: '전체', val: '80,000원~' }, { label: '부분', val: '40,000원~' }], featured: true },
  { icon: '🌀', name: '펌', desc: '자연스러운 웨이브부터 매직 스트레이트까지.', prices: [{ label: '기본', val: '70,000원~' }, { label: '매직', val: '90,000원~' }], featured: false },
  { icon: '💆', name: '두피 케어', desc: '전문 두피 진단부터 맞춤형 케어로 건강한 두피 환경.', prices: [{ label: '기본', val: '50,000원~' }, { label: '프리미엄', val: '90,000원~' }], featured: false },
  { icon: '✨', name: '트리트먼트', desc: '손상된 모발을 집중 케어하여 윤기 있는 머릿결로.', prices: [{ label: '기본', val: '30,000원~' }, { label: '집중', val: '60,000원~' }], featured: false },
  { icon: '👰', name: '웨딩·행사', desc: '특별한 날을 더욱 빛나게 할 업스타일과 웨딩 패키지.', prices: [{ label: '업스타일', val: '60,000원~' }, { label: '웨딩', val: '150,000원~' }], featured: false }
];

const STYLISTS_DATA = [
  { name: '김지은', role: '수석 디자이너', exp: '12년', tags: ['커트', '염색', '펌'], rating: '5.0', gradient: 'linear-gradient(135deg, #f093fb, #f5576c)' },
  { name: '이민준', role: '컬러 전문', exp: '8년', tags: ['염색', '탈색', '하이라이트'], rating: '4.9', gradient: 'linear-gradient(135deg, #4facfe, #00f2fe)' },
  { name: '박서연', role: '펌 전문', exp: '6년', tags: ['펌', '매직', '웨이브'], rating: '4.8', gradient: 'linear-gradient(135deg, #43e97b, #38f9d7)' },
  { name: '최현우', role: '남성 전문', exp: '5년', tags: ['남성커트', '바버', '그루밍'], rating: '4.9', gradient: 'linear-gradient(135deg, #fa709a, #fee140)' }
];

function renderCustomerPage() {
  const grid = document.getElementById('servicesGrid');
  if (grid) {
    grid.innerHTML = SERVICES_DATA.map(s => `
      <div class="svc-card${s.featured ? ' svc-card-featured' : ''}">
        ${s.featured ? '<div class="svc-badge">인기</div>' : ''}
        <div class="svc-icon">${s.icon}</div>
        <h3>${s.name}</h3>
        <p>${s.desc}</p>
        <div class="svc-prices">
          ${s.prices.map(p => `
            <div class="svc-price-row">
              <span class="svc-plabel">${p.label}</span>
              <span class="svc-pval">${p.val}</span>
            </div>
          `).join('')}
        </div>
        <button class="svc-book-btn" onclick="openBookingWithService('${s.name}')">예약하기</button>
      </div>
    `).join('');
  }

  const sg = document.getElementById('stylistsGrid');
  if (sg) {
    sg.innerHTML = STYLISTS_DATA.map(s => `
      <div class="stylist-card-cust">
        <div class="stylist-avatar-cust" style="background:${s.gradient}">${s.name[0]}</div>
        <h3>${s.name}</h3>
        <p class="stylist-role-cust">${s.role}</p>
        <p class="stylist-exp-cust">경력 ${s.exp}</p>
        <div class="stylist-tags-cust">
          ${s.tags.map(t => `<span>${t}</span>`).join('')}
        </div>
        <div class="stylist-rating-cust">⭐ ${s.rating}</div>
        <button class="svc-book-btn" style="margin-top:0.8rem" onclick="openBookingWithStylist('${s.name}')">이 디자이너로 예약</button>
      </div>
    `).join('');
  }
}

// ===== CUSTOMER BOOKING FLOW =====
let bookingState = { service: '', stylist: '', date: '', time: '', step: 1 };

function openBooking() {
  bookingState = { service: '', stylist: '', date: '', time: '', step: 1 };
  const fields = ['bService', 'bStylist', 'bName', 'bPhone', 'bRequest'];
  fields.forEach(id => {
    const el = document.getElementById(id);
    if (el) el.value = '';
  });

  const bDate = document.getElementById('bDate');
  if (bDate) {
    const minDate = new Date();
    minDate.setDate(minDate.getDate() + 1);
    bDate.min = minDate.toISOString().split('T')[0];
    bDate.value = '';
  }

  const bTimeSlots = document.getElementById('bTimeSlots');
  if (bTimeSlots) bTimeSlots.innerHTML = '';

  showBStep(1);
  openModal('bookingModal');
}

function openBookingWithService(serviceName) {
  openBooking();
  const sel = document.getElementById('bService');
  if (sel) {
    const key = serviceName.split(' ')[0];
    for (let opt of sel.options) {
      if (opt.value && opt.value.startsWith(key)) {
        sel.value = opt.value;
        break;
      }
    }
  }
}

function openBookingWithStylist(stylistName) {
  openBooking();
  const sel = document.getElementById('bStylist');
  if (sel) sel.value = stylistName;
}

function showBStep(n) {
  bookingState.step = n;
  document.querySelectorAll('.bstep').forEach(el => el.classList.add('hidden'));

  let target;
  if (n === 'success') {
    target = document.getElementById('bstep-success');
  } else {
    target = document.getElementById('bstep' + n);
  }
  if (target) target.classList.remove('hidden');

  for (let i = 1; i <= 3; i++) {
    const el = document.getElementById('bstep' + i + '-indicator');
    if (!el) continue;
    el.classList.remove('active', 'done');
    if (i === n) el.classList.add('active');
    else if (typeof n === 'number' && i < n) el.classList.add('done');
  }
}

function bNextStep(n) {
  if (n === 2) {
    if (!document.getElementById('bService').value) {
      showToast('서비스를 선택해주세요', 'error');
      return;
    }
    generateTimeSlots();
  }
  if (n === 3) {
    if (!document.getElementById('bDate').value) {
      showToast('날짜를 선택해주세요', 'error');
      return;
    }
    if (!bookingState.time) {
      showToast('시간을 선택해주세요', 'error');
      return;
    }
  }
  showBStep(n);
}

function generateTimeSlots() {
  const container = document.getElementById('bTimeSlots');
  if (!container) return;
  const times = ['10:00', '10:30', '11:00', '11:30', '12:00', '13:00', '13:30', '14:00', '14:30', '15:00', '15:30', '16:00', '16:30', '17:00', '17:30', '18:00', '18:30', '19:00', '19:30'];
  bookingState.time = '';
  container.innerHTML = times.map(t => {
    const disabled = Math.random() < 0.25;
    return `<button class="time-slot${disabled ? ' disabled' : ''}" ${disabled ? 'disabled' : ''} onclick="selectBTime('${t}',this)">${t}</button>`;
  }).join('');
}

function selectBTime(time, el) {
  document.querySelectorAll('#bTimeSlots .time-slot').forEach(s => s.classList.remove('selected'));
  el.classList.add('selected');
  bookingState.time = time;
}

const bDateEl = document.getElementById('bDate');
if (bDateEl) {
  bDateEl.addEventListener('change', function() {
    if (this.value) generateTimeSlots();
  });
}

function submitBooking() {
  const name = document.getElementById('bName').value.trim();
  const phone = document.getElementById('bPhone').value.trim();
  if (!name || !phone) {
    showToast('이름과 전화번호를 입력해주세요', 'error');
    return;
  }
  const booking = {
    id: 'B' + Date.now(),
    name,
    phone,
    service: document.getElementById('bService').value,
    stylist: document.getElementById('bStylist').value || '자동 배정',
    date: document.getElementById('bDate').value,
    time: bookingState.time,
    request: document.getElementById('bRequest').value,
    createdAt: new Date().toISOString(),
    status: '예약확정'
  };
  BookingDB.add(booking);

  const dateStr = formatDate(booking.date);
  const confirmBox = document.getElementById('bookingConfirmBox');
  if (confirmBox) {
    confirmBox.innerHTML = `
      <div>📋 <strong>예약번호</strong> : ${booking.id}</div>
      <div>✂️ <strong>서비스</strong> : ${booking.service.split('-').join(' ')}</div>
      <div>💇 <strong>스타일리스트</strong> : ${escapeHtml(booking.stylist)}</div>
      <div>📅 <strong>날짜</strong> : ${dateStr}</div>
      <div>🕐 <strong>시간</strong> : ${booking.time}</div>
      <div>👤 <strong>예약자</strong> : ${escapeHtml(booking.name)}</div>
    `;
  }
  showBStep('success');
}

function lookupBookings() {
  const phone = document.getElementById('lookupPhone').value.trim();
  if (!phone) {
    showToast('전화번호를 입력해주세요', 'error');
    return;
  }
  const bookings = BookingDB.load().filter(b =>
    b.phone.replace(/-/g, '').includes(phone.replace(/-/g, ''))
  );
  const result = document.getElementById('lookupResult');
  if (!result) return;

  if (bookings.length === 0) {
    result.innerHTML = '<p style="text-align:center;color:#888;padding:2rem">해당 전화번호로 등록된 예약이 없습니다.</p>';
    return;
  }

  result.innerHTML = bookings
    .sort((a, b) => b.date.localeCompare(a.date))
    .map(b => {
      const cancelled = b.status === '취소';
      return `
        <div class="lookup-card">
          <div class="lookup-card-header">
            <span class="lookup-status${cancelled ? ' cancelled' : ''}">${b.status}</span>
            <span class="lookup-date">${formatDate(b.date)} ${b.time}</span>
          </div>
          <div class="lookup-card-body">
            <p><strong>${b.service.split('-').join(' ')}</strong></p>
            <p>스타일리스트: ${escapeHtml(b.stylist)}</p>
            ${b.request ? `<p class="lookup-request">요청: ${escapeHtml(b.request)}</p>` : ''}
          </div>
          <div class="lookup-card-id">예약번호: ${b.id}</div>
        </div>
      `;
    }).join('');
}

// ===== ADMIN TAB SWITCHING =====
function switchAdminTab(tab) {
  state.adminTab = tab;
  document.querySelectorAll('.sidebar-tab').forEach(t => {
    t.classList.toggle('active', t.dataset.tab === tab);
  });

  const searchSection = document.getElementById('searchSection');
  const customerList = document.getElementById('customerList');

  if (tab === 'customers') {
    if (searchSection) searchSection.style.display = '';
    if (customerList) customerList.style.display = '';
    if (state.selectedCustomerId) {
      renderCustomerDetail(state.selectedCustomerId);
    } else {
      renderWelcome();
    }
  } else {
    if (searchSection) searchSection.style.display = 'none';
    if (customerList) customerList.style.display = 'none';
    renderBookingsDashboard();
  }
}

function formatMonthShort(dateStr) {
  const months = ['1월', '2월', '3월', '4월', '5월', '6월', '7월', '8월', '9월', '10월', '11월', '12월'];
  const d = new Date(dateStr + 'T00:00:00');
  return months[d.getMonth()];
}

function renderBookingsDashboard() {
  const bookings = BookingDB.load().sort((a, b) => b.date.localeCompare(a.date));
  const today = todayISO();
  const upcoming = bookings.filter(b => b.date >= today && b.status !== '취소');
  const past = bookings.filter(b => b.date < today || b.status === '취소');

  const mc = document.getElementById('mainContent');
  if (!mc) return;

  mc.innerHTML = `
    <div class="customer-detail">
      <div style="background:white;border-radius:16px;padding:20px 24px;box-shadow:var(--shadow-sm);margin-bottom:16px;">
        <h2 style="font-size:18px;font-weight:700;margin-bottom:16px;color:var(--admin-text);">📅 예약 현황</h2>
        <div style="display:grid;grid-template-columns:repeat(3,1fr);gap:12px;margin-bottom:20px;">
          <div style="background:#f8f9fa;border-radius:10px;padding:12px;text-align:center">
            <div style="font-size:24px;font-weight:800;color:var(--accent)">${upcoming.length}</div>
            <div style="font-size:11px;color:#888">예정된 예약</div>
          </div>
          <div style="background:#f8f9fa;border-radius:10px;padding:12px;text-align:center">
            <div style="font-size:24px;font-weight:800;color:var(--success)">${bookings.filter(b => b.date === today).length}</div>
            <div style="font-size:11px;color:#888">오늘 예약</div>
          </div>
          <div style="background:#f8f9fa;border-radius:10px;padding:12px;text-align:center">
            <div style="font-size:24px;font-weight:800;color:var(--blue)">${bookings.length}</div>
            <div style="font-size:11px;color:#888">전체 예약</div>
          </div>
        </div>
        <h3 style="font-size:14px;font-weight:700;margin-bottom:12px;color:#333">예정된 예약</h3>
        ${upcoming.length === 0 ? '<p style="color:#888;text-align:center;padding:20px">예정된 예약이 없습니다</p>' :
          upcoming.map(b => renderBookingRow(b)).join('')}
        ${past.length > 0 ? `
          <h3 style="font-size:14px;font-weight:700;margin:16px 0 12px;color:#333">지난 예약</h3>
          ${past.map(b => renderBookingRow(b)).join('')}
        ` : ''}
      </div>
    </div>
  `;
}

function renderBookingRow(b) {
  const isCancelled = b.status === '취소';
  const day = b.date ? b.date.split('-')[2] : '?';
  const monthStr = b.date ? formatMonthShort(b.date) : '';
  return `
    <div style="border:1px solid #eee;border-radius:10px;padding:12px 14px;margin-bottom:8px;display:flex;align-items:center;gap:12px;${isCancelled ? 'opacity:0.6' : ''}">
      <div style="background:#f0f2f5;border-radius:8px;padding:8px 12px;text-align:center;min-width:60px;">
        <div style="font-size:16px;font-weight:800;color:var(--accent)">${day}일</div>
        <div style="font-size:10px;color:#888">${monthStr}</div>
      </div>
      <div style="flex:1;min-width:0;">
        <div style="font-weight:600;font-size:13px;">${escapeHtml(b.name)}</div>
        <div style="font-size:12px;color:#888">${b.service.split('-').join(' ')} · ${b.time} · ${escapeHtml(b.stylist)}</div>
        <div style="font-size:11px;color:#aaa">${escapeHtml(b.phone)}</div>
      </div>
      <div style="display:flex;gap:6px;align-items:center;flex-shrink:0;">
        <span style="font-size:10px;padding:2px 8px;border-radius:20px;background:${isCancelled ? 'var(--danger-light)' : 'var(--success-light)'};color:${isCancelled ? 'var(--danger)' : 'var(--success)'};">${b.status}</span>
        ${!isCancelled ? `<button style="font-size:11px;border:1px solid #ddd;border-radius:6px;padding:3px 8px;background:white;cursor:pointer;color:#888" onclick="cancelBookingAdmin('${b.id}')">취소</button>` : ''}
      </div>
    </div>
  `;
}

function cancelBookingAdmin(bookingId) {
  if (!confirm('이 예약을 취소하시겠습니까?')) return;
  const bookings = BookingDB.load();
  const b = bookings.find(b => b.id === bookingId);
  if (b) { b.status = '취소'; BookingDB.save(bookings); }
  renderBookingsDashboard();
  showToast('예약이 취소되었습니다');
}

// ===== CANVAS DRAWING =====
function drawFemaleFaceTemplate(ctx) {
  ctx.clearRect(0, 0, 280, 380);
  ctx.save();

  // Skin tone fill
  const skinColor = '#F5D5B8';
  const darkSkin = '#D4A875';

  // Neck
  ctx.fillStyle = skinColor;
  ctx.beginPath();
  ctx.roundRect(115, 235, 50, 60, 4);
  ctx.fill();

  // Shoulders
  ctx.fillStyle = skinColor;
  ctx.beginPath();
  ctx.moveTo(80, 290);
  ctx.quadraticCurveTo(70, 310, 60, 340);
  ctx.lineTo(220, 340);
  ctx.quadraticCurveTo(210, 310, 200, 290);
  ctx.quadraticCurveTo(165, 280, 140, 295);
  ctx.quadraticCurveTo(115, 280, 80, 290);
  ctx.fill();

  // Face
  ctx.fillStyle = skinColor;
  ctx.beginPath();
  ctx.ellipse(140, 165, 70, 88, 0, 0, Math.PI * 2);
  ctx.fill();

  // Ear (left)
  ctx.beginPath();
  ctx.ellipse(72, 165, 10, 15, 0, 0, Math.PI * 2);
  ctx.fillStyle = darkSkin;
  ctx.fill();

  // Ear (right)
  ctx.beginPath();
  ctx.ellipse(208, 165, 10, 15, 0, 0, Math.PI * 2);
  ctx.fill();

  // Face outline
  ctx.strokeStyle = '#C4956A';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.ellipse(140, 165, 70, 88, 0, 0, Math.PI * 2);
  ctx.stroke();

  // Eyes
  ctx.fillStyle = '#5C3D20';
  // Left eye
  ctx.beginPath();
  ctx.ellipse(115, 155, 10, 6, 0, 0, Math.PI * 2);
  ctx.fill();
  // Right eye
  ctx.beginPath();
  ctx.ellipse(165, 155, 10, 6, 0, 0, Math.PI * 2);
  ctx.fill();

  // Eye shine
  ctx.fillStyle = 'white';
  ctx.beginPath();
  ctx.arc(118, 152, 2.5, 0, Math.PI * 2);
  ctx.fill();
  ctx.beginPath();
  ctx.arc(168, 152, 2.5, 0, Math.PI * 2);
  ctx.fill();

  // Eyebrows
  ctx.strokeStyle = '#4A2C0A';
  ctx.lineWidth = 2;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(104, 143);
  ctx.quadraticCurveTo(115, 138, 126, 143);
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(154, 143);
  ctx.quadraticCurveTo(165, 138, 176, 143);
  ctx.stroke();

  // Nose
  ctx.strokeStyle = darkSkin;
  ctx.lineWidth = 1.2;
  ctx.beginPath();
  ctx.moveTo(140, 160);
  ctx.lineTo(136, 178);
  ctx.quadraticCurveTo(140, 182, 144, 178);
  ctx.stroke();

  // Lips
  ctx.fillStyle = '#E8927C';
  ctx.beginPath();
  ctx.moveTo(124, 192);
  ctx.quadraticCurveTo(140, 186, 156, 192);
  ctx.quadraticCurveTo(148, 200, 140, 201);
  ctx.quadraticCurveTo(132, 200, 124, 192);
  ctx.fill();
  ctx.strokeStyle = '#C4705A';
  ctx.lineWidth = 0.8;
  ctx.stroke();

  // Lip line
  ctx.strokeStyle = '#C4705A';
  ctx.lineWidth = 0.8;
  ctx.beginPath();
  ctx.moveTo(124, 192);
  ctx.quadraticCurveTo(140, 195, 156, 192);
  ctx.stroke();

  ctx.restore();
}

function drawMaleFaceTemplate(ctx) {
  ctx.clearRect(0, 0, 280, 380);
  ctx.save();

  const skinColor = '#E8C49A';
  const darkSkin = '#C4956A';

  // Neck (wider)
  ctx.fillStyle = skinColor;
  ctx.beginPath();
  ctx.roundRect(112, 238, 56, 58, 4);
  ctx.fill();

  // Shoulders (broader)
  ctx.fillStyle = skinColor;
  ctx.beginPath();
  ctx.moveTo(65, 285);
  ctx.quadraticCurveTo(55, 305, 45, 340);
  ctx.lineTo(235, 340);
  ctx.quadraticCurveTo(225, 305, 215, 285);
  ctx.quadraticCurveTo(175, 275, 140, 296);
  ctx.quadraticCurveTo(105, 275, 65, 285);
  ctx.fill();

  // Face (squarer jaw)
  ctx.fillStyle = skinColor;
  ctx.beginPath();
  ctx.moveTo(75, 140);
  ctx.quadraticCurveTo(75, 90, 140, 78);
  ctx.quadraticCurveTo(205, 90, 205, 140);
  ctx.lineTo(205, 195);
  ctx.quadraticCurveTo(185, 248, 140, 252);
  ctx.quadraticCurveTo(95, 248, 75, 195);
  ctx.closePath();
  ctx.fill();

  // Ears
  ctx.fillStyle = darkSkin;
  ctx.beginPath();
  ctx.ellipse(73, 168, 10, 16, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.beginPath();
  ctx.ellipse(207, 168, 10, 16, 0, 0, Math.PI * 2);
  ctx.fill();

  // Face outline
  ctx.strokeStyle = '#A87640';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.moveTo(75, 140);
  ctx.quadraticCurveTo(75, 90, 140, 78);
  ctx.quadraticCurveTo(205, 90, 205, 140);
  ctx.lineTo(205, 195);
  ctx.quadraticCurveTo(185, 248, 140, 252);
  ctx.quadraticCurveTo(95, 248, 75, 195);
  ctx.closePath();
  ctx.stroke();

  // Eyes
  ctx.fillStyle = '#3A2010';
  ctx.beginPath();
  ctx.ellipse(113, 158, 12, 7, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.beginPath();
  ctx.ellipse(167, 158, 12, 7, 0, 0, Math.PI * 2);
  ctx.fill();

  // Eye shine
  ctx.fillStyle = 'white';
  ctx.beginPath();
  ctx.arc(116, 155, 3, 0, Math.PI * 2);
  ctx.fill();
  ctx.beginPath();
  ctx.arc(170, 155, 3, 0, Math.PI * 2);
  ctx.fill();

  // Eyebrows (thicker/flatter)
  ctx.strokeStyle = '#3A2010';
  ctx.lineWidth = 3;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(100, 144);
  ctx.quadraticCurveTo(113, 140, 126, 144);
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(154, 144);
  ctx.quadraticCurveTo(167, 140, 180, 144);
  ctx.stroke();

  // Nose
  ctx.strokeStyle = darkSkin;
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.moveTo(140, 162);
  ctx.lineTo(135, 183);
  ctx.quadraticCurveTo(140, 188, 145, 183);
  ctx.stroke();

  // Lips (thinner)
  ctx.fillStyle = '#C47860';
  ctx.beginPath();
  ctx.moveTo(122, 197);
  ctx.quadraticCurveTo(140, 192, 158, 197);
  ctx.quadraticCurveTo(152, 205, 140, 206);
  ctx.quadraticCurveTo(128, 205, 122, 197);
  ctx.fill();

  ctx.strokeStyle = '#A06040';
  ctx.lineWidth = 0.8;
  ctx.beginPath();
  ctx.moveTo(122, 197);
  ctx.quadraticCurveTo(140, 200, 158, 197);
  ctx.stroke();

  ctx.restore();
}

function drawDefaultHair(ctx, gender) {
  ctx.clearRect(0, 0, 280, 380);
  ctx.save();
  ctx.fillStyle = '#2A1500';
  ctx.globalAlpha = 0.88;

  if (gender === 'male') {
    // Short hair
    ctx.beginPath();
    ctx.moveTo(76, 148);
    ctx.quadraticCurveTo(78, 68, 140, 58);
    ctx.quadraticCurveTo(202, 68, 204, 148);
    ctx.quadraticCurveTo(200, 110, 140, 104);
    ctx.quadraticCurveTo(80, 110, 76, 148);
    ctx.fill();
  } else {
    // Long hair
    ctx.beginPath();
    ctx.moveTo(70, 155);
    ctx.quadraticCurveTo(68, 72, 140, 60);
    ctx.quadraticCurveTo(212, 72, 210, 155);
    ctx.quadraticCurveTo(218, 200, 214, 270);
    ctx.quadraticCurveTo(190, 310, 185, 340);
    ctx.lineTo(175, 340);
    ctx.quadraticCurveTo(178, 300, 175, 270);
    ctx.quadraticCurveTo(190, 240, 188, 200);
    ctx.quadraticCurveTo(185, 165, 175, 145);
    ctx.quadraticCurveTo(170, 130, 140, 126);
    ctx.quadraticCurveTo(110, 130, 105, 145);
    ctx.quadraticCurveTo(95, 165, 92, 200);
    ctx.quadraticCurveTo(90, 240, 105, 270);
    ctx.quadraticCurveTo(102, 300, 105, 340);
    ctx.lineTo(95, 340);
    ctx.quadraticCurveTo(90, 310, 66, 270);
    ctx.quadraticCurveTo(62, 200, 70, 155);
    ctx.fill();
  }

  ctx.restore();
}

function getHairCtx() {
  return document.getElementById('canvasHair').getContext('2d');
}

function getCanvasPos(canvas, e) {
  const rect = canvas.getBoundingClientRect();
  const scaleX = canvas.width / rect.width;
  const scaleY = canvas.height / rect.height;
  let clientX, clientY;
  if (e.touches) {
    clientX = e.touches[0].clientX;
    clientY = e.touches[0].clientY;
  } else {
    clientX = e.clientX;
    clientY = e.clientY;
  }
  return {
    x: (clientX - rect.left) * scaleX,
    y: (clientY - rect.top) * scaleY
  };
}

function saveUndoStep() {
  const canvas = document.getElementById('canvasHair');
  state.drawHistory.push(canvas.toDataURL());
  if (state.drawHistory.length > 30) state.drawHistory.shift();
}

function undo() {
  if (state.drawHistory.length === 0) return;
  const canvas = document.getElementById('canvasHair');
  const ctx = canvas.getContext('2d');
  const prev = state.drawHistory.pop();
  const img = new Image();
  img.onload = () => {
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    ctx.drawImage(img, 0, 0);
  };
  img.src = prev;
}

function startDraw(e) {
  e.preventDefault();
  saveUndoStep();
  state.isDrawing = true;
  const canvas = document.getElementById('canvasHair');
  const ctx = canvas.getContext('2d');
  const pos = getCanvasPos(canvas, e);

  ctx.beginPath();
  ctx.moveTo(pos.x, pos.y);

  if (state.drawingMode === 'eraser') {
    ctx.globalCompositeOperation = 'destination-out';
    ctx.lineWidth = state.brushSize * 2;
  } else {
    ctx.globalCompositeOperation = 'source-over';
    ctx.strokeStyle = state.brushColor;
    ctx.lineWidth = state.brushSize;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    ctx.globalAlpha = 0.85;
  }
}

function draw(e) {
  if (!state.isDrawing) return;
  e.preventDefault();
  const canvas = document.getElementById('canvasHair');
  const ctx = canvas.getContext('2d');
  const pos = getCanvasPos(canvas, e);
  ctx.lineTo(pos.x, pos.y);
  ctx.stroke();
}

function stopDraw(e) {
  if (!state.isDrawing) return;
  state.isDrawing = false;
  const canvas = document.getElementById('canvasHair');
  const ctx = canvas.getContext('2d');
  ctx.globalCompositeOperation = 'source-over';
  ctx.globalAlpha = 1;
}

function setupDrawingCanvas() {
  const hairCanvas = document.getElementById('canvasHair');

  hairCanvas.addEventListener('mousedown', startDraw);
  hairCanvas.addEventListener('mousemove', draw);
  hairCanvas.addEventListener('mouseup', stopDraw);
  hairCanvas.addEventListener('mouseleave', stopDraw);

  hairCanvas.addEventListener('touchstart', startDraw, { passive: false });
  hairCanvas.addEventListener('touchmove', draw, { passive: false });
  hairCanvas.addEventListener('touchend', stopDraw);
}

function getCompositeImage() {
  const tempCanvas = document.createElement('canvas');
  tempCanvas.width = 280;
  tempCanvas.height = 380;
  const tempCtx = tempCanvas.getContext('2d');
  tempCtx.drawImage(document.getElementById('canvasBase'), 0, 0);
  tempCtx.drawImage(document.getElementById('canvasHair'), 0, 0);
  return tempCanvas.toDataURL('image/png');
}

// ===== ADMIN SIDEBAR =====
const AVATAR_COLORS = [
  'linear-gradient(135deg,#FF6B9D,#FF8E53)',
  'linear-gradient(135deg,#667EEA,#764BA2)',
  'linear-gradient(135deg,#43E97B,#38F9D7)',
  'linear-gradient(135deg,#FA709A,#FEE140)',
  'linear-gradient(135deg,#4FACFE,#00F2FE)',
  'linear-gradient(135deg,#F093FB,#F5576C)',
  'linear-gradient(135deg,#5EE7DF,#B490CA)',
  'linear-gradient(135deg,#FDB99B,#CF6CC9)',
];

function getAvatarColor(name) {
  let hash = 0;
  for (let i = 0; i < name.length; i++) hash += name.charCodeAt(i);
  return AVATAR_COLORS[hash % AVATAR_COLORS.length];
}

function getLastVisitDate(customer) {
  if (!customer.visits || customer.visits.length === 0) return null;
  const sorted = [...customer.visits].sort((a, b) => b.date.localeCompare(a.date));
  return sorted[0].date;
}

function renderSidebar() {
  renderCustomerList();
  renderStats();
}

function renderCustomerList() {
  const customers = DB.load();
  const query = state.searchQuery.toLowerCase();
  const filtered = query
    ? customers.filter(c =>
        c.name.toLowerCase().includes(query) ||
        (c.phone && c.phone.includes(query))
      )
    : customers;

  const list = document.getElementById('customerList');
  if (!list) return;

  if (filtered.length === 0) {
    list.innerHTML = `<div style="padding:20px 12px;text-align:center;color:rgba(255,255,255,0.35);font-size:12px;">${query ? '검색 결과 없음' : '등록된 고객 없음'}</div>`;
    return;
  }

  list.innerHTML = filtered.map(c => {
    const lastDate = getLastVisitDate(c);
    const visitCount = (c.visits || []).length;
    const isActive = c.id === state.selectedCustomerId;
    const genderIcon = c.gender === 'male' ? '👨' : '👩';

    let badgeStyle = '';
    let badgeText = '';
    if (visitCount >= 10) { badgeText = 'VIP'; badgeStyle = 'background:rgba(201,169,110,0.2);color:#D4A843'; }
    else if (visitCount >= 5) { badgeText = 'GOLD'; badgeStyle = 'background:rgba(201,169,110,0.15);color:#C9A96E'; }

    return `
      <div class="customer-item${isActive ? ' active' : ''}" onclick="selectCustomer('${c.id}')">
        <div class="customer-item-avatar" style="background:${getAvatarColor(c.name)}">${c.name[0]}</div>
        <div class="customer-item-info">
          <div class="customer-item-name">${escapeHtml(c.name)} ${genderIcon}</div>
          <div class="customer-item-meta">${lastDate ? formatDate(lastDate).slice(0, 12) + '…' : '방문 이력 없음'} · ${visitCount}회</div>
        </div>
        ${badgeText ? `<span class="customer-item-badge" style="${badgeStyle}">${badgeText}</span>` : ''}
      </div>
    `;
  }).join('');
}

function renderStats() {
  const customers = DB.load();
  const totalVisits = customers.reduce((sum, c) => sum + (c.visits || []).length, 0);
  const totalRevenue = customers.reduce((sum, c) =>
    sum + (c.visits || []).reduce((s, v) => s + (Number(v.price) || 0), 0), 0);

  const el = document.getElementById('sidebarStats');
  if (!el) return;
  el.innerHTML = `
    <div class="stat-row"><span>전체 고객</span><span>${customers.length}명</span></div>
    <div class="stat-row"><span>전체 방문</span><span>${totalVisits}회</span></div>
    <div class="stat-row"><span>누적 매출</span><span>${formatPrice(totalRevenue)}</span></div>
  `;
}

function renderWelcome() {
  const mc = document.getElementById('mainContent');
  if (!mc) return;
  const customers = DB.load();
  mc.innerHTML = `
    <div class="welcome-screen">
      <div class="welcome-icon">✂️</div>
      <h3>살롱AI 관리자 패널</h3>
      <p>고객을 선택하거나 신규 고객을 등록하세요.</p>
      <p style="margin-top:4px">현재 <strong>${customers.length}명</strong>의 고객이 등록되어 있습니다.</p>
    </div>
  `;
}

function selectCustomer(id) {
  state.selectedCustomerId = id;
  if (state.adminTab !== 'customers') {
    switchAdminTab('customers');
  }
  renderCustomerList();
  renderCustomerDetail(id);
}

function renderCustomerDetail(id) {
  const customers = DB.load();
  const c = customers.find(c => c.id === id);
  if (!c) return;

  const visits = c.visits || [];
  const totalRevenue = visits.reduce((sum, v) => sum + (Number(v.price) || 0), 0);
  const lastVisit = getLastVisitDate(c);
  const isVIP = visits.length >= 10;
  const isGold = visits.length >= 5 && visits.length < 10;

  let badge = '';
  if (isVIP) badge = '<span style="background:rgba(201,169,110,0.15);color:#C9A96E;font-size:10px;padding:2px 8px;border-radius:20px;font-weight:700;border:1px solid rgba(201,169,110,0.3)">VIP</span>';
  else if (isGold) badge = '<span style="background:rgba(201,169,110,0.1);color:#C9A96E;font-size:10px;padding:2px 8px;border-radius:20px;font-weight:700;border:1px solid rgba(201,169,110,0.2)">GOLD</span>';

  const mc = document.getElementById('mainContent');
  if (!mc) return;

  mc.innerHTML = `
    <div class="customer-detail">
      <!-- Header -->
      <div class="detail-header">
        <div class="detail-avatar" style="background:${getAvatarColor(c.name)}">${c.name[0]}</div>
        <div class="detail-info">
          <div class="detail-name">${escapeHtml(c.name)} ${c.gender === 'male' ? '👨' : '👩'} ${badge}</div>
          <div class="detail-meta">
            ${c.phone ? `<span>📞 ${escapeHtml(c.phone)}</span>` : ''}
            <span>📅 등록일: ${formatDate(c.createdAt.split('T')[0])}</span>
            ${lastVisit ? `<span>🕐 최근방문: ${formatDate(lastVisit)}</span>` : ''}
          </div>
        </div>
        <div class="detail-actions">
          <button class="btn-secondary" onclick="openNewVisit('${c.id}')">+ 방문 기록</button>
          <button class="btn-secondary" onclick="openEditCustomer('${c.id}')">✏️ 수정</button>
          <button class="btn-danger" onclick="deleteCustomer('${c.id}')">🗑</button>
        </div>
      </div>

      <!-- Stats -->
      <div class="stats-row">
        <div class="stat-card">
          <div class="stat-card-label">총 방문</div>
          <div class="stat-card-value" style="color:var(--accent)">${visits.length}<span style="font-size:14px;font-weight:400;color:var(--admin-muted)">회</span></div>
        </div>
        <div class="stat-card">
          <div class="stat-card-label">누적 매출</div>
          <div class="stat-card-value" style="font-size:16px;color:var(--success)">${formatPrice(totalRevenue)}</div>
        </div>
        <div class="stat-card">
          <div class="stat-card-label">최근 방문</div>
          <div class="stat-card-value" style="font-size:14px">${lastVisit ? formatDate(lastVisit).slice(0, 10) : '–'}</div>
        </div>
      </div>

      <!-- Memo -->
      ${c.memo ? `<div class="memo-card">💬 ${escapeHtml(c.memo)}</div>` : ''}

      <!-- Visits -->
      <div class="visits-section">
        <div class="section-title-row">
          <h3 class="section-title">방문 이력 (${visits.length}회)</h3>
          <button class="btn-primary" onclick="openNewVisit('${c.id}')">+ 새 방문 기록</button>
        </div>
        ${visits.length === 0 ? `
          <div class="empty-state">
            <div class="empty-state-icon">📋</div>
            <p>아직 방문 기록이 없습니다.</p>
            <p>+ 새 방문 기록 버튼으로 기록을 추가하세요.</p>
          </div>
        ` : visits.map(v => renderVisitCard(v, c.id)).join('')}
      </div>
    </div>
  `;
}

function renderVisitCard(v, customerId) {
  const serviceColors = {
    '커트': 'background:#DBEAFE;color:#1D4ED8',
    '염색': 'background:#FCE7F3;color:#BE185D',
    '탈색': 'background:#FEF3C7;color:#92400E',
    '펌': 'background:#D1FAE5;color:#065F46',
    '매직': 'background:#EDE9FE;color:#5B21B6',
    '트리트먼트': 'background:#CFFAFE;color:#155E75',
    '두피케어': 'background:#DCFCE7;color:#166534',
    '드라이': 'background:#FEE2E2;color:#991B1B',
  };

  return `
    <div class="visit-card" onclick="openVisitDetail('${customerId}','${v.id}')">
      <div class="visit-card-header">
        <span class="visit-date-badge">${formatDate(v.date)}</span>
        <div style="display:flex;align-items:center;gap:8px">
          ${v.price ? `<span style="font-size:12px;font-weight:700;color:var(--success)">${formatPrice(v.price)}</span>` : ''}
          ${v.hairImageData ? `<img class="visit-card-img" src="${v.hairImageData}" alt="헤어 이미지" />` : ''}
        </div>
      </div>
      <div class="visit-services">
        ${(v.services || []).map(s => `<span class="visit-service-tag" style="${serviceColors[s] || 'background:#F3F4F6;color:#374151'}">${s}</span>`).join('')}
      </div>
      ${v.memo ? `<div class="visit-memo">📝 ${escapeHtml(v.memo)}</div>` : ''}
      <div class="visit-card-meta">
        <button style="font-size:11px;border:none;background:none;color:var(--accent);cursor:pointer;padding:0" onclick="event.stopPropagation();openEditVisit('${customerId}','${v.id}')">✏️ 수정</button>
        <button style="font-size:11px;border:none;background:none;color:var(--danger);cursor:pointer;padding:0" onclick="event.stopPropagation();deleteVisit('${customerId}','${v.id}')">🗑 삭제</button>
      </div>
    </div>
  `;
}

function resetDrawingTools() {
  state.drawingMode = 'brush';
  state.brushColor = '#1A0A00';
  state.brushSize = 10;
  state.drawHistory = [];

  document.querySelectorAll('.tool-btn').forEach(b => b.classList.toggle('active', b.dataset.tool === 'brush'));
  document.querySelectorAll('.size-btn').forEach(b => b.classList.toggle('active', b.dataset.size === '10'));
  document.querySelectorAll('.color-btn').forEach(b => b.classList.toggle('active', b.dataset.color === '#1A0A00'));

  const customColor = document.getElementById('customColor');
  if (customColor) customColor.value = '#1A0A00';
}

function openNewVisit(customerId) {
  state.currentEditingCustomerId = customerId;
  state.currentEditingVisitId = null;

  const customers = DB.load();
  const c = customers.find(c => c.id === customerId);
  if (!c) return;

  const infoEl = document.getElementById('drawingCustomerInfo');
  if (infoEl) infoEl.textContent = `✍️ ${c.name} 님 방문 기록`;

  document.getElementById('visitDate').value = todayISO();
  document.getElementById('visitPrice').value = '';
  document.getElementById('visitMemo').value = '';
  document.querySelectorAll('#visitForm input[type="checkbox"]').forEach(cb => cb.checked = false);

  resetDrawingTools();

  const baseCtx = document.getElementById('canvasBase').getContext('2d');
  if (c.gender === 'male') {
    drawMaleFaceTemplate(baseCtx);
  } else {
    drawFemaleFaceTemplate(baseCtx);
  }

  const hairCtx = document.getElementById('canvasHair').getContext('2d');
  hairCtx.clearRect(0, 0, 280, 380);
  drawDefaultHair(hairCtx, c.gender);

  openModal('drawingModal');
}

function openEditVisit(customerId, visitId) {
  state.currentEditingCustomerId = customerId;
  state.currentEditingVisitId = visitId;

  const customers = DB.load();
  const c = customers.find(c => c.id === customerId);
  if (!c) return;
  const v = (c.visits || []).find(v => v.id === visitId);
  if (!v) return;

  const infoEl = document.getElementById('drawingCustomerInfo');
  if (infoEl) infoEl.textContent = `✏️ ${c.name} 님 방문 기록 수정`;

  document.getElementById('visitDate').value = v.date || todayISO();
  document.getElementById('visitPrice').value = v.price || '';
  document.getElementById('visitMemo').value = v.memo || '';
  document.querySelectorAll('#visitForm input[type="checkbox"]').forEach(cb => {
    cb.checked = (v.services || []).includes(cb.value);
  });

  resetDrawingTools();

  const baseCtx = document.getElementById('canvasBase').getContext('2d');
  if (c.gender === 'male') {
    drawMaleFaceTemplate(baseCtx);
  } else {
    drawFemaleFaceTemplate(baseCtx);
  }

  const hairCtx = document.getElementById('canvasHair').getContext('2d');
  hairCtx.clearRect(0, 0, 280, 380);

  if (v.hairImageData) {
    const img = new Image();
    img.onload = () => {
      // Draw only the hair canvas portion
      const tempCanvas = document.createElement('canvas');
      tempCanvas.width = 280; tempCanvas.height = 380;
      const tempCtx = tempCanvas.getContext('2d');
      tempCtx.drawImage(img, 0, 0);
      hairCtx.drawImage(tempCanvas, 0, 0);
    };
    img.src = v.hairImageData;
  } else {
    drawDefaultHair(hairCtx, c.gender);
  }

  openModal('drawingModal');
}

function openEditCustomer(customerId) {
  const customers = DB.load();
  const c = customers.find(c => c.id === customerId);
  if (!c) return;

  document.getElementById('inputName').value = c.name;
  document.getElementById('inputPhone').value = c.phone || '';
  document.getElementById('inputMemo').value = c.memo || '';
  document.querySelectorAll('input[name="gender"]').forEach(r => {
    r.checked = r.value === c.gender;
  });

  state.currentEditingCustomerId = customerId;

  // Change form behavior to edit mode
  const form = document.getElementById('addCustomerForm');
  const submitBtn = form.querySelector('button[type="submit"]');
  if (submitBtn) submitBtn.textContent = '수정 완료';

  // Mark as edit mode
  form.dataset.mode = 'edit';

  const modalTitle = document.querySelector('#addCustomerModal h2');
  if (modalTitle) modalTitle.textContent = '고객 정보 수정';

  openModal('addCustomerModal');
}

function deleteCustomer(id) {
  if (!confirm('이 고객의 모든 데이터가 삭제됩니다. 계속하시겠습니까?')) return;
  DB.deleteCustomer(id);
  if (state.selectedCustomerId === id) {
    state.selectedCustomerId = null;
    renderWelcome();
  }
  renderSidebar();
  showToast('고객이 삭제되었습니다');
}

function openVisitDetail(customerId, visitId) {
  const customers = DB.load();
  const c = customers.find(c => c.id === customerId);
  if (!c) return;
  const v = (c.visits || []).find(v => v.id === visitId);
  if (!v) return;

  const serviceColors = {
    '커트': 'background:#DBEAFE;color:#1D4ED8',
    '염색': 'background:#FCE7F3;color:#BE185D',
    '탈색': 'background:#FEF3C7;color:#92400E',
    '펌': 'background:#D1FAE5;color:#065F46',
    '매직': 'background:#EDE9FE;color:#5B21B6',
    '트리트먼트': 'background:#CFFAFE;color:#155E75',
    '두피케어': 'background:#DCFCE7;color:#166534',
    '드라이': 'background:#FEE2E2;color:#991B1B',
  };

  const content = document.getElementById('visitDetailContent');
  if (!content) return;

  content.innerHTML = `
    <h2 style="font-size:16px;font-weight:700;margin-bottom:16px;color:var(--admin-text)">${escapeHtml(c.name)} 님 방문 기록</h2>
    <div style="font-size:13px;color:var(--admin-muted);margin-bottom:12px">${formatDate(v.date)}</div>
    ${v.hairImageData ? `
      <div style="text-align:center;margin-bottom:16px">
        <img src="${v.hairImageData}" alt="헤어 스케치" style="max-width:100%;border-radius:12px;border:1px solid var(--admin-border);" />
      </div>
    ` : ''}
    <div style="display:flex;flex-wrap:wrap;gap:6px;margin-bottom:12px">
      ${(v.services || []).map(s => `<span class="visit-service-tag" style="${serviceColors[s] || 'background:#F3F4F6;color:#374151'}">${s}</span>`).join('')}
    </div>
    ${v.price ? `<div style="font-size:14px;font-weight:700;color:var(--success);margin-bottom:8px">💰 ${formatPrice(v.price)}</div>` : ''}
    ${v.memo ? `<div style="font-size:13px;color:var(--admin-muted);background:#f8f9fa;border-radius:8px;padding:10px;line-height:1.6">📝 ${escapeHtml(v.memo)}</div>` : ''}
    <div style="display:flex;gap:8px;margin-top:16px;justify-content:flex-end">
      <button class="btn-secondary" onclick="closeModal('visitDetailModal');openEditVisit('${customerId}','${visitId}')">✏️ 수정</button>
      <button class="btn-danger" onclick="deleteVisitFromModal('${customerId}','${visitId}')">🗑 삭제</button>
    </div>
  `;

  openModal('visitDetailModal');
}

function deleteVisit(customerId, visitId) {
  if (!confirm('이 방문 기록을 삭제하시겠습니까?')) return;
  DB.deleteVisit(customerId, visitId);
  renderCustomerDetail(customerId);
  renderStats();
  showToast('방문 기록이 삭제되었습니다');
}

function deleteVisitFromModal(customerId, visitId) {
  if (!confirm('이 방문 기록을 삭제하시겠습니까?')) return;
  closeModal('visitDetailModal');
  DB.deleteVisit(customerId, visitId);
  renderCustomerDetail(customerId);
  renderStats();
  showToast('방문 기록이 삭제되었습니다');
}

function saveVisit(e) {
  e.preventDefault();
  const customerId = state.currentEditingCustomerId;
  if (!customerId) return;

  const date = document.getElementById('visitDate').value;
  if (!date) { showToast('날짜를 입력해주세요', 'error'); return; }

  const services = Array.from(document.querySelectorAll('#visitForm input[type="checkbox"]:checked')).map(cb => cb.value);
  const price = document.getElementById('visitPrice').value;
  const memo = document.getElementById('visitMemo').value;
  const hairImageData = getCompositeImage();

  const visitData = { date, services, price: Number(price) || 0, memo, hairImageData };

  if (state.currentEditingVisitId) {
    DB.updateVisit(customerId, state.currentEditingVisitId, visitData);
    showToast('방문 기록이 수정되었습니다');
  } else {
    DB.addVisit(customerId, visitData);
    showToast('방문 기록이 저장되었습니다');
  }

  closeModal('drawingModal');
  renderCustomerDetail(customerId);
  renderSidebar();
}

// ===== EVENT LISTENERS =====

// Modal close buttons
document.querySelectorAll('.modal-close-btn, .btn-cancel[data-modal]').forEach(btn => {
  btn.addEventListener('click', () => {
    const modalId = btn.dataset.modal;
    if (modalId) closeModal(modalId);
  });
});

// Booking modal confirm close button
document.querySelectorAll('button[data-modal]').forEach(btn => {
  if (!btn.classList.contains('modal-close-btn') && !btn.classList.contains('btn-cancel')) {
    btn.addEventListener('click', () => {
      const modalId = btn.dataset.modal;
      if (modalId) closeModal(modalId);
    });
  }
});

// Overlay click to close (non-drawing modals)
document.querySelectorAll('.modal-overlay').forEach(overlay => {
  overlay.addEventListener('click', (e) => {
    if (e.target === overlay && !overlay.classList.contains('drawing-modal-overlay')) {
      overlay.classList.remove('active');
    }
  });
});

// Add / Edit customer form
document.getElementById('addCustomerForm').addEventListener('submit', (e) => {
  e.preventDefault();
  const form = e.target;
  const name = document.getElementById('inputName').value.trim();
  const phone = document.getElementById('inputPhone').value.trim();
  const memo = document.getElementById('inputMemo').value.trim();
  const gender = document.querySelector('input[name="gender"]:checked').value;

  if (!name) { showToast('이름을 입력해주세요', 'error'); return; }

  if (form.dataset.mode === 'edit' && state.currentEditingCustomerId) {
    DB.updateCustomer(state.currentEditingCustomerId, { name, phone, memo, gender });
    showToast('고객 정보가 수정되었습니다');
    closeModal('addCustomerModal');

    // Reset form
    form.dataset.mode = '';
    const submitBtn = form.querySelector('button[type="submit"]');
    if (submitBtn) submitBtn.textContent = '등록하기';
    const modalTitle = document.querySelector('#addCustomerModal h2');
    if (modalTitle) modalTitle.textContent = '신규 고객 등록';

    renderSidebar();
    if (state.selectedCustomerId === state.currentEditingCustomerId) {
      renderCustomerDetail(state.currentEditingCustomerId);
    }
    state.currentEditingCustomerId = null;
  } else {
    const c = DB.addCustomer({ name, phone, memo, gender });
    showToast(`${name} 님이 등록되었습니다`);
    closeModal('addCustomerModal');
    form.reset();
    renderSidebar();
    selectCustomer(c.id);
  }
});

// btnAddCustomer
document.getElementById('btnAddCustomer').addEventListener('click', () => {
  const form = document.getElementById('addCustomerForm');
  form.reset();
  form.dataset.mode = '';
  const submitBtn = form.querySelector('button[type="submit"]');
  if (submitBtn) submitBtn.textContent = '등록하기';
  const modalTitle = document.querySelector('#addCustomerModal h2');
  if (modalTitle) modalTitle.textContent = '신규 고객 등록';
  state.currentEditingCustomerId = null;
  openModal('addCustomerModal');
});

// Visit form submit
document.getElementById('visitForm').addEventListener('submit', saveVisit);

// Search input
document.getElementById('searchInput').addEventListener('input', (e) => {
  state.searchQuery = e.target.value;
  renderCustomerList();
});

// Undo draw
document.getElementById('btnUndoDraw').addEventListener('click', undo);

// Clear draw
document.getElementById('btnClearDraw').addEventListener('click', () => {
  const customers = DB.load();
  const c = customers.find(c => c.id === state.currentEditingCustomerId);
  const hairCtx = document.getElementById('canvasHair').getContext('2d');
  hairCtx.clearRect(0, 0, 280, 380);
  if (c) drawDefaultHair(hairCtx, c.gender);
  state.drawHistory = [];
});

// Tool buttons
document.querySelectorAll('.tool-btn').forEach(btn => {
  btn.addEventListener('click', () => {
    state.drawingMode = btn.dataset.tool;
    document.querySelectorAll('.tool-btn').forEach(b => b.classList.remove('active'));
    btn.classList.add('active');
  });
});

// Size buttons
document.querySelectorAll('.size-btn').forEach(btn => {
  btn.addEventListener('click', () => {
    state.brushSize = parseInt(btn.dataset.size);
    document.querySelectorAll('.size-btn').forEach(b => b.classList.remove('active'));
    btn.classList.add('active');
  });
});

// Color buttons
document.querySelectorAll('.color-btn').forEach(btn => {
  btn.addEventListener('click', () => {
    state.brushColor = btn.dataset.color;
    state.drawingMode = 'brush';
    document.querySelectorAll('.color-btn').forEach(b => b.classList.remove('active'));
    btn.classList.add('active');
    document.querySelectorAll('.tool-btn').forEach(b => b.classList.toggle('active', b.dataset.tool === 'brush'));
    const customColor = document.getElementById('customColor');
    if (customColor) customColor.value = btn.dataset.color;
  });
});

// Custom color input
document.getElementById('customColor').addEventListener('input', (e) => {
  state.brushColor = e.target.value;
  state.drawingMode = 'brush';
  document.querySelectorAll('.color-btn').forEach(b => b.classList.remove('active'));
  document.querySelectorAll('.tool-btn').forEach(b => b.classList.toggle('active', b.dataset.tool === 'brush'));
});

// Customer nav book buttons
document.getElementById('navBookBtn').addEventListener('click', openBooking);
document.getElementById('heroBookBtn').addEventListener('click', openBooking);

// Keyboard shortcuts
document.addEventListener('keydown', (e) => {
  if ((e.ctrlKey || e.metaKey) && e.key === 'z') {
    const drawModal = document.getElementById('drawingModal');
    if (drawModal && drawModal.classList.contains('active')) {
      e.preventDefault();
      undo();
    }
  }
  if (e.key === 'Escape') {
    const active = document.querySelector('.modal-overlay.active');
    if (active && !active.classList.contains('drawing-modal-overlay')) {
      active.classList.remove('active');
    } else if (active && active.classList.contains('drawing-modal-overlay')) {
      active.classList.remove('active');
    }
  }
});

// ===== SAMPLE DATA =====
function generateSampleData() {
  if (DB.load().length > 0) return; // Don't overwrite existing data

  const names = [
    { name: '김지현', gender: 'female', phone: '010-2345-6789', memo: '두피 민감, 화학제품 주의' },
    { name: '이수진', gender: 'female', phone: '010-3456-7890', memo: 'VIP 고객, 항상 김지은 디자이너 요청' },
    { name: '박민준', gender: 'male', phone: '010-4567-8901', memo: '' },
    { name: '최유리', gender: 'female', phone: '010-5678-9012', memo: '알레르기: 암모니아 성분' },
    { name: '정현우', gender: 'male', phone: '010-6789-0123', memo: '매달 정기 방문' },
    { name: '한소연', gender: 'female', phone: '010-7890-1234', memo: '' },
    { name: '오세준', gender: 'male', phone: '010-8901-2345', memo: '' },
  ];

  const serviceOptions = [
    ['커트'], ['염색', '커트'], ['펌'], ['트리트먼트', '커트'],
    ['커트', '드라이'], ['탈색', '염색'], ['매직', '트리트먼트'],
    ['두피케어'], ['커트', '트리트먼트', '드라이']
  ];

  const memos = [
    '자연스러운 웨이브 원하심',
    '앞머리 길이 유지해달라 하심',
    '어두운 계열 원하심',
    '전체적으로 가볍게',
    '손상 심해서 집중 케어 진행',
    '볼륨감 원하심',
    '',
    '두피 마사지 추가',
    '내추럴 브라운 톤 원하심',
  ];

  names.forEach((person, idx) => {
    const c = DB.addCustomer(person);
    const visitCount = Math.floor(Math.random() * 8) + 1;
    for (let i = 0; i < visitCount; i++) {
      const daysAgo = (visitCount - i) * 28 + Math.floor(Math.random() * 10);
      const d = new Date();
      d.setDate(d.getDate() - daysAgo);
      const dateStr = d.toISOString().split('T')[0];
      const services = serviceOptions[Math.floor(Math.random() * serviceOptions.length)];
      const price = services.length * 25000 + Math.floor(Math.random() * 4) * 10000;
      DB.addVisit(c.id, {
        date: dateStr,
        services,
        price,
        memo: memos[Math.floor(Math.random() * memos.length)],
        hairImageData: null
      });
    }
  });
}

// ===== INIT =====
function init() {
  generateSampleData();
  setupDrawingCanvas();
}

if (document.readyState === 'loading') {
  document.addEventListener('DOMContentLoaded', init);
} else {
  init();
}
