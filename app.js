const KEY = 'work-log-v1';

const $ = (selector) => document.querySelector(selector);

const today = () => {
  const now = new Date();

  const year = now.getFullYear();
  const month = String(now.getMonth() + 1).padStart(2, '0');

  const day = String(now.getDate()).padStart(2, '0');

  return `${year}-${month}-${day}`;
};

const initial = {
  projects: [
    {
      id: 'p1',
      name: '강사아레나',
      category: '사내업무',
      color: '#4f7df3',
      description: '',
      contact: '',
      startDate: '',
      endDate: '',
      link: '',
      note: '',
      sortOrder: 0,
      deletedAt: ''
    },
    {
      id: 'p2',
      name: 'SKETCHON AI',
      category: '사내업무',
      color: '#8b5cf6',
      description: '',
      contact: '',
      startDate: '',
      endDate: '',
      link: '',
      note: '',
      sortOrder: 1,
      deletedAt: ''
    },
    {
      id: 'p3',
      name: '말랑하루',
      category: '사내업무',
      color: '#22a06b',
      description: '',
      contact: '',
      startDate: '',
      endDate: '',
      link: '',
      note: '',
      sortOrder: 2,
      deletedAt: ''
    }
  ],
  works: []
};

let data = JSON.parse(localStorage.getItem(KEY) || 'null') || initial;

let selectedProject = '';
let period = 'all';
let cloudUser = null;

const cloud = window.supabase.createClient(
  window.WORK_LOG_SUPABASE.url,
  window.WORK_LOG_SUPABASE.publishableKey
);

/* =========================================================
   기본 유틸
========================================================= */

function localSave() {
  localStorage.setItem(KEY, JSON.stringify(data));
}

function isUuid(id) {
  return /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(
    id || ''
  );
}

function makeId() {
  if (window.crypto && typeof window.crypto.randomUUID === 'function') {
    return window.crypto.randomUUID();
  }

  return Date.now().toString(36) + Math.random().toString(36).slice(2);
}

function project(id) {
  return data.projects.find((p) => p.id === id);
}

function visibleProjects() {
  return data.projects
    .filter((p) => !p.deletedAt)
    .sort((a, b) => Number(a.sortOrder || 0) - Number(b.sortOrder || 0));
}

function normalizeData() {
  if (!Array.isArray(data.projects)) {
    data.projects = [];
  }

  if (!Array.isArray(data.works)) {
    data.works = [];
  }

  data.projects.forEach((p, index) => {
    if (!p.id) {
      p.id = makeId();
    }

    if (typeof p.sortOrder !== 'number') {
      p.sortOrder = Number.isFinite(Number(p.sortOrder)) ? Number(p.sortOrder) : index;
    }

    if (p.deletedAt === undefined) {
      p.deletedAt = '';
    }

    if (typeof p.category !== 'string') {
      p.category = '';
    }
  });

  data.works.forEach((w) => {
    if (!w.id) {
      w.id = makeId();
    }

    if (!Array.isArray(w.tags)) {
      w.tags = [];
    }

    if (typeof w.assignee !== 'string') {
      w.assignee = '';
    }

    if (typeof w.instructor !== 'string') {
      w.instructor = '';
    }

    if (!Number.isFinite(w.budget)) {
      w.budget = w.budget ? Number(w.budget) || 0 : 0;
    }

    if (!Number.isFinite(w.expectedRevenue)) {
      w.expectedRevenue = w.expectedRevenue ? Number(w.expectedRevenue) || 0 : 0;
    }

    if (typeof w.taxInvoiceDate !== 'string') {
      w.taxInvoiceDate = '';
    }

    if (typeof w.paymentDueDate !== 'string') {
      w.paymentDueDate = '';
    }

    if (typeof w.receivedDate !== 'string') {
      w.receivedDate = '';
    }
  });
}

/* =========================================================
   금액 표시
========================================================= */

function formatMoney(value) {
  const n = Number(value || 0);

  if (!n) {
    return '';
  }

  return `${n.toLocaleString('ko-KR')}원`;
}

