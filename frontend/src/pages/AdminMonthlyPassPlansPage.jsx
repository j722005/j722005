import React, { useCallback, useEffect, useState } from 'react';
import { Edit2, PlusCircle, Ticket } from 'lucide-react';
import { useNotification } from '../context/NotificationContext';
import membershipLoyaltyService from '../services/membershipLoyaltyService';
import LoadingSpinner from '../components/LoadingSpinner';
import Modal from '../components/Modal';
import { formatCurrency } from '../utils/formatters';

const EMPTY_FORM = {
  name: '',
  description: '',
  pass_type: 'full_coverage',
  discount_percent: '100',
  price: '',
  duration_days: '30',
  max_bookings: '0',
  is_active: true,
};

function getErrorMessage(error, fallback) {
  const data = error.response?.data;
  if (!data) return fallback;
  return typeof data === 'string' ? data : JSON.stringify(data);
}

export function AdminMonthlyPassPlansPage() {
  const { showSuccess, showError } = useNotification();
  const [plans, setPlans] = useState([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [modalOpen, setModalOpen] = useState(false);
  const [editingPlan, setEditingPlan] = useState(null);
  const [form, setForm] = useState(EMPTY_FORM);

  const loadPlans = useCallback(async () => {
    const data = await membershipLoyaltyService.getPassPlans();
    return Array.isArray(data) ? data : (data.results || []);
  }, []);

  useEffect(() => {
    let active = true;
    loadPlans()
      .then((data) => {
        if (active) setPlans(data);
      })
      .catch((error) => {
        if (active) {
          console.error('Failed to load monthly pass plans:', error);
          showError(getErrorMessage(error, 'Failed to load monthly pass plans.'));
        }
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [loadPlans, showError]);

  const fetchPlans = async () => {
    setLoading(true);
    try {
      setPlans(await loadPlans());
    } catch (error) {
      console.error('Failed to load monthly pass plans:', error);
      showError(getErrorMessage(error, 'Failed to load monthly pass plans.'));
    } finally {
      setLoading(false);
    }
  };

  const openCreateModal = () => {
    setEditingPlan(null);
    setForm({ ...EMPTY_FORM });
    setModalOpen(true);
  };

  const openEditModal = (plan) => {
    setEditingPlan(plan);
    setForm({
      name: plan.name,
      description: plan.description || '',
      pass_type: plan.pass_type,
      discount_percent: String(plan.discount_percent),
      price: String(plan.price),
      duration_days: String(plan.duration_days),
      max_bookings: String(plan.max_bookings),
      is_active: plan.is_active,
    });
    setModalOpen(true);
  };

  const handlePassTypeChange = (passType) => {
    setForm((current) => ({
      ...current,
      pass_type: passType,
      discount_percent: passType === 'full_coverage' ? '100' : '50',
    }));
  };

  const handleSave = async (event) => {
    event.preventDefault();
    setSaving(true);
    const payload = {
      ...form,
      discount_percent: Number(form.discount_percent),
      price: Number(form.price),
      duration_days: Number.parseInt(form.duration_days, 10),
      max_bookings: Number.parseInt(form.max_bookings || '0', 10),
    };

    try {
      if (editingPlan) {
        await membershipLoyaltyService.updatePassPlan(editingPlan.id, payload);
        showSuccess(`Pass plan "${form.name}" updated.`);
      } else {
        await membershipLoyaltyService.createPassPlan(payload);
        showSuccess(`Pass plan "${form.name}" created.`);
      }
      setModalOpen(false);
      await fetchPlans();
    } catch (error) {
      console.error('Failed to save monthly pass plan:', error);
      showError(getErrorMessage(error, 'Failed to save monthly pass plan.'));
    } finally {
      setSaving(false);
    }
  };

  const togglePlan = async (plan) => {
    try {
      await membershipLoyaltyService.updatePassPlan(plan.id, { is_active: !plan.is_active });
      showSuccess(`Pass plan "${plan.name}" ${plan.is_active ? 'disabled' : 'activated'}.`);
      await fetchPlans();
    } catch (error) {
      console.error('Failed to update monthly pass plan:', error);
      showError(getErrorMessage(error, 'Failed to update monthly pass plan.'));
    }
  };

  return (
    <div className="container-fluid max-w-7xl px-0 py-2">
      <div className="d-flex flex-column flex-sm-row justify-content-between align-items-sm-center gap-3 mb-4">
        <div>
          <h1 className="fs-3 fw-black text-slate-900 mb-1 d-flex align-items-center gap-2">
            <Ticket size={28} className="text-primary" /> Monthly Pass Plan Setup
          </h1>
          <p className="text-slate-500 text-sm mb-0">
            Create and manage the pass packages customers can purchase.
          </p>
        </div>
        <button
          type="button"
          onClick={openCreateModal}
          className="btn btn-primary px-3 py-2 rounded-3 fw-bold text-sm d-inline-flex align-items-center gap-2"
        >
          <PlusCircle size={16} /> Add Pass Plan
        </button>
      </div>

      {loading ? (
        <div className="py-5 text-center">
          <LoadingSpinner message="Loading monthly pass plans..." />
        </div>
      ) : (
        <div className="card border-0 shadow-sm rounded-4 overflow-hidden">
          <div className="table-responsive">
            <table className="table table-hover align-middle mb-0">
              <thead className="table-light">
                <tr>
                  <th className="px-3">Plan</th>
                  <th>Coverage</th>
                  <th>Price</th>
                  <th>Validity</th>
                  <th>Booking limit</th>
                  <th>Status</th>
                  <th className="text-end px-3">Actions</th>
                </tr>
              </thead>
              <tbody>
                {plans.map((plan) => (
                  <tr key={plan.id}>
                    <td className="px-3">
                      <div className="fw-bold">{plan.name}</div>
                      {plan.description && <div className="small text-muted">{plan.description}</div>}
                    </td>
                    <td>{plan.pass_type === 'full_coverage' ? 'Full coverage' : `${plan.discount_percent}% off`}</td>
                    <td>{formatCurrency(plan.price)}</td>
                    <td>{plan.duration_days} days</td>
                    <td>{plan.max_bookings > 0 ? plan.max_bookings : 'Unlimited'}</td>
                    <td>
                      <span className={`badge ${plan.is_active ? 'bg-success' : 'bg-secondary'}`}>
                        {plan.is_active ? 'Active' : 'Disabled'}
                      </span>
                    </td>
                    <td className="text-end px-3">
                      <button
                        type="button"
                        onClick={() => openEditModal(plan)}
                        className="btn btn-sm btn-outline-secondary me-2"
                        aria-label={`Edit ${plan.name}`}
                      >
                        <Edit2 size={14} />
                      </button>
                      <button
                        type="button"
                        onClick={() => togglePlan(plan)}
                        className={`btn btn-sm ${plan.is_active ? 'btn-outline-danger' : 'btn-outline-success'}`}
                      >
                        {plan.is_active ? 'Disable' : 'Activate'}
                      </button>
                    </td>
                  </tr>
                ))}
                {plans.length === 0 && (
                  <tr>
                    <td colSpan="7" className="text-center text-muted py-4">
                      No pass plans yet. Add one to make it available for customers.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {modalOpen && (
        <Modal
          isOpen={modalOpen}
          title={editingPlan ? `Edit Pass Plan: ${editingPlan.name}` : 'Create Monthly Pass Plan'}
          onClose={() => setModalOpen(false)}
        >
          <form onSubmit={handleSave}>
            <div className="mb-3">
              <label className="form-label">Plan name *</label>
              <input
                className="form-control"
                value={form.name}
                onChange={(event) => setForm({ ...form, name: event.target.value })}
                required
                maxLength={120}
              />
            </div>
            <div className="mb-3">
              <label className="form-label">Description</label>
              <textarea
                className="form-control"
                rows={2}
                value={form.description}
                onChange={(event) => setForm({ ...form, description: event.target.value })}
              />
            </div>
            <div className="row g-3">
              <div className="col-sm-6">
                <label className="form-label">Coverage type *</label>
                <select
                  className="form-select"
                  value={form.pass_type}
                  onChange={(event) => handlePassTypeChange(event.target.value)}
                >
                  <option value="full_coverage">Full coverage</option>
                  <option value="discounted">Discounted</option>
                </select>
              </div>
              <div className="col-sm-6">
                <label className="form-label">Discount (%) *</label>
                <input
                  type="number"
                  className="form-control"
                  value={form.discount_percent}
                  onChange={(event) => setForm({ ...form, discount_percent: event.target.value })}
                  min="0"
                  max="100"
                  step="0.01"
                  required
                  disabled={form.pass_type === 'full_coverage'}
                />
              </div>
              <div className="col-sm-6">
                <label className="form-label">Price (INR) *</label>
                <input
                  type="number"
                  className="form-control"
                  value={form.price}
                  onChange={(event) => setForm({ ...form, price: event.target.value })}
                  min="0"
                  step="0.01"
                  required
                />
              </div>
              <div className="col-sm-6">
                <label className="form-label">Validity (days) *</label>
                <input
                  type="number"
                  className="form-control"
                  value={form.duration_days}
                  onChange={(event) => setForm({ ...form, duration_days: event.target.value })}
                  min="1"
                  required
                />
              </div>
              <div className="col-sm-6">
                <label className="form-label">Max bookings (0 = unlimited)</label>
                <input
                  type="number"
                  className="form-control"
                  value={form.max_bookings}
                  onChange={(event) => setForm({ ...form, max_bookings: event.target.value })}
                  min="0"
                />
              </div>
            </div>
            <div className="form-check form-switch my-3">
              <input
                id="monthlyPassPlanActive"
                type="checkbox"
                className="form-check-input"
                checked={form.is_active}
                onChange={(event) => setForm({ ...form, is_active: event.target.checked })}
              />
              <label htmlFor="monthlyPassPlanActive" className="form-check-label">
                Active (available to customers)
              </label>
            </div>
            <div className="d-flex justify-content-end gap-2 pt-3 border-top">
              <button type="button" className="btn btn-light" onClick={() => setModalOpen(false)}>
                Cancel
              </button>
              <button type="submit" className="btn btn-primary" disabled={saving}>
                {saving ? 'Saving...' : editingPlan ? 'Save Changes' : 'Create Plan'}
              </button>
            </div>
          </form>
        </Modal>
      )}
    </div>
  );
}

export default AdminMonthlyPassPlansPage;
