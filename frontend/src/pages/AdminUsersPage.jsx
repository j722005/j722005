import React, { useCallback, useEffect, useState } from 'react';
import {
  RefreshCw,
  Search,
  ShieldCheck,
  UserCheck,
  UserPlus,
  UserRoundX,
  Users,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import AlertMessage from '../components/AlertMessage';
import LoadingSpinner from '../components/LoadingSpinner';
import Modal from '../components/Modal';
import StatsCard from '../components/StatsCard';
import userManagementService from '../services/userManagementService';

const EMPTY_COUNTS = {
  total: 0,
  active: 0,
  inactive: 0,
  customers: 0,
  staff: 0,
  admins: 0,
};

const EMPTY_FORM = {
  username: '',
  email: '',
  first_name: '',
  last_name: '',
  password: '',
  role: 'customer',
};

function getErrorMessage(error, fallback) {
  const data = error?.response?.data;
  if (data?.message || data?.detail) return data.message || data.detail;
  if (data && typeof data === 'object') {
    return Object.entries(data)
      .map(([field, messages]) => `${field}: ${Array.isArray(messages) ? messages.join(' ') : messages}`)
      .join(' ');
  }
  return error?.message || fallback;
}

export function AdminUsersPage() {
  const { user, loading: authLoading } = useAuth();
  const [users, setUsers] = useState([]);
  const [counts, setCounts] = useState(EMPTY_COUNTS);
  const [search, setSearch] = useState('');
  const [roleFilter, setRoleFilter] = useState('all');
  const [statusFilter, setStatusFilter] = useState('all');
  const [page, setPage] = useState(1);
  const [total, setTotal] = useState(0);
  const [hasNext, setHasNext] = useState(false);
  const [hasPrevious, setHasPrevious] = useState(false);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [modalOpen, setModalOpen] = useState(false);
  const [form, setForm] = useState(EMPTY_FORM);

  const loadUsers = useCallback(async () => {
    try {
      const data = await userManagementService.listUsers({
        search: search.trim(),
        role: roleFilter,
        status: statusFilter,
        page,
      });
      setError('');
      setUsers(data.results || []);
      setCounts(data.counts || EMPTY_COUNTS);
      setTotal(data.count || 0);
      setHasNext(Boolean(data.next));
      setHasPrevious(Boolean(data.previous));
    } catch (requestError) {
      setError(getErrorMessage(requestError, 'Could not load user accounts.'));
    } finally {
      setLoading(false);
    }
  }, [page, roleFilter, search, statusFilter]);

  useEffect(() => {
    if (authLoading || user?.role !== 'admin') return undefined;

    const timer = window.setTimeout(loadUsers, search.trim() ? 250 : 0);
    return () => window.clearTimeout(timer);
  }, [authLoading, loadUsers, search, user]);

  const openCreateModal = () => {
    setForm(EMPTY_FORM);
    setError('');
    setModalOpen(true);
  };

  const closeCreateModal = () => {
    if (!saving) setModalOpen(false);
  };

  const handleCreate = async (event) => {
    event.preventDefault();
    setSaving(true);
    setError('');
    setNotice('');
    try {
      await userManagementService.createUser(form);
      setModalOpen(false);
      setForm(EMPTY_FORM);
      setNotice('Account created successfully.');
      if (page === 1) {
        setLoading(true);
        await loadUsers();
      } else {
        setLoading(true);
        setPage(1);
      }
    } catch (requestError) {
      setError(getErrorMessage(requestError, 'Could not create the account.'));
    } finally {
      setSaving(false);
    }
  };

  const handleRoleToggle = async (account) => {
    const nextRole = account.role === 'staff' ? 'customer' : 'staff';
    const action = nextRole === 'staff' ? 'assign staff access to' : 'change to a customer account';
    if (!window.confirm(`Are you sure you want to ${action} ${account.username}?`)) return;

    setError('');
    setNotice('');
    setLoading(true);
    try {
      await userManagementService.updateUser(account.id, { role: nextRole });
      setNotice(`${account.username} is now ${nextRole}.`);
      await loadUsers();
    } catch (requestError) {
      setLoading(false);
      setError(getErrorMessage(requestError, 'Could not update the account role.'));
    }
  };

  const handleActiveToggle = async (account) => {
    const nextActive = !account.is_active;
    if (!nextActive && !window.confirm(`Deactivate ${account.username}? They will no longer be able to sign in.`)) {
      return;
    }

    setError('');
    setNotice('');
    setLoading(true);
    try {
      await userManagementService.updateUser(account.id, { is_active: nextActive });
      setNotice(nextActive ? `${account.username} was reactivated.` : `${account.username} was deactivated.`);
      await loadUsers();
    } catch (requestError) {
      setLoading(false);
      setError(getErrorMessage(requestError, 'Could not update the account status.'));
    }
  };

  if (authLoading) return <LoadingSpinner message="Checking administrator access..." />;

  if (user?.role !== 'admin') {
    return (
      <AlertMessage
        title="Administrator access required"
        message="Only an administrator can view and manage user accounts."
      />
    );
  }

  return (
    <div className="container-fluid px-0">
      <div className="d-flex flex-column flex-md-row justify-content-between align-items-md-center gap-3 mb-4">
        <div>
          <div className="d-inline-flex align-items-center gap-2 px-2 py-1 rounded-pill bg-primary-subtle text-primary text-2xs fw-bold mb-2">
            <ShieldCheck size={14} /> ADMINISTRATION
          </div>
          <h2 className="fw-bold text-dark mb-1">Users &amp; Staff</h2>
          <p className="text-muted small mb-0">
            View account totals, create accounts, assign staff access, and deactivate accounts without deleting history.
          </p>
        </div>
        <div className="d-flex gap-2">
          <button
            type="button"
            className="btn btn-outline-secondary rounded-3 d-flex align-items-center gap-2"
            onClick={() => {
              setLoading(true);
              loadUsers();
            }}
            disabled={loading}
          >
            <RefreshCw size={16} className={loading ? 'spin' : ''} /> Refresh
          </button>
          <button
            type="button"
            className="btn btn-primary rounded-3 d-flex align-items-center gap-2"
            onClick={openCreateModal}
          >
            <UserPlus size={16} /> Create account
          </button>
        </div>
      </div>

      {error && (
        <AlertMessage
          title="User management error"
          message={error}
          onRetry={() => {
            setLoading(true);
            loadUsers();
          }}
        />
      )}
      {notice && (
        <div className="alert alert-success py-2" role="status">
          {notice}
        </div>
      )}

      <div className="row g-3 mb-4">
        <div className="col-6 col-xl">
          <StatsCard title="All users" value={counts.total} icon={Users} color="primary" />
        </div>
        <div className="col-6 col-xl">
          <StatsCard title="Customers" value={counts.customers} icon={Users} color="info" />
        </div>
        <div className="col-6 col-xl">
          <StatsCard title="Staff" value={counts.staff} icon={UserCheck} color="warning" />
        </div>
        <div className="col-6 col-xl">
          <StatsCard title="Admins" value={counts.admins} icon={ShieldCheck} color="danger" />
        </div>
        <div className="col-6 col-xl">
          <StatsCard title="Active" value={counts.active} icon={UserCheck} color="success" />
        </div>
        <div className="col-6 col-xl">
          <StatsCard title="Inactive" value={counts.inactive} icon={UserRoundX} color="secondary" />
        </div>
      </div>

      <div className="card border-0 shadow-sm rounded-4">
        <div className="card-body p-3 p-lg-4">
          <div className="d-flex flex-column flex-lg-row gap-2 justify-content-between mb-3">
            <div className="input-group" style={{ maxWidth: '420px' }}>
              <span className="input-group-text bg-white"><Search size={16} /></span>
              <input
                className="form-control"
                type="search"
                value={search}
                onChange={(event) => {
                  setLoading(true);
                  setPage(1);
                  setSearch(event.target.value);
                }}
                placeholder="Search name, username, or email"
                aria-label="Search users"
              />
            </div>
            <div className="d-flex flex-wrap gap-2">
              <select
                className="form-select"
                value={roleFilter}
                onChange={(event) => {
                  setLoading(true);
                  setPage(1);
                  setRoleFilter(event.target.value);
                }}
                aria-label="Filter by role"
                style={{ width: 'auto' }}
              >
                <option value="all">All roles</option>
                <option value="customer">Customers</option>
                <option value="staff">Staff</option>
                <option value="admin">Admins</option>
              </select>
              <select
                className="form-select"
                value={statusFilter}
                onChange={(event) => {
                  setLoading(true);
                  setPage(1);
                  setStatusFilter(event.target.value);
                }}
                aria-label="Filter by account status"
                style={{ width: 'auto' }}
              >
                <option value="all">All statuses</option>
                <option value="active">Active</option>
                <option value="inactive">Inactive</option>
              </select>
            </div>
          </div>

          {loading ? (
            <LoadingSpinner message="Loading accounts..." />
          ) : (
            <>
              <div className="table-responsive">
                <table className="table table-hover align-middle mb-0">
                  <thead>
                    <tr className="text-muted text-uppercase small">
                      <th>Account</th>
                      <th>Email</th>
                      <th>Role</th>
                      <th>Status</th>
                      <th>Joined</th>
                      <th className="text-end">Actions</th>
                    </tr>
                  </thead>
                  <tbody>
                    {users.map((account) => {
                      const protectedAccount = account.role === 'admin';
                      return (
                        <tr key={account.id}>
                          <td>
                            <div className="fw-semibold">{account.name}</div>
                            <div className="small text-muted">@{account.username}</div>
                          </td>
                          <td>{account.email || '-'}</td>
                          <td>
                            <span className={`badge ${
                              account.role === 'admin'
                                ? 'bg-danger-subtle text-danger'
                                : account.role === 'staff'
                                ? 'bg-warning-subtle text-warning-emphasis'
                                : 'bg-primary-subtle text-primary'
                            }`}>
                              {account.role}
                            </span>
                          </td>
                          <td>
                            <span className={`badge ${account.is_active ? 'bg-success-subtle text-success' : 'bg-secondary-subtle text-secondary'}`}>
                              {account.is_active ? 'Active' : 'Inactive'}
                            </span>
                          </td>
                          <td>{account.date_joined ? new Date(account.date_joined).toLocaleDateString() : '-'}</td>
                          <td>
                            <div className="d-flex justify-content-end gap-2">
                              {!protectedAccount && (
                                <>
                                  <button
                                    type="button"
                                    className="btn btn-sm btn-outline-primary"
                                    onClick={() => handleRoleToggle(account)}
                                    title={account.role === 'staff' ? 'Change to customer' : 'Assign staff access'}
                                  >
                                    {account.role === 'staff' ? 'Make customer' : 'Assign staff'}
                                  </button>
                                  <button
                                    type="button"
                                    className={`btn btn-sm ${account.is_active ? 'btn-outline-danger' : 'btn-outline-success'}`}
                                    onClick={() => handleActiveToggle(account)}
                                  >
                                    {account.is_active ? 'Deactivate' : 'Reactivate'}
                                  </button>
                                </>
                              )}
                              {protectedAccount && <span className="small text-muted">Protected</span>}
                            </div>
                          </td>
                        </tr>
                      );
                    })}
                    {!users.length && (
                      <tr>
                        <td colSpan="6" className="text-center text-muted py-5">
                          No accounts match these filters.
                        </td>
                      </tr>
                    )}
                  </tbody>
                </table>
              </div>

              <div className="d-flex flex-column flex-sm-row justify-content-between align-items-center gap-2 mt-3">
                <span className="small text-muted">
                  {total ? `Showing ${(page - 1) * 25 + 1}-${Math.min(page * 25, total)} of ${total} accounts` : 'No accounts'}
                </span>
                <div className="d-flex gap-2">
                  <button
                    type="button"
                    className="btn btn-sm btn-outline-secondary"
                    disabled={!hasPrevious || loading}
                    onClick={() => {
                      setLoading(true);
                      setPage((current) => Math.max(1, current - 1));
                    }}
                  >
                    Previous
                  </button>
                  <button
                    type="button"
                    className="btn btn-sm btn-outline-secondary"
                    disabled={!hasNext || loading}
                    onClick={() => {
                      setLoading(true);
                      setPage((current) => current + 1);
                    }}
                  >
                    Next
                  </button>
                </div>
              </div>
            </>
          )}
        </div>
      </div>

      <Modal
        isOpen={modalOpen}
        onClose={closeCreateModal}
        title="Create user account"
        subtitle="Create a customer or staff account. Admin accounts are managed separately."
        footer={(
          <>
            <button type="button" className="btn btn-light" onClick={closeCreateModal} disabled={saving}>
              Cancel
            </button>
            <button type="submit" form="create-user-form" className="btn btn-primary" disabled={saving}>
              {saving ? 'Creating...' : 'Create account'}
            </button>
          </>
        )}
      >
        <form id="create-user-form" onSubmit={handleCreate} className="d-grid gap-3">
          <div className="row g-3">
            <div className="col-sm-6">
              <label className="form-label" htmlFor="new-user-username">Username</label>
              <input
                id="new-user-username"
                className="form-control"
                value={form.username}
                onChange={(event) => setForm({ ...form, username: event.target.value })}
                autoComplete="off"
                required
              />
            </div>
            <div className="col-sm-6">
              <label className="form-label" htmlFor="new-user-email">Email</label>
              <input
                id="new-user-email"
                className="form-control"
                type="email"
                value={form.email}
                onChange={(event) => setForm({ ...form, email: event.target.value })}
                autoComplete="off"
                required
              />
            </div>
            <div className="col-sm-6">
              <label className="form-label" htmlFor="new-user-first-name">First name</label>
              <input
                id="new-user-first-name"
                className="form-control"
                value={form.first_name}
                onChange={(event) => setForm({ ...form, first_name: event.target.value })}
              />
            </div>
            <div className="col-sm-6">
              <label className="form-label" htmlFor="new-user-last-name">Last name</label>
              <input
                id="new-user-last-name"
                className="form-control"
                value={form.last_name}
                onChange={(event) => setForm({ ...form, last_name: event.target.value })}
              />
            </div>
            <div className="col-sm-6">
              <label className="form-label" htmlFor="new-user-password">Temporary password</label>
              <input
                id="new-user-password"
                className="form-control"
                type="password"
                value={form.password}
                onChange={(event) => setForm({ ...form, password: event.target.value })}
                autoComplete="new-password"
                minLength={8}
                required
              />
              <div className="form-text">Must satisfy the server's password-strength rules.</div>
            </div>
            <div className="col-sm-6">
              <label className="form-label" htmlFor="new-user-role">Account role</label>
              <select
                id="new-user-role"
                className="form-select"
                value={form.role}
                onChange={(event) => setForm({ ...form, role: event.target.value })}
              >
                <option value="customer">Customer</option>
                <option value="staff">Staff</option>
              </select>
            </div>
          </div>
          {error && <div className="alert alert-danger mb-0" role="alert">{error}</div>}
        </form>
      </Modal>
    </div>
  );
}

export default AdminUsersPage;
