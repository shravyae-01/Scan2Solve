
let complaints = JSON.parse(localStorage.getItem("scan2solve_data") || "[]");
let gps = "";
let issueImage = "";
let repairImages = {};

function save() {
  localStorage.setItem("scan2solve_data", JSON.stringify(complaints));
  renderAll();
}

function showPage(page) {
  document.querySelectorAll(".page").forEach(p => p.classList.remove("active"));
  document.getElementById(page).classList.add("active");

  if (page === "staff") renderStaff();
  if (page === "manager") renderManager();
  if (page === "track") renderTrackList();
  if (page === "home") renderAll();
}

function notify(message) {
  const t = document.getElementById("toast");
  t.textContent = message;
  t.style.display = "block";
  setTimeout(() => t.style.display = "none", 2500);
}

function getLocation() {
  if (!navigator.geolocation) {
    notify("GPS is not supported.");
    return;
  }

  navigator.geolocation.getCurrentPosition(
    pos => {
      gps = `${pos.coords.latitude}, ${pos.coords.longitude}`;
      document.getElementById("locationText").textContent = "📍 " + gps;
      notify("Location added!");
    },
    () => notify("Please allow location permission.")
  );
}

document.getElementById("photo").addEventListener("change", e => {
  const file = e.target.files[0];
  if (!file) return;

  if (file.size > 5 * 1024 * 1024) {
    notify("Photo must be under 5 MB.");
    e.target.value = "";
    return;
  }

  const reader = new FileReader();
  reader.onload = () => {
    issueImage = reader.result;
    document.getElementById("preview").src = issueImage;
  };
  reader.readAsDataURL(file);
});

document.getElementById("reportForm").addEventListener("submit", e => {
  e.preventDefault();

  const complaint = {
    id: "S2S-" + Math.floor(100000 + Math.random() * 900000),
    title: document.getElementById("title").value,
    category: document.getElementById("category").value,
    description: document.getElementById("description").value,
    block: document.getElementById("block").value,
    floor: document.getElementById("floor").value,
    room: document.getElementById("room").value,
    gps,
    photo: issueImage,
    staff: "",
    status: "Submitted",
    afterPhoto: "",
    updates: ["Complaint submitted"]
  };

  complaints.unshift(complaint);
  save();

  document.getElementById("newId").textContent = complaint.id;
  document.getElementById("success").classList.remove("hidden");

  e.target.reset();
  issueImage = "";
  gps = "";
  document.getElementById("preview").src = "";
  document.getElementById("locationText").textContent = "GPS location not added.";
});

function copyId() {
  const id = document.getElementById("newId").textContent;
  navigator.clipboard?.writeText(id)
    .then(() => notify("Complaint ID copied!"))
    .catch(() => notify("Your ID is " + id));
}

function closeSuccess() {
  document.getElementById("success").classList.add("hidden");
  showPage("home");
}

function renderAll() {
  document.getElementById("total").textContent = complaints.length;
  document.getElementById("pending").textContent =
    complaints.filter(c => c.status === "Submitted").length;
  document.getElementById("progress").textContent =
    complaints.filter(c => ["Assigned", "In Progress", "Resolved"].includes(c.status)).length;
  document.getElementById("cleared").textContent =
    complaints.filter(c => c.status === "Cleared").length;

  document.getElementById("recent").innerHTML =
    complaints.slice(0, 5).map(c =>
      `<div class="complaint">
        <b>${c.title}</b><br>
        ${c.id} · ${c.block} / ${c.room}<br>
        <span class="status">${c.status}</span>
      </div>`
    ).join("") || "No complaints yet.";
}

function renderTrackList() {
  document.getElementById("allComplaints").innerHTML =
    complaints.map(c =>
      `<div class="complaint">
        <b>${c.title}</b>
        <p>${c.id} · ${c.block} · ${c.room}</p>
        <span class="status">${c.status}</span>
        <button onclick="showTracking('${c.id}')">View tracking</button>
      </div>`
    ).join("") || "No complaints yet.";
}

function showTracking(id) {
  const c = complaints.find(x => x.id === id);
  if (!c) return;

  const steps = ["Submitted", "Assigned", "In Progress", "Resolved", "Cleared"];
  const index = steps.indexOf(c.status);

  document.getElementById("tracking").innerHTML = `
    <div class="complaint">
      <h3>${c.title}</h3>
      <p><b>${c.id}</b></p>
      <span class="status">${c.status}</span>
      <p>📍 ${c.block}, ${c.floor}, ${c.room}</p>
      <p>Staff: ${c.staff || "Not assigned"}</p>
      <p>GPS: ${c.gps || "Not provided"}</p>
      <h4>Progress</h4>
      ${steps.map((s, i) =>
        `<p>${i <= index ? "✅" : "○"} ${s}</p>`
      ).join("")}
      <h4>Activity</h4>
      ${c.updates.map(u => `<p>• ${u}</p>`).join("")}
      ${c.photo ? `<p>Before repair</p><img src="${c.photo}" width="160">` : ""}
      ${c.afterPhoto ? `<p>After repair</p><img src="${c.afterPhoto}" width="160">` : ""}
    </div>`;
}

