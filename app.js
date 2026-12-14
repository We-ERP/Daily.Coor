/* ===================== STATE ===================== */
let globalSectorsData = {};
let allSectorsList = [];
let currentUser = null;

const $ = (id) => document.getElementById(id);
const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

/* ===================== AUTH ===================== */
async function initSession() {
  if (!Api.token) return showLogin();
  try {
    const res = await Api.call('me');
    startApp(res.user);
  } catch (e) {
    Api.token = '';
    showLogin();
  }
}

function showLogin() {
  $('appView').classList.add('hidden');
  $('loginView').classList.remove('hidden');
}

$('loginForm').addEventListener('submit', async (e) => {
  e.preventDefault();
  const btn = $('loginBtn');
  btn.disabled = true; $('loginError').textContent = '';
  try {
    const res = await Api.call('login', { username: $('loginUser').value.trim(), password: $('loginPass').value });
    Api.token = res.token;
    $('loginPass').value = '';
    startApp(res.user);
  } catch (err) {
    $('loginError').textContent = err.message;
  } finally {
    btn.disabled = false;
  }
});

function startApp(user) {
  currentUser = user;
  $('loginView').classList.add('hidden');
  $('appView').classList.remove('hidden');
  $('whoAmI').textContent = `👤 ${user.username}${user.role === 'admin' ? ' (admin)' : ''}`;
  if (user.agentId) $('id').value = user.agentId;
  $('adminTabBtn').classList.toggle('hidden', user.role !== 'admin');
  loadMeta();
}

async function logout() {
  try { await Api.call('logout'); } catch (e) { /* ignore */ }
  Api.token = '';
  currentUser = null;
  location.reload();
}

/* ===================== TABS ===================== */
function showTab(name) {
  ['daily', 'history', 'admin'].forEach((t) => {
    $('tab-' + t).classList.toggle('hidden', t !== name);
  });
  document.querySelectorAll('.tab-btn').forEach((b) => b.classList.toggle('active', b.dataset.tab === name));
  if (name === 'history') loadMeta();
  if (name === 'admin') loadUsers();
}

/* ===================== ORIGINAL PROCESSING LOGIC (unchanged) ===================== */
function processData() {
    const rawText = $('rawData').value;
    if (!rawText.trim()) {
        alert('Please paste data first!');
        return;
    }

    const rows = rawText.split('\n');
    globalSectorsData = {};

    // Column positions: read from the pasted header row if it exists, else use the known defaults.
    let sectorIdx = 6;   // sector (0-based)
    let statusIdx = 33;  // fo_status (0-based)

    rows.forEach(row => {
        const currentLine = row.trim();

        if (currentLine.toLowerCase().includes('fo_status') && currentLine.toLowerCase().includes('sector')) {
            const names = currentLine.split(/\t|\s+/).map(h => h.trim().toLowerCase());
            const s = names.indexOf('sector');
            const f = names.indexOf('fo_status');
            if (s !== -1) sectorIdx = s;
            if (f !== -1) statusIdx = f;
            return;
        }

        if (!currentLine ||
            currentLine.startsWith('[') ||
            currentLine.toLowerCase().includes('logged on as') ||
            currentLine.toLowerCase().includes('added by') ||
            currentLine.toLowerCase().includes('sector')) {
            return;
        }

        const cells = currentLine.split('\t');

        if (cells.length > Math.max(sectorIdx, statusIdx)) {
            const matchedSector = cells[sectorIdx].trim();
            const statusText = cells[statusIdx] ? cells[statusIdx].trim() : '';

            if (matchedSector && matchedSector !== '-' && matchedSector !== '') {
                if (!globalSectorsData[matchedSector]) {
                    globalSectorsData[matchedSector] = { incoming: 0, solved: 0, pending: 0 };
                }

                globalSectorsData[matchedSector].incoming += 1;

                if (statusText.toLowerCase().includes('coor pending')) {
                    globalSectorsData[matchedSector].pending += 1;
                }
            }
        }
    });

    allSectorsList = Object.keys(globalSectorsData).sort();

    if (allSectorsList.length === 0) {
        alert('No valid sector data captured. Please ensure you copied the table completely.');
        return;
    }

    renderFilterCheckboxes();
    renderResultsTable();
    $('saveBtn').disabled = false;
}

