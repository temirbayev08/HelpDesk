(function () {
  'use strict';

  const STORAGE_KEY = 'helpdesk_data';
  const SETTINGS_KEY = 'helpdesk_settings';

  const STATUS_LABELS = {
    new: 'Новая',
    in_progress: 'В работе',
    completed: 'Завершена'
  };

  const PRIORITY_LABELS = {
    low: 'низкий',
    medium: 'средний',
    high: 'высокий'
  };

  const ICONS = {
    wifi: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M5 12.55a11 11 0 0 1 14.08 0"/><path d="M8.53 16.11a6 6 0 0 1 6.95 0"/><line x1="12" y1="20" x2="12.01" y2="20"/></svg>',
    printer: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><polyline points="6 9 6 2 18 2 18 9"/><path d="M6 18H4a2 2 0 0 1-2-2v-5a2 2 0 0 1 2-2h16a2 2 0 0 1 2 2v5a2 2 0 0 1-2 2h-2"/><rect x="6" y="14" width="12" height="8"/></svg>',
    monitor: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><rect x="2" y="3" width="20" height="14" rx="2"/><line x1="8" y1="21" x2="16" y2="21"/><line x1="12" y1="17" x2="12" y2="21"/></svg>'
  };

  let state = {
    tickets: [],
    commonProblems: [],
    categories: []
  };

  let settings = {
    role: 'user',
    userName: 'Иванов Иван',
    currentView: 'home',
    panelFilter: 'all',
    replyTicketId: null,
    prefillTitle: ''
  };

  let selectedPriority = 'medium';
  let photoBase64 = null;

  const $ = (sel) => document.querySelector(sel);
  const $$ = (sel) => document.querySelectorAll(sel);

  function loadSettings() {
    try {
      const saved = localStorage.getItem(SETTINGS_KEY);
      if (saved) settings = { ...settings, ...JSON.parse(saved) };
    } catch (_) { /* ignore */ }
  }

  function saveSettings() {
    localStorage.setItem(SETTINGS_KEY, JSON.stringify(settings));
  }

  function loadState() {
    const saved = localStorage.getItem(STORAGE_KEY);
    if (saved) {
      try {
        state = JSON.parse(saved);
        return;
      } catch (_) { /* fall through */ }
    }
    initFromSeed();
  }

  function saveState() {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
  }

  function initFromSeed() {
    fetch('data/tickets.json')
      .then((r) => r.json())
      .then((data) => {
        state = data;
        saveState();
        renderAll();
      })
      .catch(() => {
        state = getEmbeddedSeed();
        saveState();
        renderAll();
      });
  }

  function getEmbeddedSeed() {
    return {
      tickets: [
        {
          id: '1024',
          title: 'Не работает проектор в актовом зале',
          description: 'Проектор не включается.',
          category: 'equipment',
          priority: 'high',
          status: 'new',
          userName: 'Петров А.В.',
          room: 'Актовый зал',
          createdAt: new Date().toISOString()
        },
        {
          id: '1023',
          title: 'Закончилась бумага в принтере',
          description: 'Нет бумаги в принтере.',
          category: 'printer',
          priority: 'low',
          status: 'in_progress',
          userName: 'Смирнова Е.А.',
          room: 'Кабинет 205',
          assigneeResponse: 'Буду через 5 минут, принесу пачку.',
          createdAt: new Date().toISOString()
        },
        {
          id: '1021',
          title: 'Замена картриджа каб. 302',
          description: 'Закончился тонер.',
          category: 'printer',
          priority: 'medium',
          status: 'in_progress',
          userName: 'Иванов Иван Иванович',
          room: '302',
          createdAt: new Date().toISOString()
        }
      ],
      commonProblems: [
        { id: 'wifi', icon: 'wifi', title: 'Нет интернета', category: 'network' },
        { id: 'printer', icon: 'printer', title: 'Не печатает принтер', category: 'printer' },
        { id: 'projector', icon: 'monitor', title: 'Проектор не включается', category: 'equipment' }
      ],
      categories: [
        { value: 'network', label: 'Сеть и интернет' },
        { value: 'printer', label: 'Принтер и печать' },
        { value: 'computer', label: 'Компьютер' },
        { value: 'equipment', label: 'Оборудование' },
        { value: 'software', label: 'Программы' },
        { value: 'other', label: 'Другое' }
      ]
    };
  }

  function getInitials(name) {
    if (!name) return '?';
    const parts = name.trim().split(/\s+/);
    if (parts.length >= 2) {
      return (parts[0][0] + parts[1][0]).toUpperCase();
    }
    return name.slice(0, 2).toUpperCase();
  }

  function formatDate(iso) {
    const d = new Date(iso);
    const now = new Date();
    const isToday =
      d.getDate() === now.getDate() &&
      d.getMonth() === now.getMonth() &&
      d.getFullYear() === now.getFullYear();
    const time = d.toLocaleTimeString('ru-RU', { hour: '2-digit', minute: '2-digit' });
    if (isToday) return `Сегодня, ${time}`;
    return d.toLocaleDateString('ru-RU', { day: 'numeric', month: 'short' }) + `, ${time}`;
  }

  function nextTicketId() {
    const ids = state.tickets.map((t) => parseInt(t.id, 10)).filter((n) => !isNaN(n));
    const max = ids.length ? Math.max(...ids) : 1020;
    return String(max + 1);
  }

  function getTicketById(id) {
    const clean = String(id).replace(/^#/, '').replace(/^TKT-[\w-]+-/, '');
    return state.tickets.find((t) => t.id === clean || t.id === id);
  }

  function showToast(msg) {
    const el = $('#toast');
    el.textContent = msg;
    el.classList.add('toast--show');
    setTimeout(() => el.classList.remove('toast--show'), 2800);
  }

  function navigate(view) {
    settings.currentView = view;
    saveSettings();

    $$('.view').forEach((v) => v.classList.remove('view--active'));
    const target = $(`#view-${view}`);
    if (target) target.classList.add('view--active');

    updateHeader(view);
    updateNav(view);
    renderAll();
  }

  function updateHeader(view) {
    const titles = {
      home: 'IT Help Desk',
      create: 'Новая заявка',
      status: 'Статус заявки',
      'my-tickets': 'Мои заявки',
      panel: 'Панель IT',
      profile: 'Профиль'
    };
    $('#headerTitle').textContent = titles[view] || 'IT Help Desk';

    $('#headerIconBell').classList.toggle('hidden', view === 'create' || settings.role === 'it');
    $('#headerIconClose').classList.toggle('hidden', view !== 'create');
    $('#headerIconFilter').classList.toggle('hidden', view !== 'panel' || settings.role !== 'it');

    $('#navUser').classList.toggle('hidden', settings.role === 'it');
    $('#navIt').classList.toggle('hidden', settings.role !== 'it');

    if (settings.role === 'it' && (view === 'home' || view === 'create' || view === 'status' || view === 'my-tickets')) {
      navigate('panel');
    }
  }

  function updateNav(view) {
    const navId = settings.role === 'it' ? '#navIt' : '#navUser';
    $$(`${navId} .nav-item`).forEach((item) => {
      const nav = item.dataset.nav;
      const isFab = item.classList.contains('nav-item--fab');
      const active =
        (nav === view) ||
        (isFab && view === 'create') ||
        (nav === 'panel' && view === 'panel');
      item.classList.toggle('nav-item--active', active && !isFab);
      if (isFab) item.classList.toggle('nav-item--active', view === 'create');
    });
  }

  function updateRoleUI(role) {
    $('#profileRoleText').textContent = role === 'it' ? 'IT-специалист' : 'Пользователь';
    $('#roleUser').classList.toggle('btn--primary', role === 'user');
    $('#roleUser').classList.toggle('btn--outline', role !== 'user');
    $('#roleIt').classList.toggle('btn--primary', role === 'it');
    $('#roleIt').classList.toggle('btn--outline', role !== 'it');
    $('#navUser').classList.toggle('hidden', role === 'it');
    $('#navIt').classList.toggle('hidden', role !== 'it');
  }

  function setRole(role) {
    settings.role = role;
    saveSettings();
    updateRoleUI(role);
    navigate(role === 'it' ? 'panel' : 'home');
  }

  function renderCommonProblems() {
    const el = $('#commonProblems');
    if (!el) return;
    el.innerHTML = state.commonProblems
      .map(
        (p) => `
      <button type="button" class="problem-item" data-problem="${p.id}">
        <span class="problem-item__icon">${ICONS[p.icon] || ICONS.monitor}</span>
        <span class="problem-item__label">${escapeHtml(p.title)}</span>
        <span class="problem-item__chevron">
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="m9 18 6-6-6-6"/></svg>
        </span>
      </button>`
      )
      .join('');

    el.querySelectorAll('[data-problem]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const problem = state.commonProblems.find((p) => p.id === btn.dataset.problem);
        if (problem) {
          settings.prefillTitle = problem.title;
          const cat = $('#category');
          if (cat) cat.value = problem.category;
          navigate('create');
          $('#description').value = problem.title;
        }
      });
    });
  }

  function renderUserTicketCard(ticket, compact) {
    const statusClass =
      ticket.status === 'new'
        ? 'badge--status-new'
        : ticket.status === 'completed'
          ? 'badge--status-done'
          : 'badge--status-progress';

    return `
      <article class="ticket-card">
        <div class="ticket-card__top">
          <span class="ticket-card__id ticket-card__id--muted">#${escapeHtml(ticket.id)}</span>
          <span class="badge ${statusClass}">${STATUS_LABELS[ticket.status]}</span>
        </div>
        <h3 class="ticket-card__title">${escapeHtml(ticket.title)}</h3>
        <div class="ticket-card__meta">
          <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
            <circle cx="12" cy="12" r="10"/><polyline points="12 6 12 12 16 14"/>
          </svg>
          ${formatDate(ticket.createdAt)}
        </div>
        ${!compact && ticket.assigneeResponse ? `
          <div class="ticket-card__response" style="margin-top:12px">
            <div class="ticket-card__response-label">Ответ IT:</div>
            ${escapeHtml(ticket.assigneeResponse)}
          </div>` : ''}
      </article>`;
  }

  function renderRecentTickets() {
    const el = $('#recentTickets');
    if (!el) return;
    const userName = settings.userName;
    const mine = state.tickets
      .filter((t) => t.userName === userName || t.userName === 'Иванов Иван Иванович')
      .sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt))
      .slice(0, 3);

    if (!mine.length) {
      el.innerHTML = '<p class="empty-state">Заявок пока нет. Создайте первую!</p>';
      return;
    }
    el.innerHTML = mine.map((t) => renderUserTicketCard(t, true)).join('');
  }

  function renderMyTickets() {
    const el = $('#myTicketsList');
    if (!el) return;
    const userName = settings.userName;
    const mine = state.tickets
      .filter((t) => t.userName === userName || t.userName.includes('Иванов'))
      .sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt));

    if (!mine.length) {
      el.innerHTML = '<p class="empty-state">У вас пока нет заявок</p>';
      return;
    }
    el.innerHTML = mine.map((t) => renderUserTicketCard(t)).join('');
  }

  function renderPanelTicket(ticket) {
    const isNew = ticket.status === 'new';
    const isProgress = ticket.status === 'in_progress';
    const priorityClass = `badge--priority-${ticket.priority}`;
    const statusClass =
      ticket.status === 'new'
        ? 'badge--status-new'
        : ticket.status === 'completed'
          ? 'badge--status-done'
          : 'badge--status-progress';

    let actions = '';
    if (isNew) {
      actions = `
        <div class="ticket-card__actions">
          <button type="button" class="btn btn--primary" data-action="take" data-id="${ticket.id}">Взять в работу</button>
          <button type="button" class="btn btn--icon" data-action="menu" data-id="${ticket.id}" aria-label="Ещё">⋮</button>
        </div>`;
    } else if (isProgress) {
      actions = `
        <div class="ticket-card__actions">
          <button type="button" class="btn btn--success" data-action="complete" data-id="${ticket.id}">Завершить</button>
          <button type="button" class="btn btn--outline" data-action="reply" data-id="${ticket.id}">Ответить</button>
        </div>`;
    }

    const responseBlock =
      ticket.assigneeResponse && isProgress
        ? `<div class="ticket-card__response">
            <div class="ticket-card__response-label">Ваш ответ:</div>
            ${escapeHtml(ticket.assigneeResponse)}
          </div>`
        : '';

    return `
      <article class="ticket-card" data-ticket-id="${ticket.id}">
        <div class="ticket-card__top">
          <span class="ticket-card__id ${isNew ? '' : 'ticket-card__id--muted'}">#${escapeHtml(ticket.id)}</span>
          <span class="badge ${priorityClass}">${PRIORITY_LABELS[ticket.priority]}</span>
          <span class="badge ${statusClass}">${STATUS_LABELS[ticket.status]}</span>
        </div>
        <h3 class="ticket-card__title">${escapeHtml(ticket.title)}</h3>
        <div class="ticket-card__user">
          <span class="avatar">${getInitials(ticket.userName)}</span>
          <span>${escapeHtml(ticket.userName)} • ${escapeHtml(ticket.room)}</span>
        </div>
        ${responseBlock}
        ${actions}
      </article>`;
  }

  function getFilteredTickets() {
    const f = settings.panelFilter;
    if (f === 'all') return state.tickets.filter((t) => t.status !== 'completed');
    if (f === 'high') return state.tickets.filter((t) => t.priority === 'high' && t.status !== 'completed');
    return state.tickets.filter((t) => t.status === f);
  }

  function renderFilterTabs() {
    const el = $('#filterTabs');
    if (!el) return;

    const counts = {
      all: state.tickets.filter((t) => t.status !== 'completed').length,
      new: state.tickets.filter((t) => t.status === 'new').length,
      in_progress: state.tickets.filter((t) => t.status === 'in_progress').length,
      high: state.tickets.filter((t) => t.priority === 'high' && t.status !== 'completed').length
    };

    const tabs = [
      { id: 'all', label: `Все (${counts.all})` },
      { id: 'new', label: `Новые (${counts.new})` },
      { id: 'in_progress', label: `В работе (${counts.in_progress})` },
      { id: 'high', label: `Высокий приор. (${counts.high})` }
    ];

    el.innerHTML = tabs
      .map(
        (tab) =>
          `<button type="button" class="filter-tab ${settings.panelFilter === tab.id ? 'filter-tab--active' : ''}" data-filter="${tab.id}">${tab.label}</button>`
      )
      .join('');

    el.querySelectorAll('[data-filter]').forEach((btn) => {
      btn.addEventListener('click', () => {
        settings.panelFilter = btn.dataset.filter;
        saveSettings();
        renderPanel();
      });
    });
  }

  function renderPanel() {
    renderFilterTabs();
    const el = $('#panelTickets');
    if (!el) return;

    const tickets = getFilteredTickets().sort((a, b) => {
      const order = { new: 0, in_progress: 1, completed: 2 };
      if (order[a.status] !== order[b.status]) return order[a.status] - order[b.status];
      const prio = { high: 0, medium: 1, low: 2 };
      return prio[a.priority] - prio[b.priority];
    });

    if (!tickets.length) {
      el.innerHTML = '<p class="empty-state">Заявок по выбранному фильтру нет</p>';
      return;
    }

    el.innerHTML = tickets.map(renderPanelTicket).join('');

    el.querySelectorAll('[data-action]').forEach((btn) => {
      btn.addEventListener('click', () => handlePanelAction(btn.dataset.action, btn.dataset.id));
    });
  }

  function handlePanelAction(action, id) {
    const ticket = getTicketById(id);
    if (!ticket) return;

    if (action === 'take') {
      ticket.status = 'in_progress';
      saveState();
      showToast('Заявка взята в работу');
      renderPanel();
    } else if (action === 'complete') {
      ticket.status = 'completed';
      saveState();
      showToast('Заявка завершена');
      renderPanel();
    } else if (action === 'reply') {
      settings.replyTicketId = id;
      $('#replyText').value = ticket.assigneeResponse || '';
      $('#replyModal').classList.add('modal-overlay--open');
    } else if (action === 'menu') {
      showToast('Меню: можно завершить или ответить после взятия в работу');
    }
  }

  function renderCategories() {
    const sel = $('#category');
    if (!sel || sel.options.length > 1) return;
    state.categories.forEach((c) => {
      const opt = document.createElement('option');
      opt.value = c.value;
      opt.textContent = c.label;
      sel.appendChild(opt);
    });
  }

  function renderStatusResult(ticket) {
    const el = $('#statusResult');
    if (!ticket) {
      el.innerHTML = '<p class="empty-state">Заявка не найдена</p>';
      return;
    }
    el.innerHTML = renderUserTicketCard(ticket);
  }

  function renderProfile() {
    $('#profileName').textContent = settings.userName;
    $('#profileAvatar').textContent = getInitials(settings.userName);
    updateRoleUI(settings.role);
  }

  function renderAll() {
    renderCommonProblems();
    renderRecentTickets();
    renderMyTickets();
    renderPanel();
    renderCategories();

    if (settings.currentView === 'create' && settings.prefillTitle) {
      const desc = $('#description');
      if (desc && !desc.value) desc.value = settings.prefillTitle;
    }
  }

  function escapeHtml(str) {
    const d = document.createElement('div');
    d.textContent = str;
    return d.innerHTML;
  }

  function submitTicket(e) {
    e.preventDefault();

    const fullName = $('#fullName').value.trim();
    const room = $('#room').value.trim();
    const category = $('#category').value;
    const description = $('#description').value.trim();

    if (!fullName || !room || !category || !description) {
      showToast('Заполните все обязательные поля');
      return;
    }

    const title =
      description.length > 60 ? description.slice(0, 57) + '...' : description;

    const ticket = {
      id: nextTicketId(),
      title,
      description,
      category,
      priority: selectedPriority,
      status: 'new',
      userName: fullName,
      room,
      createdAt: new Date().toISOString()
    };

    if (photoBase64) ticket.photo = photoBase64;

    state.tickets.unshift(ticket);
    settings.userName = fullName.split(' ').slice(0, 2).join(' ') || fullName;
    saveState();
    saveSettings();

    $('#createForm').reset();
    selectedPriority = 'medium';
    photoBase64 = null;
    $('#photoPreview').classList.add('hidden');
    $$('.priority-btn').forEach((b) => {
      b.classList.toggle('priority-btn--active', b.dataset.priority === 'medium');
    });
    settings.prefillTitle = '';

    showToast('Заявка #' + ticket.id + ' отправлена');
    navigate('home');
  }

  function exportJson() {
    const blob = new Blob([JSON.stringify(state, null, 2)], { type: 'application/json' });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = 'helpdesk-tickets-' + new Date().toISOString().slice(0, 10) + '.json';
    a.click();
    URL.revokeObjectURL(a.href);
    showToast('JSON файл скачан');
  }

  function importJson(file) {
    const reader = new FileReader();
    reader.onload = () => {
      try {
        const data = JSON.parse(reader.result);
        if (data.tickets) {
          state = data;
          saveState();
          renderAll();
          showToast('Данные импортированы');
        } else {
          showToast('Неверный формат JSON');
        }
      } catch {
        showToast('Ошибка чтения JSON');
      }
    };
    reader.readAsText(file);
  }

  function bindEvents() {
    document.addEventListener('click', (e) => {
      const nav = e.target.closest('[data-nav]');
      if (nav) {
        e.preventDefault();
        navigate(nav.dataset.nav);
      }
    });

    $('#headerAction').addEventListener('click', () => {
      if (settings.currentView === 'create') {
        navigate(settings.role === 'it' ? 'panel' : 'home');
      } else if (settings.currentView === 'panel') {
        showToast('Фильтры: используйте вкладки ниже');
      }
    });

    $('#createForm').addEventListener('submit', submitTicket);

    $$('.priority-btn').forEach((btn) => {
      btn.addEventListener('click', () => {
        selectedPriority = btn.dataset.priority;
        $$('.priority-btn').forEach((b) => b.classList.remove('priority-btn--active'));
        btn.classList.add('priority-btn--active');
      });
    });

    $('#photo').addEventListener('change', (e) => {
      const file = e.target.files[0];
      if (!file) return;
      const reader = new FileReader();
      reader.onload = () => {
        photoBase64 = reader.result;
        const img = $('#photoPreview');
        img.src = photoBase64;
        img.classList.remove('hidden');
      };
      reader.readAsDataURL(file);
    });

    $('#statusSearchBtn').addEventListener('click', () => {
      const q = $('#statusSearch').value.trim();
      renderStatusResult(getTicketById(q));
    });

    $('#statusSearch').addEventListener('keydown', (e) => {
      if (e.key === 'Enter') {
        e.preventDefault();
        renderStatusResult(getTicketById($('#statusSearch').value.trim()));
      }
    });

    $('#roleUser').addEventListener('click', () => setRole('user'));
    $('#roleIt').addEventListener('click', () => setRole('it'));

    $('#replyCancel').addEventListener('click', () => {
      $('#replyModal').classList.remove('modal-overlay--open');
      settings.replyTicketId = null;
    });

    $('#replySubmit').addEventListener('click', () => {
      const ticket = getTicketById(settings.replyTicketId);
      const text = $('#replyText').value.trim();
      if (ticket && text) {
        ticket.assigneeResponse = text;
        saveState();
        showToast('Ответ сохранён');
      }
      $('#replyModal').classList.remove('modal-overlay--open');
      settings.replyTicketId = null;
      renderPanel();
    });

    $('#exportJson').addEventListener('click', exportJson);
    $('#importJson').addEventListener('click', () => $('#importFile').click());
    $('#importFile').addEventListener('change', (e) => {
      if (e.target.files[0]) importJson(e.target.files[0]);
      e.target.value = '';
    });

    $('#resetData').addEventListener('click', () => {
      if (confirm('Сбросить все заявки к начальным данным?')) {
        localStorage.removeItem(STORAGE_KEY);
        initFromSeed();
        showToast('Данные сброшены');
      }
    });

    $('#replyModal').addEventListener('click', (e) => {
      if (e.target === $('#replyModal')) {
        $('#replyModal').classList.remove('modal-overlay--open');
      }
    });
  }

  function init() {
    loadSettings();
    loadState();
    bindEvents();
    renderCategories();

    if (!localStorage.getItem(STORAGE_KEY)) {
      fetch('data/tickets.json')
        .then((r) => r.json())
        .then((data) => {
          state = data;
          saveState();
          renderAll();
        })
        .catch(() => {
          state = getEmbeddedSeed();
          saveState();
          renderAll();
        });
    } else {
      renderAll();
    }

    renderProfile();
    const view =
      settings.role === 'it'
        ? 'panel'
        : settings.currentView === 'panel'
          ? 'home'
          : settings.currentView;
    navigate(view);
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }
})();