function trackComplaint() {
  const id = document.getElementById("searchId").value.trim().toUpperCase();
  const c = complaints.find(x => x.id === id);

  if (!c) {
    document.getElementById("tracking").innerHTML = "Complaint not found.";
    return;
  }
  showTracking(c.id);
}

function renderStaff() {
  document.getElementById("staffList").innerHTML =
    complaints.filter(c => c.staff || c.status === "Submitted").map(c =>
      `<div class="complaint">
        <h3>${c.title}</h3>
        <p>${c.id} · ${c.block} / ${c.room}</p>
        <p>Assigned staff: ${c.staff || "Awaiting assignment"}</p>
        <span class="status">${c.status}</span>
        ${c.photo ? `<img src="${c.photo}" alt="Issue photo">` : ""}
        <label>Update status</label>
        <select id="status-${c.id}">
          <option>Assigned</option>
          <option>In Progress</option>
          <option>Resolved</option>
        </select>
        <label>Upload after-repair photo</label>
        <input type="file" accept="image/*" capture="environment"
          onchange="uploadRepair('${c.id}', this)">
        <button onclick="updateStaff('${c.id}')">Save Update</button>
      </div>`
    ).join("") || "No tasks available.";
}

function uploadRepair(id, input) {
  const file = input.files[0];
  if (!file) return;
  if (file.size > 5 * 1024 * 1024) {
    notify("Photo must be under 5 MB.");
    return;
  }

  const reader = new FileReader();
  reader.onload = () => {
    repairImages[id] = reader.result;
    notify("Repair photo uploaded. Save the update.");
  };
  reader.readAsDataURL(file);
}

function updateStaff(id) {
  const c = complaints.find(x => x.id === id);
  const status = document.getElementById("status-" + id).value;

  if (status === "Resolved" && !repairImages[id] && !c.afterPhoto) {
    notify("Upload after-repair photo first.");
    return;
  }

  if (repairImages[id]) c.afterPhoto = repairImages[id];
  c.status = status;
  c.updates.push("Staff updated status to " + status);
  save();
  renderStaff();
  notify("Work status updated!");
}

function renderManager() {
  document.getElementById("managerList").innerHTML =
    complaints.map(c =>
      `<div class="complaint">
        <h3>${c.title}</h3>
        <p>${c.id} · ${c.block} / ${c.room}</p>
        <p>Status: <b>${c.status}</b></p>
        <p>Assigned: ${c.staff || "Not assigned"}</p>
        ${c.photo ? `<p>Reported photo</p><img src="${c.photo}" alt="Reported issue">` : ""}
        ${c.afterPhoto ? `<p>Repair proof</p><img src="${c.afterPhoto}" alt="Repair proof">` : ""}
        <label>Assign staff</label>
        <select id="assign-${c.id}">
          <option value="">Choose staff</option>
          <option>Electrical Team</option>
          <option>Plumbing Team</option>
          <option>Housekeeping Team</option>
          <option>IT Support</option>
          <option>Maintenance Team</option>
        </select>
        <button onclick="assignStaff('${c.id}')">Assign</button>
        ${c.status === "Resolved" ?
          `<button onclick="clearIssue('${c.id}')">✓ Verify & Mark Cleared</button>` : ""}
      </div>`
    ).join("") || "No complaints to manage.";
}

function assignStaff(id) {
  const c = complaints.find(x => x.id === id);
  const staff = document.getElementById("assign-" + id).value;

  if (!staff) return notify("Select a staff member.");

  c.staff = staff;
  c.status = "Assigned";
  c.updates.push("Manager assigned to " + staff);
  save();
  renderManager();
  notify("Staff assigned successfully!");
}

function clearIssue(id) {
  const c = complaints.find(x => x.id === id);

  if (!c.afterPhoto) {
    notify("Staff must upload repair proof first.");
    return;
  }

  c.status = "Cleared";
  c.updates.push("Manager verified repair photo. Issue cleared.");
  save();
  renderManager();
  notify("Issue verified and cleared!");
}

// Browser speech-to-text. Requires microphone permission and browser support.
function startVoice() {
  const SpeechRecognition =
    window.SpeechRecognition || window.webkitSpeechRecognition;

  if (!SpeechRecognition) {
    notify("Voice input not supported. Try Chrome.");
    return;
  }

  const recognition = new SpeechRecognition();
  recognition.lang = document.getElementById("language").value;
  recognition.onstart = () => notify("Listening... speak now.");
  recognition.onresult = e => {
    const text = e.results[0][0].transcript;
    document.getElementById("description").value +=
      (document.getElementById("description").value ? " " : "") + text;
  };
  recognition.onerror = () => notify("Microphone permission needed.");
  recognition.start();
}

renderAll();