function renderFilterCheckboxes() {
    const container = $('sectorsFilterContainer');
    const toggleBtn = $('toggleAllBtn');
    container.innerHTML = '';
    toggleBtn.style.display = 'inline-flex';
    toggleBtn.innerText = 'Deselect All';

    allSectorsList.forEach((sector, index) => {
        const div = document.createElement('label');
        div.className = 'filter-group';
        div.innerHTML = `
            <input type="checkbox" id="chk_${index}" value="${esc(sector)}" checked onclick="renderResultsTable()">
            <span>${esc(sector)}</span>
        `;
        container.appendChild(div);
    });
}

function toggleAllCheckboxes() {
    const checkboxes = document.querySelectorAll('#sectorsFilterContainer input[type="checkbox"]');
    const btn = $('toggleAllBtn');
    let anyUnchecked = Array.from(checkboxes).some(chk => !chk.checked);

    checkboxes.forEach(chk => { chk.checked = anyUnchecked; });
    btn.innerText = anyUnchecked ? 'Deselect All' : 'Select All';
    renderResultsTable();
}

function renderResultsTable() {
    const container = $('tableContainer');
    const checkboxes = document.querySelectorAll('#sectorsFilterContainer input[type="checkbox"]');
    let selectedSectors = [];

    checkboxes.forEach(chk => { if (chk.checked) selectedSectors.push(chk.value); });

    if (selectedSectors.length === 0) {
        container.innerHTML = '<p class="no-data">Select at least one sector.</p>';
        return;
    }

    let totalIncoming = 0;
    let totalSolved = 0;
    let totalPending = 0;

    let html = `
        <table>
            <thead>
                <tr>
                    <th class="left">Sector</th>
                    <th>Total Incoming</th>
                    <th>Solved</th>
                    <th>Pending</th>
                    <th>% of solved</th>
                </tr>
            </thead>
            <tbody>
    `;

    selectedSectors.forEach(sector => {
        const data = globalSectorsData[sector];

        let calculatedSolved = data.incoming - data.pending;
        let pctSolved = data.incoming > 0 ? ((calculatedSolved / data.incoming) * 100).toFixed(1) + '%' : '0%';

        html += `
            <tr>
                <td class="left" style="font-weight:600;">${esc(sector)}</td>
                <td>${data.incoming}</td>
                <td>${calculatedSolved}</td>
                <td>${data.pending}</td>
                <td>${pctSolved}</td>
            </tr>
        `;

        totalIncoming += data.incoming;
        totalSolved += calculatedSolved;
        totalPending += data.pending;
    });

    let totalPctSolved = totalIncoming > 0 ? ((totalSolved / totalIncoming) * 100).toFixed(1) + '%' : '0%';

    html += `
                <tr class="total-row">
                    <td class="left">Total</td>
                    <td>${totalIncoming}</td>
                    <td>${totalSolved}</td>
                    <td>${totalPending}</td>
                    <td>${totalPctSolved}</td>
                </tr>
            </tbody>
        </table>
    `;

    container.innerHTML = html;
}

function resetPage() {
    $('rawData').value = '';

    globalSectorsData = {};
    allSectorsList = [];

    $('toggleAllBtn').style.display = 'none';
    $('saveBtn').disabled = true;

    $('sectorsFilterContainer').innerHTML = `
        <p class="muted" style="margin:0;">Awaiting data processing...</p>
    `;

    $('tableContainer').innerHTML = `
        <p class="no-data">Please paste work entries above to generate summary.</p>
    `;
}

/* ===================== LINKS (unchanged URLs) ===================== */
function openpressLink() {
    var url = "https://10.19.44.2/ireport/validation/activation_follow_up_logs_list.php";
    window.open(url, '_blank');
}

function openirLink() {
    let date = $("date").value.trim();
    let id   = $("id").value.trim();

    if (!date || !id) {
        alert("Please enter both Date and Agent ID");
        return;
    }

    let encodedDate = encodeURIComponent(date);
    let encodedId   = encodeURIComponent(id);

    let url =
        "https://10.19.44.2/ireport/validation/activation_follow_up_logs_list.php?q=" +
        "(added_by~equals~" + encodedId + ")" +
        "(added_on~between~" + encodedDate + "%2012%3A00%3A55%20AM~date11~" +
        encodedDate + "%2011%3A59%3A53%20PM)&pagesize=500";

    window.open(url, "_blank");
}

