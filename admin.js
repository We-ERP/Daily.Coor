/* Admin-only helpers. The server enforces permissions; this file only drives the UI. */

async function loadUsers() {
  if (!currentUser || currentUser.role !== 'admin') return;
  try {
    const res = await Api.call('adminListUsers');
    const rows = res.users.map(u => `
      <tr>
        <td class="left" style="font-weight:600;">${esc(u.username)}</td>
        <td>${esc(u.agentId || '-')}</td>
        <td><span class="badge ${u.role === 'admin' ? 'adm' : 'ok'}">${esc(u.role)}</span></td>
        <td><span class="badge ${u.active ? 'ok' : 'off'}">${u.active ? 'Active' : 'Disabled'}</span></td>
        <td>
          <button class="btn3d sm blue" onclick="editUser('${esc(u.username)}','${esc(u.agentId)}','${esc(u.role)}',${u.active})">Edit</button>
          <button class="btn3d sm ${u.active ? 'red' : 'gray'}" onclick="toggleUser('${esc(u.username)}','${esc(u.agentId)}','${esc(u.role)}',${!u.active})">${u.active ? 'Disable' : 'Enable'}</button>
        </td>
      </tr>`).join('');
    $('usersTable').innerHTML = `<table>
      <thead><tr><th class="left">Username</th><th>Agent ID</th><th>Role</th><th>Status</th><th>Actions</th></tr></thead>
      <tbody>${rows || '<tr><td colspan="5" class="no-data">No users</td></tr>'}</tbody></table>`;
  } catch (e) { alert(e.message); }
}

function editUser(username, agentId, role, active) {
  $('uName').value = username;
  $('uAgent').value = agentId;
  $('uRole').value = role;
  $('uActive').checked = active;
  $('uPass').value = '';
  $('uName').scrollIntoView({ behavior: 'smooth', block: 'center' });
}

async function toggleUser(username, agentId, role, active) {
  try {
    await Api.call('adminSaveUser', { username, agentId, role, active });
    loadUsers();
  } catch (e) { alert(e.message); }
}

async function saveUser() {
  const payload = {
    username: $('uName').value.trim(),
    agentId: $('uAgent').value.trim(),
    role: $('uRole').value,
    active: $('uActive').checked,
    password: $('uPass').value
  };
  if (!payload.username) return alert('Username is required');
  try {
    await Api.call('adminSaveUser', payload);
    $('uPass').value = '';
    alert('User saved');
    loadUsers();
  } catch (e) { alert(e.message); }
}

async function changeMyPassword() {
  try {
    await Api.call('changePassword', { oldPassword: $('oldPass').value, newPassword: $('newPass').value });
    $('oldPass').value = ''; $('newPass').value = '';
    alert('Password changed');
  } catch (e) { alert(e.message); }
}

async function deleteEntries() {
  const month = $('delMonth').value.trim();
  const agentId = $('delAgent').value.trim();
  if (!/^\d{4}-\d{2}$/.test(month)) return alert('Month must be YYYY-MM');
  const scope = agentId ? `agent ${agentId}` : 'ALL agents';
  if (!confirm(`Delete entries of ${month} for ${scope}? This cannot be undone.`)) return;
  try {
    await Api.call('adminDeleteEntries', { month, agentId });
    alert('Deleted');
    loadMeta();
  } catch (e) { alert(e.message); }
}
