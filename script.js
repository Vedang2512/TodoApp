// === DOM Elements ===
const inputBox = document.getElementById("input-box");
const addTaskBtn = document.getElementById("input-button");
const taskList = document.getElementById("list-container");
const completedCounter = document.getElementById("completed-counter");
const uncompletedCounter = document.getElementById("uncompleted-counter");
const taskSearch = document.getElementById("task-search");
const filterButtons = document.querySelectorAll(".filter-btn");
const themeToggle = document.getElementById("theme-toggle");
const taskDate = document.getElementById("task-date");
const taskRecurring = document.getElementById("task-recurring");
const multiControls = document.getElementById("multi-controls");

// Multi-select buttons
const multiCompleteBtn = document.getElementById("multi-complete");
const multiDeleteBtn = document.getElementById("multi-delete");
const multiEditBtn = document.getElementById("multi-edit");

// New elements for priority and tags
const taskPriority = document.createElement("select");
taskPriority.id = "task-priority";
taskPriority.title = "Priority";
taskPriority.innerHTML = `
  <option value="low">Low</option>
  <option value="medium">Medium</option>
  <option value="high">High</option>
`;

const taskTags = document.createElement("input");
taskTags.id = "task-tags";
taskTags.placeholder = "Tags (comma separated)";
taskTags.title = "Tags";

// Inject priority & tags into form
const todoForm = document.getElementById("todo-form");
todoForm.insertBefore(taskPriority, addTaskBtn);
todoForm.insertBefore(taskTags, addTaskBtn);

let currentFilter = "all";
let tasks = JSON.parse(localStorage.getItem("tasks")) || [];
let theme = localStorage.getItem("theme") || "dark";
let selectedTasks = new Set();
let historyTasks = JSON.parse(localStorage.getItem("history")) || []; // for undo/recently completed

if (theme === "light") document.body.classList.add("light-mode");

// === Toast helper ===
function showToast(message, type = "info") {
  const container = document.getElementById("toast-container");
  if (!container) return;
  const toast = document.createElement("div");
  toast.className = `toast ${type}`;
  toast.textContent = message;
  container.appendChild(toast);
  setTimeout(() => toast.remove(), 3000);
}

// === Save tasks & history ===
function saveTasks() {
  localStorage.setItem("tasks", JSON.stringify(tasks));
  localStorage.setItem("history", JSON.stringify(historyTasks));
}

// === Render tasks ===
function renderTasks() {
  taskList.innerHTML = "";
  selectedTasks.clear();
  multiControls.style.display = "none";

  let completed = 0,
    uncompleted = 0;
  const searchText = taskSearch?.value.toLowerCase() || "";
  const today = new Date().toISOString().split("T")[0];

  // Sort by priority -> high > medium > low -> then due date
  tasks.sort((a, b) => {
    const priorityOrder = { high: 3, medium: 2, low: 1 };
    const diff = priorityOrder[b.priority] - priorityOrder[a.priority];
    if (diff !== 0) return diff;
    if (a.dueDate && b.dueDate) return new Date(a.dueDate) - new Date(b.dueDate);
    return 0;
  });

  tasks.forEach((task, index) => {
    if (currentFilter === "completed" && !task.completed) return;
    if (currentFilter === "uncompleted" && task.completed) return;
    if (!task.text.toLowerCase().includes(searchText)) return;

    const li = document.createElement("li");
    li.classList.add(`priority-${task.priority}`);
    if (task.completed) li.classList.add("completed");
    if (!task.completed && task.dueDate && task.dueDate < today) li.classList.add("overdue");

    // Tags display
    let tagsHTML = "";
    if (task.tags && task.tags.length > 0) {
      tagsHTML = `<span class="task-tags">${task.tags.map(tag => `<span>${tag}</span>`).join(" ")}</span>`;
    }

    // Recurring badge
    let recurringBadge = "";
    if (task.recurring && task.recurring !== "none") {
      recurringBadge = `<span class="recurring-badge">${task.recurring}</span>`;
    }

    const dueText = task.dueDate
      ? task.completed
        ? ""
        : task.dueDate < today
        ? ` (Overdue: ${task.dueDate})`
        : ` (Due: ${task.dueDate})`
      : "";

    li.innerHTML = `
      <label>
        <input type="checkbox" class="task-checkbox" ${task.completed ? "checked" : ""}>
        <span>${task.text}${dueText}</span>
        ${recurringBadge}
        ${tagsHTML}
      </label>
      <div class="task-buttons">
        <button class="edit-btn" title="Edit Task">✏️</button>
        <button class="delete-btn" title="Delete Task">🗑️</button>
      </div>
    `;
    taskList.appendChild(li);

    const checkbox = li.querySelector(".task-checkbox");
    const editBtn = li.querySelector(".edit-btn");
    const deleteBtn = li.querySelector(".delete-btn");

    // === Checkbox toggle & multi-select ===
    checkbox.addEventListener("change", (e) => {
      if (e.shiftKey) {
        if (checkbox.checked) selectedTasks.add(index);
        else selectedTasks.delete(index);
        multiControls.style.display = selectedTasks.size ? "block" : "none";
        li.classList.toggle("selected", checkbox.checked);
      } else {
        task.completed = !task.completed;
        if (task.completed) historyTasks.unshift({ ...task, completedAt: today });
        saveTasks();
        renderTasks();
        task.completed
          ? showToast("🎉 Task Completed!", "success")
          : showToast("↩️ Task Marked Incomplete", "warn");
      }
    });

    // === Edit task ===
    editBtn.addEventListener("click", () => {
      const newText = prompt("Edit task:", task.text);
      if (newText !== null && newText.trim() !== "") {
        task.text = newText.trim();
        task.completed = false;
        saveTasks();
        renderTasks();
        showToast("✏️ Task Edited!", "info");
      }
    });

    // === Delete task with undo ===
    deleteBtn.addEventListener("click", () => {
      const deletedTask = { ...task };
      tasks.splice(index, 1);
      saveTasks();
      renderTasks();
      showToast("🗑️ Task Deleted! (Undo 3s)", "error");
      setTimeout(() => {
        const undo = confirm("Undo delete?");
        if (undo) {
          tasks.splice(index, 0, deletedTask);
          saveTasks();
          renderTasks();
          showToast("↩️ Task Restored!", "info");
        }
      }, 3000);
    });

    task.completed ? completed++ : uncompleted++;
  });

  completedCounter.textContent = completed;
  uncompletedCounter.textContent = uncompleted;

  renderRecentlyCompleted();
}

