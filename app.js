// Task manager app (accessible, localStorage-backed)
(function(){
  const form = document.getElementById('task-form');
  const input = document.getElementById('task-input');
  const list = document.getElementById('tasks');
  const statusEl = document.getElementById('status');
  const STORAGE_KEY = 'copilot_tasks_v1';
  const THEME_KEY = 'copilot_theme_v1';

  // Contract: tasks are objects {id: string, text: string, done: boolean}
  function loadTasks(){
    try{
      const raw = localStorage.getItem(STORAGE_KEY);
      return raw ? JSON.parse(raw) : [];
    }catch(e){
      console.error('Failed to load tasks', e);
      return [];
    }
  }

  function saveTasks(tasks){
    localStorage.setItem(STORAGE_KEY, JSON.stringify(tasks));
  }

  function createTaskElement(task){
    const li = document.createElement('li');
    li.className = 'task-item';
    li.setAttribute('data-id', task.id);
    li.tabIndex = -1;

    // checkbox
    const cbWrap = document.createElement('div');
    cbWrap.className = 'checkbox';
    const checkbox = document.createElement('input');
    checkbox.type = 'checkbox';
    checkbox.checked = !!task.done;
    checkbox.setAttribute('aria-label', task.text);
    checkbox.addEventListener('change', onToggle);
    cbWrap.appendChild(checkbox);

    // label
    const label = document.createElement('div');
    label.className = 'label';
    label.textContent = task.text;

    // controls
    const controls = document.createElement('div');
    controls.className = 'controls';

    const del = document.createElement('button');
    del.className = 'btn-icon btn-delete';
    del.type = 'button';
    del.title = '刪除任務';
    del.setAttribute('aria-label', '刪除：' + task.text);
    del.innerText = '刪除';
    del.addEventListener('click', onDelete);

    controls.appendChild(del);

    li.appendChild(cbWrap);
    li.appendChild(label);
    li.appendChild(controls);

    if(task.done){ li.classList.add('completed') }

    // keyboard: space/enter toggles checkbox when focused on item
    li.addEventListener('keydown', function(e){
      if(e.key === ' ' || e.key === 'Spacebar' || e.key === 'Enter'){
        e.preventDefault();
        checkbox.checked = !checkbox.checked;
        checkbox.dispatchEvent(new Event('change', {bubbles:true}));
      }
    });

    return li;
  }

  // filter: 'all' | 'completed' | 'pending'
  let currentFilter = 'all';

  // Theme handling: dark (default) or light
  function getPreferredTheme(){
    const saved = localStorage.getItem(THEME_KEY);
    if(saved === 'light' || saved === 'dark') return saved;
    // fallback to system preference
    if(window.matchMedia && window.matchMedia('(prefers-color-scheme: light)').matches) return 'light';
    return 'dark';
  }

  function applyTheme(theme){
    const root = document.documentElement;
    if(theme === 'light'){
      root.classList.add('light');
      const btn = document.getElementById('theme-toggle');
      if(btn) btn.setAttribute('aria-pressed','true');
    }else{
      root.classList.remove('light');
      const btn = document.getElementById('theme-toggle');
      if(btn) btn.setAttribute('aria-pressed','false');
    }
    localStorage.setItem(THEME_KEY, theme);
  }

  // initialize theme on load
  const initialTheme = getPreferredTheme();
  applyTheme(initialTheme);

  // toggle handler
  document.addEventListener('click', function(e){
    const t = e.target.closest && e.target.closest('#theme-toggle');
    if(t){
      const newTheme = document.documentElement.classList.contains('light') ? 'dark' : 'light';
      applyTheme(newTheme);
    }
  });

  function applyFilter(tasks){
    if(currentFilter === 'all') return tasks;
    if(currentFilter === 'completed') return tasks.filter(t => t.done);
    if(currentFilter === 'pending') return tasks.filter(t => !t.done);
    return tasks;
  }

  function render(){
    list.innerHTML = '';
    const tasks = applyFilter(loadTasks());
    if(tasks.length === 0){
      const empty = document.createElement('li');
      empty.className = 'task-item small';
      empty.textContent = '目前沒有任務，請新增一個。';
      empty.setAttribute('aria-hidden', 'false');
      list.appendChild(empty);
      return;
    }
    tasks.forEach(t => list.appendChild(createTaskElement(t)));
  }

  function onToggle(e){
    const li = e.target.closest('li');
    const id = li && li.getAttribute('data-id');
    if(!id) return;
    const tasks = loadTasks();
    const idx = tasks.findIndex(t => t.id === id);
    if(idx === -1) return;
    tasks[idx].done = e.target.checked;
    saveTasks(tasks);
    if(tasks[idx].done) li.classList.add('completed'); else li.classList.remove('completed');
    if(statusEl) statusEl.textContent = tasks[idx].done ? '已標記完成' : '已標記未完成';
  }

  function onDelete(e){
    const li = e.target.closest('li');
    const id = li && li.getAttribute('data-id');
    if(!id) return;
    let tasks = loadTasks();
    tasks = tasks.filter(t => t.id !== id);
    saveTasks(tasks);
    render();
    if(statusEl) statusEl.textContent = '已刪除任務';
  }

  function addTask(text){
    const trimmed = String(text || '').trim();
    if(!trimmed) return {ok:false, reason:'empty'};
    if(trimmed.length > 200) return {ok:false, reason:'too-long'};
    const tasks = loadTasks();
    const task = { id: 't_' + Date.now() + '_' + Math.random().toString(36).slice(2,8), text: trimmed, done:false };
    tasks.unshift(task);
    saveTasks(tasks);
    render();
    if(statusEl) statusEl.textContent = '已新增任務';
    return {ok:true, task};
  }

  form.addEventListener('submit', function(e){
    e.preventDefault();
    // trim input and prevent submitting empty tasks
    const trimmed = (input.value || '').trim();
    if(!trimmed){
      input.setAttribute('aria-invalid', 'true');
      if(statusEl) statusEl.textContent = '請輸入任務內容';
      input.focus();
      return;
    }
    input.removeAttribute('aria-invalid');
    input.value = trimmed;
    const result = addTask(input.value);
    if(result.ok){
      input.value = '';
      input.focus();
    }else{
      // simple feedback
      if(result.reason === 'empty'){
        input.setAttribute('aria-invalid','true');
      }else if(result.reason === 'too-long'){
        alert('任務太長，請限制在 200 字內。');
      }
    }
  });

  // filter buttons wiring
  function updateFilterButtons(){
    const btns = document.querySelectorAll('.filter-btn');
    btns.forEach(b => b.setAttribute('aria-pressed', String(b.dataset.filter === currentFilter)));
  }

  document.addEventListener('click', function(e){
    const btn = e.target.closest && e.target.closest('.filter-btn');
    if(!btn) return;
    const f = btn.dataset.filter;
    if(!f) return;
    currentFilter = f;
    updateFilterButtons();
    render();
  });

  // support keyboard activation for filter buttons (Enter/Space)
  document.addEventListener('keydown', function(e){
    const btn = e.target && e.target.classList && e.target.classList.contains('filter-btn') ? e.target : null;
    if(!btn) return;
    if(e.key === ' ' || e.key === 'Spacebar' || e.key === 'Enter'){
      e.preventDefault();
      btn.click();
    }
  });

  // Initialize
  updateFilterButtons();
  render();
})();
