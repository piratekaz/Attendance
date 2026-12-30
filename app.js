/* Attendance Tracker application
   Sections: state, persistence, calculations, rendering, interactions,
   subject form, theme, and startup. */
(function () {
  "use strict";

  // 01. Application state and constants
  var STORAGE_KEY = "attendance-v3";
  var CIRCUMFERENCE = 226.19;
  var subjects = [];
  var pendingStatus = {};
  var pendingDeleteId = null;
  var editingId = null;
  var toastTimer = null;
  var lastMarkedId = null;

  function byId(id) {
    return document.getElementById(id);
  }

  function clampInteger(value, min, max, fallback) {
    var number = Math.floor(Number(value));
    return isFinite(number) ? Math.min(max, Math.max(min, number)) : fallback;
  }

  function escapeHtml(value) {
    return String(value).replace(/[&<>"']/g, function (character) {
      return {
        "&": "&amp;",
        "<": "&lt;",
        ">": "&gt;",
        '"': "&quot;",
        "'": "&#39;"
      }[character];
    });
  }

  function createId() {
    return Date.now().toString(36) + Math.random().toString(36).slice(2, 8);
  }

  function formatHours(count) {
    return count + " hour" + (count === 1 ? "" : "s");
  }

  function percentage(attended, total) {
    return total > 0
      ? (Math.floor(attended * 1000 / total) / 10).toFixed(1)
      : "0.0";
  }

  // 02. Local storage: load and save
  function loadSubjects() {
    try {
      var stored = JSON.parse(localStorage.getItem(STORAGE_KEY) || "[]");
      if (!Array.isArray(stored)) stored = [];

      subjects = stored
        .filter(function (subject) {
          return subject && typeof subject.name === "string" && subject.name.trim();
        })
        .map(function (subject) {
          var total = clampInteger(subject.c, 0, 100000, 0);
          var attended = Math.min(clampInteger(subject.a, 0, 100000, 0), total);
          var history = Array.isArray(subject.u)
            ? subject.u.filter(function (entry) {
                return Array.isArray(entry) &&
                  entry.length === 2 &&
                  Number.isInteger(entry[0]) &&
                  Number.isInteger(entry[1]) &&
                  entry[0] >= 0 &&
                  entry[1] >= 0 &&
                  entry[0] <= entry[1];
              }).slice(-50)
            : [];

          return {
            id: String(subject.id || createId()),
            name: subject.name.trim().slice(0, 60),
            target: clampInteger(subject.t, 1, 100, 75),
            attended: attended,
            total: total,
            history: history
          };
        });
    } catch (error) {
      subjects = [];
    }
  }

  function saveSubjects() {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(subjects.map(function (subject) {
        return {
          id: subject.id,
          name: subject.name,
          t: subject.target,
          a: subject.attended,
          c: subject.total,
          u: subject.history
        };
      })));
    } catch (error) {
      // Storage may be unavailable; keep the current session usable.
    }
  }

  // 03. Attendance status and calculations
  function getStatus(subject) {
    if (subject.total <= 0) {
      return {
        className: "none",
        message: "Mark your first hour to see where you stand.",
        belowTarget: false
      };
    }

    var difference = 100 * subject.attended - subject.target * subject.total;

    if (difference >= 0) {
      var hoursCanMiss = Math.floor(difference / subject.target);
      return hoursCanMiss > 0
        ? {
            className: "ok",
            message: "You can miss " + formatHours(hoursCanMiss) +
              " and stay at " + subject.target + "% or above.",
            belowTarget: false
          }
        : {
            className: "warn",
            message: "Right at target. Missing any hour drops you below " +
              subject.target + "%.",
            belowTarget: false
          };
    }

    if (subject.target >= 100) {
      return {
        className: "bad",
        message: "A 100% target can't be recovered after a missed hour.",
        belowTarget: true
      };
    }

    return {
      className: "bad",
      message: "Attend the next " +
        formatHours(Math.ceil(-difference / (100 - subject.target))) +
        " in a row to reach " + subject.target + "%.",
      belowTarget: true
    };
  }


  // 04. Subject card rendering and dashboard
  function renderSubject(subject, index) {
    var status = getStatus(subject);
    var attendance = percentage(subject.attended, subject.total);
    var circumferenceOffset = CIRCUMFERENCE *
      (1 - Math.min(100, Number(attendance)) / 100);
    var deleteControls = pendingDeleteId === subject.id
      ? '<button class="sm dng" data-action="confirm-delete">Confirm</button>' +
        '<button class="sm" data-action="cancel-delete">Cancel</button>'
      : '<button class="sm" data-action="delete">Delete</button>';

    var hourButtons = [1, 2, 3, 4, 5].map(function (hours) {
      return '<button class="hour-pick" data-action="mark-hours" data-hours="' +
        hours + '" ' + (pendingStatus[subject.id] ? "" : "disabled") + '>' +
        '<span>' + hours + '</span><small>hr' +
        (hours === 1 ? "" : "s") + '</small></button>';
    }).join("");

    return '<article class="card" data-id="' + escapeHtml(subject.id) + '">' +
      '<div class="tabl mono">+ Subject ' +
      ("0" + (index + 1)).slice(-2) + '</div>' +
      '<div class="head">' +
        '<svg class="ring" viewBox="0 0 84 84" role="img" aria-label="' +
          attendance + ' percent">' +
          '<circle class="trk" cx="42" cy="42" r="36" fill="none" stroke-width="7"/>' +
          (subject.total > 0
            ? '<circle cx="42" cy="42" r="36" fill="none" style="stroke:var(--' +
              status.className + ')" stroke-width="7" stroke-linecap="round" ' +
              'stroke-dasharray="' + CIRCUMFERENCE + '" stroke-dashoffset="' +
              circumferenceOffset + '" transform="rotate(-90 42 42)"/>'
            : "") +
          '<line class="tick" x1="42" y1="1" x2="42" y2="11" stroke-width="2.5" ' +
            'stroke-linecap="round" transform="rotate(' +
            (subject.target * 3.6) + ' 42 42)"/>' +
          '<text class="rt" x="42" y="47" text-anchor="middle">' +
            attendance + '%</text>' +
        '</svg>' +
        '<div><div class="name">' + escapeHtml(subject.name) + '</div>' +
          '<div class="mu">' + subject.attended + ' of ' + subject.total +
          ' hours · target ' + subject.target + '%</div></div>' +
      '</div>' +
      '<div class="msg ' + status.className + '">' +
        escapeHtml(status.message) + '</div>' +
      '<div class="mark-actions">' +
        '<button class="pb ' + (pendingStatus[subject.id] === "P" ? "selected" : "") +
          '" data-action="present" aria-pressed="' +
          (pendingStatus[subject.id] === "P") + '">Present</button>' +
        '<button class="ab ' + (pendingStatus[subject.id] === "A" ? "selected" : "") +
          '" data-action="absent" aria-pressed="' +
          (pendingStatus[subject.id] === "A") + '">Absent</button>' +
      '</div>' +
      '<div class="hour-picks" aria-label="Choose number of hours">' +
        hourButtons + '</div>' +
      '<div class="foot">' +
        '<button class="sm" data-action="undo" ' +
          (subject.history.length ? "" : "disabled") + '>Undo</button>' +
        '<span class="row"><button class="sm" data-action="edit">Edit</button>' +
          deleteControls + '</span>' +
      '</div>' +
    '</article>';
  }

  function render() {
    var attendedTotal = 0;
    var hoursTotal = 0;
    var belowTargetCount = 0;

    subjects.forEach(function (subject) {
      attendedTotal += subject.attended;
      hoursTotal += subject.total;
      if (getStatus(subject).belowTarget) belowTargetCount++;
    });

    byId("ov").textContent = percentage(attendedTotal, hoursTotal) + "%";
    byId("sn").textContent = subjects.length;
    byId("sl").textContent = belowTargetCount;
    byId("sh").textContent = hoursTotal;

    byId("list").innerHTML = subjects.length
      ? subjects.map(renderSubject).join("")
      : '<div class="empty"><b>No subjects yet</b><br>' +
        'Tap “+ Add subject” to start tracking.</div>';
  }

  // 05. Undo and toast feedback
  function undoSubject(subject) {
    var lastEntry = subject.history.pop();
    if (!lastEntry) return;

    subject.attended = Math.max(0, subject.attended - lastEntry[0]);
    subject.total = Math.max(0, subject.total - lastEntry[1]);
  }

  function showToast(subject, message) {
    lastMarkedId = subject ? subject.id : null;
    var toast = byId("toast");

    toast.innerHTML = subject
      ? '<span>' + escapeHtml(message) +
        '</span><button type="button" id="toastUndo">Undo</button>'
      : escapeHtml(message);

    toast.hidden = false;
    clearTimeout(toastTimer);
    toastTimer = setTimeout(function () {
      toast.hidden = true;
      lastMarkedId = null;
    }, 4000);
  }

  // 06. Subject interactions
  function handleSubjectAction(event) {
    var button = event.target.closest("button[data-action]");
    if (!button) return;

    var card = button.closest("[data-id]");
    var subjectId = card && card.getAttribute("data-id");
    var subject = subjects.find(function (item) {
      return item.id === subjectId;
    });
    if (!subject) return;

    var action = button.getAttribute("data-action");

    if (action === "delete") {
      pendingDeleteId = subjectId;
      render();
      return;
    }

    if (action === "cancel-delete") {
      pendingDeleteId = null;
      render();
      return;
    }

    pendingDeleteId = null;

    if (action === "edit") {
      openDialog(subject);
      return;
    }

    if (action === "present" || action === "absent") {
      pendingStatus[subjectId] = action === "present" ? "P" : "A";
      render();
      return;
    }

    if (action === "mark-hours") {
      var selectedStatus = pendingStatus[subjectId];
      var hours = clampInteger(button.getAttribute("data-hours"), 1, 5, 1);
      if (!selectedStatus) return;

      var attendedHours = selectedStatus === "P" ? hours : 0;
      subject.attended += attendedHours;
      subject.total += hours;
      subject.history.push([attendedHours, hours]);
      if (subject.history.length > 50) subject.history.shift();

      delete pendingStatus[subjectId];
      saveSubjects();
      render();
      showToast(subject, subject.name + ": " +
        (selectedStatus === "P" ? "Present" : "Absent") + " · " + hours + "h");
      return;
    }

    if (action === "undo") {
      undoSubject(subject);
    } else if (action === "confirm-delete") {
      delete pendingStatus[subjectId];
      subjects = subjects.filter(function (item) {
        return item.id !== subjectId;
      });
    }

    saveSubjects();
    render();
  }

  // 07. Add/edit subject dialog and validation
  function openDialog(subject) {
    editingId = subject ? subject.id : null;
    byId("dt").textContent = subject ? "Edit subject" : "Add subject";
    byId("n").value = subject ? subject.name : "";
    byId("t").value = subject ? subject.target : 75;
    byId("a").value = subject ? subject.attended : 0;
    byId("c").value = subject ? subject.total : 0;
    byId("err").textContent = "";
    byId("dlg").showModal();
    byId("n").focus();
  }

  function parseNonNegativeInteger(value) {
    var trimmed = String(value).trim();
    if (!trimmed) return 0;

    var number = Number(trimmed);
    return Number.isInteger(number) && number >= 0 && number <= 100000
      ? number
      : NaN;
  }

  function handleFormSubmit(event) {
    event.preventDefault();

    var name = byId("n").value.trim();
    var targetText = String(byId("t").value).trim();
    var target = Number(targetText);
    var attended = parseNonNegativeInteger(byId("a").value);
    var total = parseNonNegativeInteger(byId("c").value);
    var error = "";

    if (!name) {
      error = "Enter a subject name.";
    } else if (subjects.some(function (subject) {
      return subject.id !== editingId &&
        subject.name.toLowerCase() === name.toLowerCase();
    })) {
      error = "That subject already exists.";
    } else if (!targetText || !Number.isInteger(target) || target < 1 || target > 100) {
      error = "Target must be a whole number from 1 to 100.";
    } else if (isNaN(attended) || isNaN(total)) {
      error = "Hours must be whole numbers (0 or more).";
    } else if (attended > total) {
      error = "Attended hours can't be more than total hours.";
    }

    byId("err").textContent = error;
    if (error) return;

    var existing = subjects.find(function (subject) {
      return subject.id === editingId;
    });

    if (existing) {
      existing.name = name;
      existing.target = target;
      existing.attended = attended;
      existing.total = total;
      existing.history = [];
    } else {
      subjects.push({
        id: createId(),
        name: name,
        target: target,
        attended: attended,
        total: total,
        history: []
      });
    }

    byId("dlg").close();
    saveSubjects();
    render();
  }

  // 08. Theme preference and toggle
  var THEME_KEY = "attendance-theme";
  function applyTheme(theme) {
    var root = document.documentElement;
    var body = document.body;
    if (theme === "light" || theme === "dark") {
      root.setAttribute("data-theme", theme);
      body.setAttribute("data-theme", theme);
    } else {
      root.removeAttribute("data-theme");
      body.removeAttribute("data-theme");
    }
    var dark = theme === "dark" || (!theme && window.matchMedia &&
      window.matchMedia("(prefers-color-scheme: dark)").matches);
    var toggle = byId("themeToggle");
    if (toggle) {
      toggle.setAttribute("aria-pressed", String(dark));
      toggle.setAttribute("aria-label", dark ? "Switch to light mode" : "Switch to dark mode");
      toggle.innerHTML = '<span class="theme-symbol" aria-hidden="true">' +
        (dark ? '☼' : '◐') + '</span><span class="theme-label">' +
        (dark ? 'Light' : 'Dark') + '</span>';
    }
    var meta = document.querySelector('meta[name="theme-color"]');
    if (meta) meta.setAttribute("content", dark ? "#1c2921" : "#eef2ec");
  }
  function initTheme() {
    var saved = null;
    try { saved = localStorage.getItem(THEME_KEY); } catch (error) {}
    applyTheme(saved === "light" || saved === "dark" ? saved : null);
    byId("themeToggle").addEventListener("click", function () {
      var current = document.documentElement.getAttribute("data-theme");
      var darkNow = current === "dark" || (!current && window.matchMedia &&
        window.matchMedia("(prefers-color-scheme: dark)").matches);
      var next = darkNow ? "light" : "dark";
      try { localStorage.setItem(THEME_KEY, next); } catch (error) {}
      applyTheme(next);
    });
  }

  // 09. Event listeners and app startup
  byId("list").addEventListener("click", handleSubjectAction);
  byId("toast").addEventListener("click", function (event) {
    if (!event.target.closest("#toastUndo") || !lastMarkedId) return;

    var subject = subjects.find(function (item) {
      return item.id === lastMarkedId;
    });

    if (subject) {
      undoSubject(subject);
      saveSubjects();
      render();
    }

    byId("toast").hidden = true;
    lastMarkedId = null;
    clearTimeout(toastTimer);
  });

  byId("add").addEventListener("click", function () {
    openDialog(null);
  });
  byId("fab").addEventListener("click", function () {
    openDialog(null);
  });
  byId("cx").addEventListener("click", function () {
    byId("dlg").close();
  });
  byId("form").addEventListener("submit", handleFormSubmit);

  initTheme();
  loadSubjects();
  render();
})();