// === Render Recently Completed ===
function renderRecentlyCompleted() {
  let recentContainer = document.getElementById("recent-container");
  if (!recentContainer) {
    recentContainer = document.createElement("div");
    recentContainer.id = "recent-container";
    recentContainer.innerHTML = "<h3>Recently Completed</h3><ul id='recent-list'></ul>";
    todoForm.parentNode.appendChild(recentContainer);
  }
  const recentList = document.getElementById("recent-list");
  recentList.innerHTML = "";
  historyTasks.slice(0, 5).forEach(task => {
    recentList.innerHTML += `<li>${task.text} ${task.completedAt ? `(Completed: ${task.completedAt})` : ""}</li>`;
  });
}

// === Add task ===
addTaskBtn.addEventListener("click", () => {
  const taskText = inputBox.value.trim();
  if (!taskText) {
    alert("Please write down a task");
    return;
  }
  const tags = taskTags.value
    .split(",")
    .map(tag => tag.trim())
    .filter(tag => tag.length > 0);

  tasks.push({
    text: taskText,
    completed: false,
    dueDate: taskDate.value || "",
    recurring: taskRecurring.value || "none",
    priority: taskPriority.value || "low",
    tags: tags
  });
  saveTasks();
  inputBox.value = "";
  taskDate.value = "";
  taskRecurring.value = "none";
  taskPriority.value = "low";
  taskTags.value = "";
  renderTasks();
  showToast("✅ Task Added!", "success");
});

// === Filters ===
filterButtons.forEach((btn) => {
  btn.addEventListener("click", () => {
    filterButtons.forEach((b) => b.classList.remove("active"));
    btn.classList.add("active");
    currentFilter = btn.dataset.filter;
    renderTasks();
  });
});

// === Search tasks ===
taskSearch?.addEventListener("input", () => renderTasks());

// === Theme toggle ===
themeToggle?.addEventListener("click", () => {
  document.body.classList.toggle("light-mode");
  localStorage.setItem(
    "theme",
    document.body.classList.contains("light-mode") ? "light" : "dark"
  );
});

// === Multi-select actions ===
multiCompleteBtn?.addEventListener("click", () => {
  selectedTasks.forEach((i) => {
    tasks[i].completed = true;
    historyTasks.unshift({ ...tasks[i], completedAt: new Date().toISOString().split("T")[0] });
  });
  saveTasks();
  renderTasks();
  showToast("✅ Selected tasks completed!", "success");
});

multiDeleteBtn?.addEventListener("click", () => {
  const sortedIndexes = Array.from(selectedTasks).sort((a, b) => b - a);
  sortedIndexes.forEach((i) => tasks.splice(i, 1));
  saveTasks();
  renderTasks();
  showToast("🗑️ Selected tasks deleted!", "error");
});

multiEditBtn?.addEventListener("click", () => {
  selectedTasks.forEach((i) => {
    const newText = prompt("Edit task:", tasks[i].text);
    if (newText !== null && newText.trim() !== "") tasks[i].text = newText.trim();
    tasks[i].completed = false;
  });
  saveTasks();
  renderTasks();
  showToast("✏️ Selected tasks edited!", "info");
});

// === Keyboard shortcuts ===
document.addEventListener("keydown", (e) => {
  if (e.key === "Enter") addTaskBtn.click();
  if (e.ctrlKey && e.key.toLowerCase() === "f") {
    e.preventDefault();
    taskSearch.focus();
  }
});

// === Initial render ===
renderTasks();