function openpendingLink() {
    let date = $("date").value.trim();

    if (!date) {
        alert("Please enter the Date");
        return;
    }

    let encodedDate = encodeURIComponent(date);

    let url =
        "https://10.19.44.2/ireport/validation/activation_follow_up_list.php?q=" +
        "(fo_status~equals~Coor%20Pending)" +
        "(added_on~between~2026-05-01%2012%3A00%3A00%20AM~date11~" +
        encodedDate + "%2012%3A00%3A00%20AM)";

    window.open(url, "_blank");
}

/* ===================== SAVE TO GOOGLE SHEET ===================== */
async function saveToSheet() {
    const date = $('date').value.trim();
    const sectors = Object.keys(globalSectorsData);
    if (!sectors.length) return alert('Process data first.');
    if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) return alert('Date must be YYYY-MM-DD');

    const rows = sectors.map(s => {
        const d = globalSectorsData[s];
        return { sector: s, incoming: d.incoming, solved: d.incoming - d.pending, pending: d.pending };
    });

    const btn = $('saveBtn');
    btn.disabled = true; btn.textContent = 'Saving...';
    try {
        await Api.call('saveEntries', { date, rows });
        btn.textContent = '✔ Saved';
        setTimeout(() => { btn.textContent = '☁ Save to Sheet'; btn.disabled = false; }, 1800);
        loadMeta();
    } catch (e) {
        alert(e.message);
        btn.textContent = '☁ Save to Sheet'; btn.disabled = false;
    }
}

/* ===================== HISTORY ===================== */
async function loadMeta() {
    try {
        const month = $('histMonth').value;
        const res = await Api.call('getMeta', { month });
        const mSel = $('histMonth');
        const curMonth = mSel.value;
        mSel.innerHTML = res.months.map(m => `<option value="${esc(m)}">${esc(m)}</option>`).join('')
            || '<option value="">No data yet</option>';
        if (curMonth && res.months.includes(curMonth)) mSel.value = curMonth;
        loadAgents();
    } catch (e) { /* not logged in yet */ }
}

async function loadAgents() {
    const month = $('histMonth').value;
    if (!month) { $('histAgent').innerHTML = ''; return; }
    const res = await Api.call('getMeta', { month });
    $('histAgent').innerHTML = `<option value="">All agents</option>` +
        res.agents.map(a => `<option value="${esc(a)}">${esc(a)}</option>`).join('');
}

async function loadHistory() {
    const month = $('histMonth').value;
    const agentId = $('histAgent').value;
    if (!month) return alert('Choose a month');
    try {
        const res = await Api.call('getEntries', { month, agentId });
        renderHistory(res.rows, agentId);
    } catch (e) { alert(e.message); }
}

function renderHistory(rows, agentId) {
    if (!rows.length) {
        $('histTable').innerHTML = '<p class="no-data">No entries for this selection.</p>';
        $('histInfo').textContent = '';
        return;
    }
    let inc = 0, sol = 0, pen = 0;
    let html = `<table><thead><tr>
        <th>Date</th>${agentId ? '' : '<th>Agent</th>'}<th class="left">Sector</th>
        <th>Incoming</th><th>Solved</th><th>Pending</th><th>% solved</th>
    </tr></thead><tbody>`;
    rows.forEach(r => {
        inc += r.incoming; sol += r.solved; pen += r.pending;
        const pct = r.incoming ? ((r.solved / r.incoming) * 100).toFixed(1) + '%' : '0%';
        html += `<tr><td>${esc(r.date)}</td>${agentId ? '' : `<td>${esc(r.agentId)}</td>`}
            <td class="left" style="font-weight:600;">${esc(r.sector)}</td>
            <td>${r.incoming}</td><td>${r.solved}</td><td>${r.pending}</td><td>${pct}</td></tr>`;
    });
    const tpct = inc ? ((sol / inc) * 100).toFixed(1) + '%' : '0%';
    html += `<tr class="total-row"><td class="left" colspan="${agentId ? 3 : 4}">Total</td>
        <td>${inc}</td><td>${sol}</td><td>${pen}</td><td>${tpct}</td></tr></tbody></table>`;
    $('histTable').innerHTML = html;
    $('histInfo').textContent = `· ${rows.length} rows`;
}

/* ===================== INIT ===================== */
document.addEventListener("DOMContentLoaded", () => {
    let today = new Date();

    let yyyy = today.getFullYear();
    let mm   = String(today.getMonth() + 1).padStart(2, '0');
    let dd   = String(today.getDate()).padStart(2, '0');

    $("date").value = `${yyyy}-${mm}-${dd}`;
    initSession();
});