function esc(value = '') {
  return String(value).replace(
    /[&<>'"]/g,
    (c) =>
      ({
        '&': '&amp;',
        '<': '&lt;',
        '>': '&gt;',
        "'": '&#39;',
        '"': '&quot;'
      })[c]
  );
}

function formatDate(date) {
  if (!date) {
    return '';
  }

  const d = new Date(`${date}T00:00:00`);

  if (Number.isNaN(d.getTime())) {
    return '';
  }

  return `${d.getMonth() + 1}월 ${d.getDate()}일`;
}

function statusClass(status) {
  if (status === '완료') {
    return 'done';
  }

  if (status === '보류') {
    return 'pause';
  }

  return 'progress';
}

function showCloudError(message, error) {
  console.error(message, error);

  alert(`${message}\n\n${error?.message || '알 수 없는 오류입니다.'}`);
}

/* =========================================================
   Supabase 변환
========================================================= */

function toDbProject(p) {
  return {
    id: p.id,
    user_id: cloudUser?.id,
    name: p.name,
    category: p.category || null,
    color: p.color,
    description: p.description || null,
    contact: p.contact || null,
    start_date: p.startDate || null,
    end_date: p.endDate || null,
    link: p.link || null,
    note: p.note || null,
    sort_order: Number(p.sortOrder || 0),
    deleted_at: p.deletedAt || null
  };
}

function toDbWork(w) {
  return {
    id: w.id,
    user_id: cloudUser?.id,
    project_id: w.projectId || null,
    title: w.title,
    work_date: w.date,
    status: w.status,
    work_type: w.type || null,
    start_time: w.start || null,
    description: w.description || null,
    result: w.result || null,
    next_action: w.next || null,
    tags: w.tags || [],
    link: w.link || null,
    assignee: w.assignee || null,
    instructor: w.instructor || null,
    budget: Number(w.budget || 0),
    expected_revenue: Number(w.expectedRevenue || 0),
    tax_invoice_date: w.taxInvoiceDate || null,
    payment_due_date: w.paymentDueDate || null,
    received_date: w.receivedDate || null
  };
}

function fromDbProject(p) {
  return {
    id: p.id,
    name: p.name,
    category: p.category || '',
    color: p.color || '#7048e8',
    description: p.description || '',
    contact: p.contact || '',
    startDate: p.start_date || '',
    endDate: p.end_date || '',
    link: p.link || '',
    note: p.note || '',
    sortOrder: Number(p.sort_order || 0),
    deletedAt: p.deleted_at || ''
  };
}

function fromDbWork(w) {
  return {
    id: w.id,
    projectId: w.project_id || '',
    title: w.title || '',
    date: w.work_date || today(),
    status: w.status || '진행중',
    type: w.work_type || '',
    start: w.start_time ? w.start_time.slice(0, 5) : '',
    description: w.description || '',
    result: w.result || '',
    next: w.next_action || '',
    tags: Array.isArray(w.tags) ? w.tags : [],
    link: w.link || '',
    assignee: w.assignee || '',
    instructor: w.instructor || '',
    budget: Number(w.budget || 0),
    expectedRevenue: Number(w.expected_revenue || 0),
    taxInvoiceDate: w.tax_invoice_date || '',
    paymentDueDate: w.payment_due_date || '',
    receivedDate: w.received_date || '',
    createdAt: w.created_at ? new Date(w.created_at).getTime() : Date.now()
  };
}

/* =========================================================
   Cloud CRUD
========================================================= */

async function upsertProject(p) {
  if (!cloudUser || !p) {
    return true;
  }

  const { error } = await cloud.from('projects').upsert(toDbProject(p), {
    onConflict: 'id'
  });

  if (error) {
    showCloudError('프로젝트를 온라인 저장하지 못했습니다.', error);

    return false;
  }

  return true;
}

async function upsertWork(w) {
  if (!cloudUser || !w) {
    return true;
  }

  const { error } = await cloud.from('work_items').upsert(toDbWork(w), {
    onConflict: 'id'
  });

  if (error) {
    showCloudError('업무를 온라인 저장하지 못했습니다.', error);

    return false;
  }

  return true;
}

async function deleteWorkFromCloud(id) {
  if (!cloudUser || !id) {
    return true;
  }

  const { error } = await cloud
    .from('work_items')
    .delete()
    .eq('id', id)
    .eq('user_id', cloudUser.id);

  if (error) {
    showCloudError('업무를 온라인에서 삭제하지 못했습니다.', error);

    return false;
  }

  return true;
}

async function migrateLocalToCloud() {
  if (!cloudUser) {
    return;
  }

  /*
   * 로그인 전 로컬에만 있던 기록의 id가 UUID 형식이 아니면
   * Supabase(uuid 컬럼)에 저장할 수 없으므로 새 UUID로 바꿔줍니다.
   * 업무가 참조하는 projectId도 함께 갱신합니다.
   */
  data.projects.forEach((p) => {
    if (!isUuid(p.id)) {
      const newId = makeId();

      data.works.forEach((w) => {
        if (w.projectId === p.id) {
          w.projectId = newId;
        }
      });

      p.id = newId;
    }
  });

  data.works.forEach((w) => {
    if (!isUuid(w.id)) {
      w.id = makeId();
    }
  });

  localSave();

  for (const p of data.projects) {
    await upsertProject(p);
  }

  for (const w of data.works) {
    await upsertWork(w);
  }
}

async function loadCloud() {
  if (!cloudUser) {
    render();
    return;
  }

  const [projectsResult, worksResult] = await Promise.all([
    cloud
      .from('projects')
      .select('*')
      .order('sort_order', {
        ascending: true
      })
      .order('created_at', {
        ascending: true
      }),
    cloud.from('work_items').select('*').order('work_date', {
      ascending: false
    })
  ]);

  if (projectsResult.error || worksResult.error) {
    showCloudError(
      '온라인 데이터를 불러오지 못했습니다.',
      projectsResult.error || worksResult.error
    );

    return;
  }

  data = {
    projects: (projectsResult.data || []).map(fromDbProject),
    works: (worksResult.data || []).map(fromDbWork)
  };

  normalizeData();

  localSave();

  render();
}

/* =========================================================
   화면 전환
========================================================= */

function openMobileMenu() {
  document.querySelector('.sidebar')?.classList.add('open');

  $('#mobile-overlay')?.classList.add('open');
}

function closeMobileMenu() {
  document.querySelector('.sidebar')?.classList.remove('open');

  $('#mobile-overlay')?.classList.remove('open');
}

function showProjectHome() {
  selectedProject = '';

  $('#project-home').hidden = false;

  $('#work-view').hidden = true;

  $('#mobile-back').hidden = true;

  const deleteButton = $('#delete-current-project');

  const editButton = $('#edit-current-project');

  if (deleteButton) {
    deleteButton.hidden = true;
  }

  if (editButton) {
    editButton.hidden = true;
  }

  render();

  closeMobileMenu();
}

function showProjectWorks(projectId) {
  const p = project(projectId);

  if (!p || p.deletedAt) {
    return;
  }

  selectedProject = projectId;

  $('#project-home').hidden = true;

  $('#work-view').hidden = false;

  $('#mobile-back').hidden = false;

  const deleteButton = $('#delete-current-project');

  const editButton = $('#edit-current-project');

  if (deleteButton) {
    deleteButton.hidden = false;
  }

  if (editButton) {
    editButton.hidden = false;
  }

  render();

  closeMobileMenu();

  window.scrollTo({
    top: 0,
    behavior: 'smooth'
  });
}

/* =========================================================
   프로젝트 화면
========================================================= */

function renderProjects() {
  const list = $('#project-list');

  if (!list) {
    return;
  }

  const projects = visibleProjects();

  list.innerHTML = projects
    .map(
      (p) => `

          <button
            class="project ${selectedProject === p.id ? 'selected' : ''}"
            data-project="${esc(p.id)}"
            draggable="true"
            type="button"
          >

            <span class="drag-handle">⠿</span>

            <span
              class="dot"
              style="background:${esc(p.color)}"
            ></span>

            <span class="project-name">
              ${esc(p.name)}
            </span>

          </button>

        `
    )
    .join('');

  const count = $('#all-count');

  if (count) {
    const total = data.works.length;

    count.textContent = total || '';
  }

  const allProjects = $('#all-projects');

  if (allProjects) {
    allProjects.classList.toggle('active', !selectedProject);
  }
}

function renderProjectDashboard() {
  const dashboard = $('#project-dashboard');

  if (!dashboard) {
    return;
  }

  const projects = visibleProjects();

  if (!projects.length) {
    dashboard.innerHTML = `

      <div class="project-home-empty">

        <div class="empty-icon">
          ✦
        </div>

        <h3>
          아직 프로젝트가 없어요
        </h3>

        <p>
          프로젝트를 먼저 만들어두면<br />
          업무를 프로젝트별로 관리할 수 있습니다.
        </p>

        <button
          class="primary"
          id="dashboard-add-project"
          type="button"
        >
          첫 프로젝트 만들기
        </button>

      </div>

    `;

    return;
  }

  const groups = new Map();

  projects.forEach((p) => {
    const key = p.category || '미분류';

    if (!groups.has(key)) {
      groups.set(key, []);
    }

    groups.get(key).push(p);
  });

  const renderCard = (p) => {
    const works = data.works.filter((w) => w.projectId === p.id);

    const doneCount = works.filter((w) => w.status === '완료').length;

    const progressCount = works.filter((w) => w.status === '진행중').length;

    const pauseCount = works.filter((w) => w.status === '보류').length;

    const recent = [...works]
      .sort((a, b) =>
        `${b.date}${b.start || ''}`.localeCompare(`${a.date}${a.start || ''}`)
      )
      .slice(0, 3);

    const recentHtml = recent.length
      ? `<ul class="project-card-recent">${recent
          .map((w) => `<li>${esc(w.title)}</li>`)
          .join('')}</ul>`
      : `<p class="project-card-description">아직 등록된 업무가 없어요.</p>`;

    return `

          <article
            class="project-dashboard-card"
            data-dashboard-project="${esc(p.id)}"
          >

            <div class="project-card-top">
              <span class="project-card-color" style="background:${esc(p.color)}"></span>
              <div class="project-card-name">${esc(p.name)}</div>
            </div>

            <div class="project-card-stats">
              <span class="project-stat progress">진행중 ${progressCount}</span>
              <span class="project-stat done">완료 ${doneCount}</span>
              ${pauseCount ? `<span class="project-stat pause">보류 ${pauseCount}</span>` : ''}
            </div>

            ${recentHtml}

            <div class="project-card-arrow">›</div>

          </article>

        `;
  };

  dashboard.innerHTML = [...groups.entries()]
    .map(
      ([category, list]) => `

          <div class="project-category-group">
            <h3 class="project-category-title">${esc(category)}</h3>
            <div class="project-category-cards">
              ${list.map(renderCard).join('')}
            </div>
          </div>

        `
    )
    .join('');
}

/* =========================================================
   기간 필터
========================================================= */

function isInPeriod(work) {
  if (period === 'all') {
    return true;
  }

  if (!work.date) {
    return false;
  }

  const date = new Date(`${work.date}T00:00:00`);

  const now = new Date();

  now.setHours(0, 0, 0, 0);

  if (period === 'today') {
    return work.date === today();
  }

  if (period === 'month') {
    return date.getFullYear() === now.getFullYear() && date.getMonth() === now.getMonth();
  }

  const start = new Date(now);

  start.setDate(now.getDate() - ((now.getDay() + 6) % 7));

  const end = new Date(start);

  end.setDate(start.getDate() + 7);

  return date >= start && date < end;
}

/* =========================================================
   업무 목록
========================================================= */

function renderWorks() {
  const workList = $('#work-list');

  if (!workList) {
    return;
  }

  const search = $('#search');

  const statusFilter = $('#status-filter');

  const typeFilter = $('#type-filter');

  const term = search ? search.value.trim().toLowerCase() : '';

  const status = statusFilter ? statusFilter.value : '';

  const type = typeFilter ? typeFilter.value : '';

  const works = data.works
    .filter(
      (w) =>
        (!selectedProject || w.projectId === selectedProject) &&
        isInPeriod(w) &&
        (!status || w.status === status) &&
        (!type || w.type === type) &&
        (!term ||
          [w.title, w.description, w.result, w.next, (w.tags || []).join(' ')]
            .join(' ')
            .toLowerCase()
            .includes(term))
    )
    .sort((a, b) =>
      `${b.date}${b.start || ''}`.localeCompare(`${a.date}${a.start || ''}`)
    );

  const current = project(selectedProject);

  const title = $('#page-title');

  if (title) {
    title.textContent = current ? current.name : '전체 업무';
  }

  workList.innerHTML = works
    .map((w) => {
      const p = project(w.projectId);

      return `

            <article
              class="work-card"
              data-work="${esc(w.id)}"
            >

              <div class="work-date">

                ${formatDate(w.date)}

                <br />

                ${esc(w.start || '기록')}

              </div>


              <div>

                <div class="work-title">
                  ${esc(w.title)}
                </div>


                <div class="work-meta">

                  <span
                    class="dot"
                    style="background:${p?.color || '#999'}"
                  ></span>


                  ${esc(p?.name || '미분류')}


                  ${w.type ? ` · ${esc(w.type)}` : ''}


                  <span
                    class="badge ${statusClass(w.status)}"
                  >
                    ${esc(w.status)}
                  </span>

                </div>

              </div>


              <span class="chevron">
                ›
              </span>

            </article>

          `;
    })
    .join('');

  const empty = $('#empty');

  if (empty) {
    empty.hidden = works.length > 0;
  }
}

/* =========================================================
   전체 렌더링
========================================================= */

function render() {
  normalizeData();

  renderProjects();

  renderProjectDashboard();

  renderWorks();
}

/* =========================================================
   사이드바 프로젝트 순서 변경 (드래그)
========================================================= */

function getDragAfterElement(container, y) {
  const elements = [...container.querySelectorAll('.project:not(.dragging)')];

  return elements.reduce(
    (closest, child) => {
      const box = child.getBoundingClientRect();

      const offset = y - box.top - box.height / 2;

      if (offset < 0 && offset > closest.offset) {
        return {
          offset,
          element: child
        };
      }

      return closest;
    },
    {
      offset: Number.NEGATIVE_INFINITY,
      element: null
    }
  ).element;
}

$('#project-list')?.addEventListener('dragstart', (e) => {
  const item = e.target.closest('.project');

  if (!item) {
    return;
  }

  item.classList.add('dragging');

  e.dataTransfer.effectAllowed = 'move';
});

$('#project-list')?.addEventListener('dragend', (e) => {
  const item = e.target.closest('.project');

  if (item) {
    item.classList.remove('dragging');
  }
});

$('#project-list')?.addEventListener('dragover', (e) => {
  e.preventDefault();

  const list = $('#project-list');

  const dragging = list?.querySelector('.dragging');

  if (!list || !dragging) {
    return;
  }

  const afterElement = getDragAfterElement(list, e.clientY);

  if (afterElement == null) {
    list.appendChild(dragging);
  } else {
    list.insertBefore(dragging, afterElement);
  }
});

$('#project-list')?.addEventListener('drop', async (e) => {
  e.preventDefault();

  const list = $('#project-list');

  if (!list) {
    return;
  }

  const orderedIds = [...list.querySelectorAll('.project')].map(
    (el) => el.dataset.project
  );

  orderedIds.forEach((id, index) => {
    const p = project(id);

    if (p) {
      p.sortOrder = index;
    }
  });

  localSave();

  for (const id of orderedIds) {
    const p = project(id);

    if (p) {
      await upsertProject(p);
    }
  }

  render();
});

/* =========================================================
   업무 프로젝트 선택
========================================================= */

function fillProjectSelect() {
  const select = $('#work-project');

  if (!select) {
    return;
  }

  const projects = visibleProjects();

  select.innerHTML =
    `<option value="">
      선택하세요
    </option>` +
    projects
      .map(
        (p) =>
          `<option value="${esc(p.id)}">
            ${esc(p.name)}
          </option>`
      )
      .join('');
}

/* =========================================================
   Dialog
========================================================= */

function closeDialog(id) {
  const dialog = $(id);

  if (dialog && typeof dialog.close === 'function') {
    dialog.close();
  }
}

/* =========================================================
   프로젝트 열기
========================================================= */

function fillProjectCategoryOptions() {
  const list = $('#project-category-options');

  if (!list) {
    return;
  }

  const categories = [
    ...new Set(data.projects.map((p) => p.category).filter(Boolean))
  ].sort();

  list.innerHTML = categories.map((c) => `<option value="${esc(c)}"></option>`).join('');
}

function openProject(id = '') {
  const form = $('#project-form');

  if (!form) {
    return;
  }

  const p = project(id);

  form.reset();

  fillProjectCategoryOptions();

  $('#project-id').value = id || '';

  $('#project-dialog-title').textContent = p ? '프로젝트 수정' : '새 프로젝트';

  $('#project-submit').textContent = p ? '저장' : '추가';

  $('#project-category').value = p?.category || '';

  $('#project-name').value = p?.name || '';

  $('#project-color').value = p?.color || '#7048e8';

  const fields = {
    '#project-description': p?.description || '',
    '#project-contact': p?.contact || '',
    '#project-start-date': p?.startDate || '',
    '#project-end-date': p?.endDate || '',
    '#project-link': p?.link || '',

    '#project-note': p?.note || ''
  };

  Object.entries(fields).forEach(([selector, value]) => {
    const field = $(selector);

    if (field) {
      field.value = value;
    }
  });

  const details = $('#project-details');

  if (details) {
    details.hidden = !p;
  }

  const toggle = $('#project-details-toggle');

  if (toggle) {
    toggle.textContent = p ? '－ 세부 정보 접기' : '＋ 세부 정보 추가';
  }

  $('#project-dialog').showModal();
}

/* =========================================================
   업무 열기
========================================================= */

function openWork(id = '') {
  const projects = visibleProjects();

  if (!projects.length) {
    alert('먼저 프로젝트를 만들어 주세요.');

    openProject();

    return;
  }

  fillProjectSelect();

  const w = data.works.find((x) => x.id === id);

  const form = $('#work-form');

  if (!form) {
    return;
  }

  form.reset();

  $('#work-id').value = id || '';

  $('#work-dialog-title').textContent = w ? '업무 수정' : '새 업무';

  $('#work-date').value = w?.date || today();

  $('#work-status').value = w?.status || '진행중';

  $('#work-project').value = w?.projectId || selectedProject || projects[0].id;

  $('#work-title').value = w?.title || '';

  $('#work-start').value = w?.start || '';

  $('#work-type').value = w?.type || '';

  $('#work-description').value = w?.description || '';

  $('#work-result').value = w?.result || '';

  $('#work-next').value = w?.next || '';

  $('#work-link').value = w?.link || '';

  $('#work-tags').value = w?.tags ? w.tags.join(', ') : '';

  $('#work-assignee').value = w?.assignee || '';

  $('#work-instructor').value = w?.instructor || '';

  $('#work-budget').value = w?.budget || '';

  $('#work-expected-revenue').value = w?.expectedRevenue || '';

  $('#work-tax-invoice-date').value = w?.taxInvoiceDate || '';

  $('#work-payment-due-date').value = w?.paymentDueDate || '';

  $('#work-received-date').value = w?.receivedDate || '';

  const details = $('#details');

  if (details) {
    details.hidden = !w;
  }

  const toggle = $('#details-toggle');

  if (toggle) {
    toggle.textContent = w ? '－ 상세 정보 접기' : '＋ 상세 정보 추가';
  }

  $('#work-dialog').showModal();
}

/* =========================================================
   통계
========================================================= */

function renderStats() {
  const container = $('#stats-content');

  if (!container) {
    return;
  }

  const works = data.works;

  const total = works.length;

  const progressCount = works.filter((w) => w.status === '진행중').length;

  const doneCount = works.filter((w) => w.status === '완료').length;

  const pauseCount = works.filter((w) => w.status === '보류').length;

  const totalRevenue = works.reduce((sum, w) => sum + Number(w.expectedRevenue || 0), 0);

  const totalBudget = works.reduce((sum, w) => sum + Number(w.budget || 0), 0);

  const profit = totalRevenue - totalBudget;

  const receivedAmount = works
    .filter((w) => w.receivedDate)
    .reduce((sum, w) => sum + Number(w.expectedRevenue || 0), 0);

  const unpaidAmount = totalRevenue - receivedAmount;

  const cards = [
    { label: '전체 업무', value: `${total}개` },
    { label: '진행중', value: `${progressCount}개` },
    { label: '완료', value: `${doneCount}개` },
    { label: '보류', value: `${pauseCount}개` },
    { label: '총 매출(예상수익 합계)', value: formatMoney(totalRevenue) || '0원' },
    { label: '총 사업예산', value: formatMoney(totalBudget) || '0원' },
    {
      label: '수익금(매출 − 예산)',
      value: formatMoney(profit) || '0원',
      tone: profit >= 0 ? 'done' : 'pause'
    },
    { label: '입금 완료액', value: formatMoney(receivedAmount) || '0원' },
    { label: '미수금', value: formatMoney(unpaidAmount) || '0원', tone: 'pause' }
  ];

  const cardsHtml = cards
    .map(
      (c) => `

        <div class="stat-card">
          <p class="stat-card-label">${esc(c.label)}</p>
          <p class="stat-card-value ${c.tone || ''}">${esc(c.value)}</p>
        </div>

      `
    )
    .join('');

  const projects = visibleProjects();

  const rowsHtml = projects
    .map((p) => {
      const pw = works.filter((w) => w.projectId === p.id);

      if (!pw.length) {
        return '';
      }

      const revenue = pw.reduce((sum, w) => sum + Number(w.expectedRevenue || 0), 0);

      const budget = pw.reduce((sum, w) => sum + Number(w.budget || 0), 0);

      return `

          <tr>
            <td>
              <span class="dot" style="background:${esc(p.color)}"></span>
              ${esc(p.name)}
            </td>
            <td>${pw.length}개</td>
            <td>${formatMoney(revenue) || '-'}</td>
            <td>${formatMoney(revenue - budget) || '-'}</td>
          </tr>

        `;
    })
    .join('');

  const tableHtml = rowsHtml
    ? `

        <table class="stats-table">
          <thead>
            <tr>
              <th>프로젝트</th>
              <th>업무 수</th>
              <th>매출</th>
              <th>수익금</th>
            </tr>
          </thead>
          <tbody>
            ${rowsHtml}
          </tbody>
        </table>

      `
    : '<p class="muted">아직 집계할 업무가 없습니다.</p>';

  container.innerHTML = `

    <div class="stat-cards">
      ${cardsHtml}
    </div>

    <p class="fieldset-title">프로젝트별 요약</p>

    ${tableHtml}

  `;
}

/* =========================================================
   프로젝트 관리
========================================================= */

function openProjectsManager() {
  const list = $('#manage-project-list');

  if (!list) {
    return;
  }

  const projects = visibleProjects();

  list.innerHTML =
    projects
      .map((p) => {
        const count = data.works.filter((w) => w.projectId === p.id).length;

        return `

            <div
              class="manage-project-row"
            >

              <span
                class="dot"
                style="background:${esc(p.color)}"
              ></span>


              <span>${esc(p.name)}</span>

              ${p.category ? `<span class="project-category-tag">${esc(p.category)}</span>` : ''}

              <span class="project-work-count">업무 ${count}개</span>


              <button
                class="small-edit"
                data-edit-project="${esc(p.id)}"
                type="button"
              >
                수정
              </button>

            </div>

          `;
      })
      .join('') || '<p class="muted">등록된 프로젝트가 없습니다.</p>';

  $('#projects-dialog').showModal();
}

/* =========================================================
   업무 상세
========================================================= */

function detail(id) {
  const w = data.works.find((x) => x.id === id);

  if (!w) {
    return;
  }

  const p = project(w.projectId);

  const block = (title, value) =>
    value
      ? `

          <section
            class="detail-section"
          >

            <h3>
              ${title}
            </h3>

            <p>
              ${esc(value)}
            </p>

          </section>

        `
      : '';

  $('#detail-content').innerHTML = `

    <div
      data-detail-work-id="${esc(w.id)}"
    >

      <div class="dialog-head">

        <div>

          <p class="eyebrow">
            업무 기록
          </p>

          <h2>
            ${esc(w.title)}
          </h2>

        </div>


        <button
          class="icon-button"
          data-close="detail-dialog"
          type="button"
        >
          ✕
        </button>

      </div>


      <div class="detail-project">

        <span
          class="dot"
          style="background:${p?.color || '#999'}"
        ></span>


        ${esc(p?.name || '미분류')}


        ${w.type ? ` · ${esc(w.type)}` : ''}


        <span
          class="badge ${statusClass(w.status)}"
        >
          ${esc(w.status)}
        </span>

      </div>


      <p class="detail-date">

        ${esc(w.date)}

        ${w.start ? ` · ${esc(w.start)}` : ''}

      </p>


      ${block('업무 내용', w.description)}


      ${block('결과', w.result)}


      ${block('다음 할 일', w.next)}


      ${
        w.tags?.length
          ? `

            <section
              class="detail-section"
            >

              <h3>
                태그
              </h3>

              <div class="tags">

                ${w.tags
                  .map(
                    (t) =>
                      `<span class="tag">
                        #${esc(t)}
                      </span>`
                  )
                  .join('')}

              </div>

            </section>

          `
          : ''
      }


      ${
        w.link
          ? `

            <section
              class="detail-section"
            >

              <h3>
                관련 링크
              </h3>

              <p>

                <a
                  href="${esc(w.link)}"
                  target="_blank"
                  rel="noreferrer"
                >
                  ${esc(w.link)}
                </a>

              </p>

            </section>

          `
          : ''
      }


      ${
        w.assignee || w.instructor
          ? `

            <section class="detail-section">
              <h3>담당</h3>
              <p>
                ${[
                  w.assignee ? `담당자 ${esc(w.assignee)}` : '',
                  w.instructor ? `강사 ${esc(w.instructor)}` : ''
                ]
                  .filter(Boolean)
                  .join(' · ')}
              </p>
            </section>

          `
          : ''
      }


      ${
        w.budget || w.expectedRevenue
          ? `

            <section class="detail-section">
              <h3>정산</h3>
              <div class="detail-money-grid">
                ${w.budget ? `<p>사업예산 <b>${formatMoney(w.budget)}</b></p>` : ''}
                ${
                  w.expectedRevenue
                    ? `<p>예상 수익 <b>${formatMoney(w.expectedRevenue)}</b></p>`
                    : ''
                }
                ${
                  w.taxInvoiceDate
                    ? `<p>세금계산서 발행일 <b>${esc(w.taxInvoiceDate)}</b></p>`
                    : ''
                }
                ${
                  w.paymentDueDate
                    ? `<p>비용 지급일 <b>${esc(w.paymentDueDate)}</b></p>`
                    : ''
                }
                ${
                  w.receivedDate ? `<p>대금 수령일 <b>${esc(w.receivedDate)}</b></p>` : ''
                }
              </div>
            </section>

          `
          : ''
      }


      <div class="detail-actions">

        <button
          class="danger"
          id="delete-work"
          type="button"
        >
          삭제
        </button>


        <button
          class="secondary"
          id="duplicate-work"
          type="button"
        >
          복제
        </button>


        <button
          class="secondary"
          data-close="detail-dialog"
          type="button"
        >
          닫기
        </button>


        <button
          class="primary"
          id="edit-work"
          type="button"
        >
          수정
        </button>

      </div>

    </div>

  `;

  $('#detail-dialog').showModal();
}

/* =========================================================
   계정
========================================================= */

function setAccount() {
  const button = $('#account-button');

  if (!button) {
    return;
  }

  button.hidden = !cloudUser;

  if (cloudUser) {
    button.textContent = cloudUser.email;
  }
}

/* =========================================================
   Supabase 시작
========================================================= */

async function startCloud() {
  const { data: sessionData, error } = await cloud.auth.getSession();

  if (error) {
    console.error('Session error:', error);
  }

  cloudUser = sessionData?.session?.user || null;

  setAccount();

  if (cloudUser) {
    await loadCloud();
  } else {
    const dialog = $('#auth-dialog');

    if (dialog && !dialog.open) {
      dialog.showModal();
    }
  }
}

/* =========================================================
   상단 버튼
========================================================= */

$('#new-work')?.addEventListener('click', () => openWork());

$('#empty-new-work')?.addEventListener('click', () => openWork());

$('#add-project')?.addEventListener('click', () => {
  closeMobileMenu();

  openProject();
});

$('#home-add-project')?.addEventListener('click', () => openProject());

$('#manage-projects')?.addEventListener('click', () => {
  closeMobileMenu();

  openProjectsManager();
});

$('#manage-data')?.addEventListener('click', () => {
  closeMobileMenu();

  renderStats();

  $('#data-dialog')?.showModal();
});

/* =========================================================
   전체 업무 / 전체 프로젝트
========================================================= */

$('#all-projects')?.addEventListener('click', () => {
  showProjectHome();
});

$('#mobile-back')?.addEventListener('click', () => {
  showProjectHome();
});

$('#back-to-projects')?.addEventListener('click', () => {
  showProjectHome();
});

/* =========================================================
   모바일 메뉴
========================================================= */

$('#mobile-menu')?.addEventListener('click', () => {
  openMobileMenu();
});

$('#mobile-sidebar-close')?.addEventListener('click', () => {
  closeMobileMenu();
});

$('#mobile-overlay')?.addEventListener('click', () => {
  closeMobileMenu();
});

/* =========================================================
   계정
========================================================= */

$('#account-button')?.addEventListener('click', async () => {
  if (!cloudUser) {
    return;
  }

  if (confirm(`${cloudUser.email} 계정에서 로그아웃할까요?`)) {
    await cloud.auth.signOut();

    cloudUser = null;

    setAccount();

    $('#auth-dialog')?.showModal();
  }
});

/* =========================================================
   전체 클릭 이벤트
========================================================= */

document.addEventListener('click', (e) => {
  const target = e.target;

  const closeId = target.dataset?.close;

  if (closeId) {
    closeDialog(`#${closeId}`);
  }

  /* 사이드바 프로젝트 */
  const sidebarProject = target.closest('[data-project]');

  if (sidebarProject) {
    showProjectWorks(sidebarProject.dataset.project);

    return;
  }

  /* 프로젝트 대시보드 */
  const dashboardProject = target.closest('[data-dashboard-project]');

  if (dashboardProject) {
    showProjectWorks(dashboardProject.dataset.dashboardProject);

    return;
  }

  /* 대시보드 프로젝트 추가 */
  if (target.id === 'dashboard-add-project') {
    openProject();

    return;
  }

  /* 업무 카드 */
  const card = target.closest('[data-work]');

  if (card) {
    detail(card.dataset.work);
  }
});

/* =========================================================
   기간
========================================================= */

$('#periods')?.addEventListener('click', (e) => {
  const button = e.target.closest('[data-period]');

  if (!button) {
    return;
  }

  period = button.dataset.period;

  document
    .querySelectorAll('[data-period]')
    .forEach((item) => item.classList.toggle('active', item === button));

  renderWorks();
});

/* =========================================================
   검색 / 필터
========================================================= */

$('#search')?.addEventListener('input', renderWorks);

$('#status-filter')?.addEventListener('change', renderWorks);

$('#type-filter')?.addEventListener('change', renderWorks);

/* =========================================================
   상세정보 토글
========================================================= */

$('#details-toggle')?.addEventListener('click', () => {
  const details = $('#details');

  if (!details) {
    return;
  }

  details.hidden = !details.hidden;

  $('#details-toggle').textContent = details.hidden
    ? '＋ 상세 정보 추가'
    : '－ 상세 정보 접기';
});

$('#project-details-toggle')?.addEventListener('click', () => {
  const details = $('#project-details');

  if (!details) {
    return;
  }

  details.hidden = !details.hidden;

  $('#project-details-toggle').textContent = details.hidden
    ? '＋ 세부 정보 추가'
    : '－ 세부 정보 접기';
});

/* =========================================================
   프로젝트 저장
========================================================= */

$('#project-form')?.addEventListener('submit', async (e) => {
  e.preventDefault();

  const id = $('#project-id').value;

  const existing = id ? project(id) : null;

  const values = {
    name: $('#project-name').value.trim(),
    category: $('#project-category')?.value.trim() || '',
    color: $('#project-color').value,
    description: $('#project-description')?.value.trim() || '',
    contact: $('#project-contact')?.value.trim() || '',
    startDate: $('#project-start-date')?.value || '',
    endDate: $('#project-end-date')?.value || '',
    link: $('#project-link')?.value.trim() || '',
    note: $('#project-note')?.value.trim() || ''
  };

  if (!values.name) {
    alert('프로젝트 이름을 입력해 주세요.');

    $('#project-name').focus();

    return;
  }

  let savedProject;

  if (existing) {
    Object.assign(existing, values);

    existing.deletedAt = '';

    savedProject = existing;
  } else {
    const nextOrder = data.projects.length
      ? Math.max(...data.projects.map((p) => Number(p.sortOrder || 0))) + 1
      : 0;

    savedProject = {
      id: isUuid(id) ? id : makeId(),

      ...values,
      sortOrder: nextOrder,
      deletedAt: ''
    };

    data.projects.push(savedProject);
  }

  localSave();

  const ok = await upsertProject(savedProject);

  if (!ok) {
    if (!existing) {
      data.projects = data.projects.filter((p) => p.id !== savedProject.id);

      localSave();
    }

    return;
  }

  closeDialog('#project-dialog');

  render();
});

/* =========================================================
   업무 저장
========================================================= */

$('#work-form')?.addEventListener('submit', async (e) => {
  e.preventDefault();

  const id = $('#work-id').value;

  const old = data.works.find((w) => w.id === id);

  const work = {
    id: id || makeId(),
    createdAt: old?.createdAt || Date.now(),
    title: $('#work-title').value.trim(),
    projectId: $('#work-project').value,
    date: $('#work-date').value || today(),
    status: $('#work-status').value,
    type: $('#work-type')?.value || '',
    start: $('#work-start')?.value || '',
    description: $('#work-description')?.value.trim() || '',
    result: $('#work-result')?.value.trim() || '',
    next: $('#work-next')?.value.trim() || '',
    tags: ($('#work-tags')?.value || '')
      .split(',')
      .map((x) => x.trim())
      .filter(Boolean),
    link: $('#work-link')?.value.trim() || '',
    assignee: $('#work-assignee')?.value.trim() || '',
    instructor: $('#work-instructor')?.value.trim() || '',
    budget: Number($('#work-budget')?.value || 0),
    expectedRevenue: Number($('#work-expected-revenue')?.value || 0),
    taxInvoiceDate: $('#work-tax-invoice-date')?.value || '',
    paymentDueDate: $('#work-payment-due-date')?.value || '',
    receivedDate: $('#work-received-date')?.value || ''
  };

  if (!work.title) {
    alert('업무 제목을 입력해 주세요.');

    $('#work-title').focus();

    return;
  }

  if (!work.projectId) {
    alert('프로젝트를 선택해 주세요.');

    $('#work-project').focus();

    return;
  }

  if (old) {
    Object.assign(old, work);
  } else {
    data.works.push(work);
  }

  localSave();

  const ok = await upsertWork(work);

  if (!ok) {
    if (!old) {
      data.works = data.works.filter((w) => w.id !== work.id);

      localSave();
    }

    return;
  }

  closeDialog('#work-dialog');

  render();
});

/* =========================================================
   업무 상세 액션
========================================================= */

$('#detail-content')?.addEventListener('click', async (e) => {
  const container = $('#detail-content [data-detail-work-id]');

  const id = container?.dataset.detailWorkId;

  if (!id) {
    return;
  }

  /* 수정 */
  if (e.target.id === 'edit-work') {
    closeDialog('#detail-dialog');

    openWork(id);

    return;
  }

  /* 복제 */
  if (e.target.id === 'duplicate-work') {
    const original = data.works.find((w) => w.id === id);

    if (!original) {
      return;
    }

    const copied = {
      ...original,
      id: makeId(),
      date: today(),
      createdAt: Date.now(),
      status: '진행중'
    };

    data.works.push(copied);

    localSave();

    const ok = await upsertWork(copied);

    if (!ok) {
      data.works = data.works.filter((w) => w.id !== copied.id);

      localSave();

      return;
    }

    closeDialog('#detail-dialog');

    render();

    openWork(copied.id);

    return;
  }

  /* 삭제 */
  if (e.target.id === 'delete-work') {
    const w = data.works.find((item) => item.id === id);

    if (!w) {
      return;
    }

    if (!confirm(`“${w.title}” 업무 기록을 삭제할까요?`)) {
      return;
    }

    const ok = await deleteWorkFromCloud(id);

    if (!ok) {
      return;
    }

    data.works = data.works.filter((item) => item.id !== id);

    localSave();

    closeDialog('#detail-dialog');

    render();
  }
});

/* =========================================================
   프로젝트 관리
========================================================= */

$('#manage-project-list')?.addEventListener('click', (e) => {
  const editId = e.target.dataset.editProject;

  if (editId) {
    closeDialog('#projects-dialog');

    openProject(editId);
  }
});

/* =========================================================
   프로젝트 수정 (프로젝트 화면 안에서)
========================================================= */

$('#edit-current-project')?.addEventListener('click', () => {
  if (selectedProject) {
    openProject(selectedProject);
  }
});

/* =========================================================
   프로젝트 삭제 (프로젝트 화면 안에서)
========================================================= */

$('#delete-current-project')?.addEventListener('click', async () => {
  const id = selectedProject;

  const item = project(id);

  if (!item) {
    return;
  }

  const count = data.works.filter((w) => w.projectId === id).length;

  const message =
    count > 0
      ? `“${item.name}” 프로젝트를 삭제할까요?\n\n연결된 업무 ${count}개는 삭제되지 않습니다.`
      : `“${item.name}” 프로젝트를 삭제할까요?`;

  if (!confirm(message)) {
    return;
  }

  /*
   * 실제 DELETE가 아니라
   * deleted_at을 기록하는 방식입니다.
   */
  item.deletedAt = new Date().toISOString();

  localSave();

  const ok = await upsertProject(item);

  if (!ok) {
    item.deletedAt = '';

    localSave();

    return;
  }

  selectedProject = '';

  showProjectHome();
});

/* =========================================================
   데이터 관리
========================================================= */

$('#export-data')?.addEventListener('click', () => {
  const blob = new Blob([JSON.stringify(data, null, 2)], {
    type: 'application/json'
  });

  const url = URL.createObjectURL(blob);

  const a = document.createElement('a');

  a.href = url;

  a.download = `업무일지-${today()}.json`;

  a.click();

  URL.revokeObjectURL(url);
});

/* =========================================================
   전체 데이터 초기화
========================================================= */

$('#reset-data')?.addEventListener('click', async () => {
  if (!confirm('모든 프로젝트와 업무 기록을 삭제합니다. 계속할까요?')) {
    return;
  }

  if (cloudUser) {
    const [worksResult, projectsResult] = await Promise.all([
      cloud.from('work_items').delete().eq('user_id', cloudUser.id),
      cloud.from('projects').delete().eq('user_id', cloudUser.id)
    ]);

    if (worksResult.error || projectsResult.error) {
      showCloudError(
        '온라인 데이터를 삭제하지 못했습니다.',
        worksResult.error || projectsResult.error
      );

      return;
    }
  }

  data = {
    projects: [],
    works: []
  };

  selectedProject = '';

  localSave();

  closeDialog('#data-dialog');

  showProjectHome();
});

/* =========================================================
   로그인
========================================================= */

$('#auth-form')?.addEventListener('submit', async (e) => {
  e.preventDefault();

  const message = $('#auth-message');

  if (message) {
    message.textContent = '로그인 중…';
  }

  const { data: result, error } = await cloud.auth.signInWithPassword({
    email: $('#auth-email').value.trim(),
    password: $('#auth-password').value
  });

  if (error) {
    if (message) {
      message.textContent = error.message || '이메일 또는 비밀번호를 확인해 주세요.';
    }

    return;
  }

  cloudUser = result.user;

  closeDialog('#auth-dialog');

  setAccount();

  await migrateLocalToCloud();

  await loadCloud();
});

/* =========================================================
   회원가입
========================================================= */

$('#sign-up')?.addEventListener('click', async () => {
  const message = $('#auth-message');

  const email = $('#auth-email').value.trim();

  const password = $('#auth-password').value;

  if (!email || password.length < 6) {
    if (message) {
      message.textContent = '이메일과 6자 이상 비밀번호를 입력해 주세요.';
    }

    return;
  }

  if (message) {
    message.textContent = '회원가입 중…';
  }

  const { data: result, error } = await cloud.auth.signUp({
    email,
    password
  });

  if (error) {
    if (message) {
      message.textContent = error.message;
    }

    return;
  }

  if (!result.session) {
    if (message) {
      message.textContent = '이메일로 전송된 확인 링크를 누른 뒤 로그인해 주세요.';
    }

    return;
  }

  cloudUser = result.user;

  closeDialog('#auth-dialog');

  setAccount();

  await migrateLocalToCloud();

  await loadCloud();
});

/* =========================================================
   날짜 표시
========================================================= */

const todayLabel = $('#today-label');

if (todayLabel) {
  todayLabel.textContent = new Intl.DateTimeFormat('ko-KR', {
    year: 'numeric',
    month: 'long',
    day: 'numeric',
    weekday: 'long'
  }).format(new Date());
}

/* =========================================================
   시작
========================================================= */

normalizeData();

localSave();

render();

startCloud();