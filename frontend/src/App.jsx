import { useEffect, useMemo, useState } from 'react';
import { request, authHeaders } from './api.js';

const defaultTask = {
  title: '',
  dueDate: '',
  status: 'TODO',
  assignedToId: '',
  projectId: '',
};

const statusOptions = ['TODO', 'IN_PROGRESS', 'DONE'];
const statusLabel = {
  TODO: 'To Do',
  IN_PROGRESS: 'In Progress',
  DONE: 'Done',
};

const statusClass = (status) => {
  if (status === 'IN_PROGRESS') return 'in-progress';
  return status?.toLowerCase() ?? 'todo';
};

function App() {
  const [isAuthenticated, setIsAuthenticated] = useState(false);
  const [token, setToken] = useState('');
  const [role, setRole] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [message, setMessage] = useState('');
  const [view, setView] = useState('login');
  const [taskForm, setTaskForm] = useState(defaultTask);
  const [tasks, setTasks] = useState([]);
  const [assignedTasks, setAssignedTasks] = useState([]);
  const [overdueTasks, setOverdueTasks] = useState([]);
  const [projects, setProjects] = useState([]);
  const [projectForm, setProjectForm] = useState({ name: '' });
  const [formErrors, setFormErrors] = useState({});

  useEffect(() => {
    const savedToken = localStorage.getItem('taskmanager_token');
    const savedEmail = localStorage.getItem('taskmanager_email');
    const savedRole = localStorage.getItem('taskmanager_role');
    if (savedToken) {
      setToken(savedToken);
      setEmail(savedEmail || '');
      setRole(savedRole || '');
      setIsAuthenticated(true);
      setView('dashboard');
    }
  }, []);

  useEffect(() => {
    if (isAuthenticated) {
      loadAllTasks();
      loadAssignedTasks();
      loadOverdueTasks();
      loadProjects();
    }
  }, [isAuthenticated, token, role]);

  const saveSession = (tokenValue, emailValue, roleValue) => {
    localStorage.setItem('taskmanager_token', tokenValue);
    localStorage.setItem('taskmanager_email', emailValue);
    localStorage.setItem('taskmanager_role', roleValue);
    setToken(tokenValue);
    setEmail(emailValue);
    setRole(roleValue);
    setIsAuthenticated(true);
    setView('dashboard');
  };

  const clearSession = () => {
    localStorage.removeItem('taskmanager_token');
    localStorage.removeItem('taskmanager_email');
    localStorage.removeItem('taskmanager_role');
    setToken('');
    setEmail('');
    setRole('');
    setIsAuthenticated(false);
    setView('login');
  };

  const handleLogin = async () => {
    try {
      const payload = await request('/auth/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email, password }),
      });
      saveSession(payload.token, payload.email, payload.role);
      setMessage('Login successful. Loading dashboard...');
    } catch (error) {
      setMessage(error.message);
    }
  };

  const handleSignup = async () => {
    try {
      await request('/auth/signup', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email, password, role: 'MEMBER' }),
      });
      setMessage('Signup successful. Please login.');
      setView('login');
    } catch (error) {
      setMessage(error.message);
    }
  };

  const loadAllTasks = async () => {
    try {
      const data = await request('/tasks', {
        headers: authHeaders(token),
      });
      setTasks(data);
    } catch (error) {
      setMessage(error.message);
    }
  };

  const loadAssignedTasks = async () => {
    try {
      const data = await request('/tasks/assigned', {
        headers: authHeaders(token),
      });
      setAssignedTasks(data);
    } catch (error) {
      setMessage(error.message);
    }
  };

  const loadOverdueTasks = async () => {
    try {
      const data = await request('/tasks/overdue', {
        headers: authHeaders(token),
      });
      setOverdueTasks(data);
    } catch (error) {
      setMessage(error.message);
    }
  };

  const loadProjects = async () => {
    if (role !== 'ADMIN') {
      return;
    }
    try {
      const data = await request('/admin/projects', {
        headers: authHeaders(token),
      });
      setProjects(data);
    } catch (error) {
      console.warn('Could not load projects:', error.message);
    }
  };

  const validateTaskForm = () => {
    const errors = {};
    if (!taskForm.title.trim()) {
      errors.title = 'Title is required.';
    }
    if (!taskForm.dueDate) {
      errors.dueDate = 'Due date is required.';
    } else {
      const dueDate = new Date(taskForm.dueDate);
      const today = new Date();
      today.setHours(0, 0, 0, 0);
      if (dueDate < today) {
        errors.dueDate = 'Due date cannot be in the past.';
      }
    }
    setFormErrors(errors);
    return Object.keys(errors).length === 0;
  };

  const handleTaskCreate = async () => {
    if (!validateTaskForm()) {
      setMessage('Please fix the highlighted fields.');
      return;
    }

    try {
      await request('/tasks', {
        method: 'POST',
        headers: authHeaders(token),
        body: JSON.stringify({
          title: taskForm.title,
          dueDate: taskForm.dueDate,
          status: taskForm.status,
          assignedToId: Number(taskForm.assignedToId) || null,
          projectId: Number(taskForm.projectId) || null,
        }),
      });
      setMessage('Task created successfully.');
      setTaskForm(defaultTask);
      setFormErrors({});
      loadAllTasks();
      loadAssignedTasks();
      loadOverdueTasks();
    } catch (error) {
      setMessage(error.message);
    }
  };

  const handleProjectCreate = async () => {
    if (!projectForm.name.trim()) {
      setMessage('Project name is required.');
      return;
    }

    try {
      await request('/admin/projects', {
        method: 'POST',
        headers: authHeaders(token),
        body: JSON.stringify({ name: projectForm.name }),
      });
      setMessage('Project created successfully.');
      setProjectForm({ name: '' });
      loadProjects();
    } catch (error) {
      setMessage(error.message);
    }
  };

  const projectOptions = useMemo(() => {
    const source = projects.length ? projects : tasks.map((task) => task.project).filter(Boolean);
    const map = new Map();
    source.forEach((project) => {
      if (project?.id && !map.has(project.id)) {
        map.set(project.id, project.name);
      }
    });
    return Array.from(map.entries()).map(([id, name]) => ({ id, name }));
  }, [projects, tasks]);

  const projectGroups = useMemo(() => {
    const groups = {};
    tasks.forEach((task) => {
      const project = task.project || { id: null, name: 'Unassigned' };
      const key = project.id ?? 'unassigned';
      if (!groups[key]) {
        groups[key] = { project, tasks: [] };
      }
      groups[key].tasks.push(task);
    });
    return Object.values(groups);
  }, [tasks]);

  const selectProjectForTask = (projectId) => {
    const projectValue = projectId == null ? '' : String(projectId);
    setTaskForm({ ...taskForm, projectId: projectValue });
    setMessage(projectValue ? `Preparing task creation for project ${projectValue}.` : 'Preparing task creation without project.');
  };

  const updateStatus = async (id, status) => {
    try {
      await request(`/tasks/${id}/status`, {
        method: 'PUT',
        headers: authHeaders(token),
        body: JSON.stringify(status),
      });
      setMessage(`Task updated to ${status}.`);
      loadAllTasks();
      loadAssignedTasks();
      loadOverdueTasks();
    } catch (error) {
      setMessage(error.message);
    }
  };

  const taskIsOverdue = (task) => {
    if (!task?.dueDate) return false;
    const due = new Date(task.dueDate);
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    return task.status !== 'DONE' && due < today;
  };

  const statusSummary = useMemo(
    () =>
      statusOptions.reduce(
        (summary, status) => {
          summary[status] = tasks.filter((task) => task.status === status).length;
          return summary;
        },
        { TODO: 0, IN_PROGRESS: 0, DONE: 0 }
      ),
    [tasks]
  );

  const summaryItems = useMemo(
    () => [
      { title: 'Total tasks', value: tasks.length, variant: 'primary' },
      { title: 'Assigned to me', value: assignedTasks.length, variant: 'secondary' },
      { title: 'Overdue tasks', value: overdueTasks.length, variant: 'danger' },
      { title: 'Total projects', value: projectGroups.length, variant: 'primary' },
    ],
    [tasks.length, assignedTasks.length, overdueTasks.length, projectGroups.length]
  );

  const TaskCard = ({ task, showActions = false }) => {
    const overdue = taskIsOverdue(task);
    return (
      <article className={`task-item ${overdue ? 'overdue' : ''}`}>
        <div className="task-main">
          <div>
            <h3>{task.title}</h3>
            <p className="task-subtitle">
              {task.project?.name ? `${task.project.name} · ` : ''}
              {task.assignedTo?.email || 'Unassigned'}
            </p>
          </div>
          <div className="task-meta">
            <span className={`status-pill ${statusClass(task.status)}`}>
              {statusLabel[task.status] ?? task.status}
            </span>
            <span className="due-date">{task.dueDate}</span>
          </div>
        </div>

        {showActions && (
          <div className="task-actions">
            {statusOptions.map((status) => (
              <button
                key={status}
                type="button"
                className={`btn mini-btn ${status === task.status ? 'active-action' : ''}`}
                onClick={() => updateStatus(task.id, status)}
                disabled={status === task.status}
              >
                {statusLabel[status]}
              </button>
            ))}
          </div>
        )}
      </article>
    );
  };

  return (
    <div className="page-shell">
      <header className="hero-panel">
        <div className="hero-copy">
          <span className="eyebrow">Team Task Manager</span>
          <h1>Modern task tracking for your team.</h1>
          <p>
            A clean dashboard for task creation, assignment, progress tracking, and overdue insights.
          </p>
          <div className="pill-grid">
            <span>Fast setup</span>
            <span>Clear status</span>
            <span>Better collaboration</span>
          </div>
        </div>

        <aside className="panel glass-panel auth-panel">
          {!isAuthenticated ? (
            <>
              <div className="auth-tabs" role="tablist">
                <button
                  type="button"
                  className={view === 'login' ? 'active' : ''}
                  onClick={() => setView('login')}
                  aria-selected={view === 'login'}
                >
                  Login
                </button>
                <button
                  type="button"
                  className={view === 'signup' ? 'active' : ''}
                  onClick={() => setView('signup')}
                  aria-selected={view === 'signup'}
                >
                  Signup
                </button>
              </div>

              <div className="form-group">
                <label htmlFor="email">Email</label>
                <input
                  id="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="email@example.com"
                  type="email"
                />
              </div>
              <div className="form-group">
                <label htmlFor="password">Password</label>
                <input
                  id="password"
                  type="password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="••••••••"
                />
              </div>
              <button type="button" className="btn primary-btn" onClick={view === 'login' ? handleLogin : handleSignup}>
                {view === 'login' ? 'Login' : 'Signup'}
              </button>
            </>
          ) : (
            <>
              <div className="status-bar">
                <div>
                  <p className="status-label">Signed in as</p>
                  <strong>{email}</strong>
                </div>
                <span className="role-badge">{role}</span>
              </div>
              <div className="dashboard-summary status-cards">
                {summaryItems.map((item) => (
                  <article key={item.title} className={`status-card ${item.variant}`}>
                    <span>{item.title}</span>
                    <strong>{item.value}</strong>
                  </article>
                ))}
              </div>
              <button type="button" className="btn secondary-btn wide-btn" onClick={clearSession}>
                Logout
              </button>
            </>
          )}

          {message && (
            <div className="feedback" role="status">
              {message}
            </div>
          )}
        </aside>
      </header>

      {isAuthenticated && (
        <main className="dashboard-grid">
          <section className="card form-card">
            <div className="section-header">
              <div>
                <h2>Create Task</h2>
                <p>Fill out the task details to add it to the team board.</p>
              </div>
            </div>

            <div className="form-grid">
              <div className="form-group">
                <label htmlFor="task-title">Title</label>
                <input
                  id="task-title"
                  value={taskForm.title}
                  onChange={(e) => setTaskForm({ ...taskForm, title: e.target.value })}
                  aria-invalid={!!formErrors.title}
                />
                {formErrors.title && <span className="input-error">{formErrors.title}</span>}
              </div>
              <div className="form-group">
                <label htmlFor="task-due-date">Due Date</label>
                <input
                  id="task-due-date"
                  type="date"
                  value={taskForm.dueDate}
                  onChange={(e) => setTaskForm({ ...taskForm, dueDate: e.target.value })}
                  aria-invalid={!!formErrors.dueDate}
                />
                {formErrors.dueDate && <span className="input-error">{formErrors.dueDate}</span>}
              </div>
              <div className="form-group">
                <label htmlFor="task-status">Status</label>
                <select
                  id="task-status"
                  value={taskForm.status}
                  onChange={(e) => setTaskForm({ ...taskForm, status: e.target.value })}
                >
                  {statusOptions.map((status) => (
                    <option key={status} value={status}>
                      {statusLabel[status]}
                    </option>
                  ))}
                </select>
              </div>
              <div className="form-group">
                <label htmlFor="task-assigned">Assigned To (User ID)</label>
                <input
                  id="task-assigned"
                  value={taskForm.assignedToId}
                  onChange={(e) => setTaskForm({ ...taskForm, assignedToId: e.target.value })}
                  placeholder="Optional"
                />
              </div>
              <div className="form-group">
                <label htmlFor="task-project">Project</label>
                <select
                  id="task-project"
                  value={taskForm.projectId}
                  onChange={(e) => setTaskForm({ ...taskForm, projectId: e.target.value })}
                >
                  <option value="">Unassigned</option>
                  {projectOptions.map((project) => (
                    <option key={project.id} value={project.id}>
                      {project.name}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <button type="button" className="btn primary-btn wide-btn" onClick={handleTaskCreate}>
              Create Task
            </button>
          </section>

          <section className="card project-panel">
            <div className="section-header">
              <div>
                <h2>Projects</h2>
                <p>Tasks are grouped by project so you can create and review them in context.</p>
              </div>
            </div>

            {role === 'ADMIN' && (
              <div className="project-create-form">
                <div className="form-group">
                  <label htmlFor="project-name">New Project Name</label>
                  <input
                    id="project-name"
                    value={projectForm.name}
                    onChange={(e) => setProjectForm({ name: e.target.value })}
                    placeholder="Enter project name"
                  />
                </div>
                <button type="button" className="btn primary-btn" onClick={handleProjectCreate}>
                  Create Project
                </button>
              </div>
            )}

            <div className="project-grid">
              {projectGroups.map((group) => (
                <article key={group.project.id ?? 'unassigned'} className="project-card">
                  <div>
                    <h3>{group.project.name}</h3>
                    <p>{group.tasks.length} task{group.tasks.length === 1 ? '' : 's'}</p>
                  </div>
                  <div className="project-card-meta">
                    <span>{group.tasks.filter(taskIsOverdue).length} overdue</span>
                    <button
                      type="button"
                      className="btn mini-btn"
                      onClick={() => selectProjectForTask(group.project.id)}
                    >
                      Create task
                    </button>
                  </div>
                </article>
              ))}
            </div>
          </section>

          <section className="card status-panel">
            <div className="section-header">
              <div>
                <h2>Task Status Summary</h2>
                <p>Quickly see how work is distributed across statuses.</p>
              </div>
              <button type="button" className="btn mini-btn" onClick={loadAllTasks}>
                Refresh
              </button>
            </div>

            <div className="status-pill-grid">
              {statusOptions.map((status) => (
                <article key={status} className={`status-pill-card ${statusClass(status)}`}>
                  <span>{statusLabel[status]}</span>
                  <strong>{statusSummary[status]}</strong>
                </article>
              ))}
            </div>
          </section>

          <section className="card">
            <div className="section-header">
              <div>
                <h2>My Tasks</h2>
                <p>Tasks assigned to you with quick actions.</p>
              </div>
              <button type="button" className="btn mini-btn" onClick={loadAssignedTasks}>
                Refresh
              </button>
            </div>
            <div className="task-list">
              {assignedTasks.length ? (
                assignedTasks.map((task) => <TaskCard key={task.id} task={task} showActions />)
              ) : (
                <p className="empty-state">No tasks assigned to you yet.</p>
              )}
            </div>
          </section>

          <section className="card overdue-panel">
            <div className="section-header">
              <div>
                <h2>Overdue Tasks</h2>
                <p>These items need attention now.</p>
              </div>
              <button type="button" className="btn mini-btn" onClick={loadOverdueTasks}>
                Refresh
              </button>
            </div>
            <div className="task-list">
              {overdueTasks.length ? (
                overdueTasks.map((task) => <TaskCard key={task.id} task={task} />)
              ) : (
                <p className="empty-state">No overdue tasks found.</p>
              )}
            </div>
          </section>

          <section className="card all-tasks-card">
            <div className="section-header">
              <div>
                <h2>All Tasks</h2>
                <p>A complete view of tasks from the backend.</p>
              </div>
              <button type="button" className="btn mini-btn" onClick={loadAllTasks}>
                Refresh
              </button>
            </div>
            <div className="task-list">
              {tasks.length ? (
                tasks.map((task) => <TaskCard key={task.id} task={task} />)
              ) : (
                <p className="empty-state">No tasks loaded.</p>
              )}
            </div>
          </section>
        </main>
      )}
    </div>
  );
}

export default App;
