import React, { useCallback, useEffect, useState } from 'react';
import { AlertTriangle, RefreshCw } from 'lucide-react';
import { AdminAnalyticsResponse, adminDashboardApi } from '../../services/adminApi';
import { formatPrice } from '../../utils/format';
import { Button } from '../../components/Button';
import { AdminSectionKey } from '../AdminLayout';

interface AdminOverviewSectionProps {
  onNavigateSection: (key: AdminSectionKey) => void;
}

export const AdminOverviewSection: React.FC<AdminOverviewSectionProps> = ({
  onNavigateSection,
}) => {
  const [range, setRange] = useState('30d');
  const [dateFrom, setDateFrom] = useState('');
  const [dateTo, setDateTo] = useState('');
  const [data, setData] = useState<AdminAnalyticsResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await adminDashboardApi.getAnalytics({ range, dateFrom, dateTo });
      setData(res);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to load dashboard overview.');
    } finally {
      setLoading(false);
    }
  }, [range, dateFrom, dateTo]);

  useEffect(() => {
    void load();
  }, [load]);

  if (loading && !data) {
    return <div className="admin-card">Loading real-time store overview...</div>;
  }

  if (error && !data) {
    return (
      <div className="admin-card">
        <p style={{ color: 'var(--color-danger)' }}>{error}</p>
        <Button variant="primary" size="sm" onClick={() => void load()}>
          Retry
        </Button>
      </div>
    );
  }

  if (!data) return null;
  const ov = data.overview;
  const maxCatVal = Math.max(1, ...data.charts.salesByCategory.map((c) => c.grossValue));
  const maxBestUnits = Math.max(1, ...data.charts.bestSellingProducts.map((p) => p.unitsSold));
  const maxStatusCount = Math.max(1, ...data.charts.orderStatusDistribution.map((s) => s.count));

  return (
    <>
      <div className="admin-card">
        <div className="admin-card__head">
          <div>
            <h2>Business Snapshot</h2>
            <p style={{ fontSize: 'var(--text-xs)', color: 'var(--color-slate-500)' }}>
              Computed directly from SQLite database records. Only verified Paid orders count
              toward received revenue.
            </p>
          </div>

          <div className="admin-toolbar">
            <select
              className="admin-select"
              value={range}
              onChange={(e) => setRange(e.target.value)}
              aria-label="Date range filter"
            >
              <option value="today">Today</option>
              <option value="7d">Last 7 Days</option>
              <option value="30d">Last 30 Days</option>
              <option value="90d">Last 90 Days</option>
              <option value="all">All Time</option>
              <option value="custom">Custom Range</option>
            </select>

            {range === 'custom' && (
              <>
                <input
                  type="date"
                  className="admin-input"
                  value={dateFrom}
                  onChange={(e) => setDateFrom(e.target.value)}
                />
                <input
                  type="date"
                  className="admin-input"
                  value={dateTo}
                  onChange={(e) => setDateTo(e.target.value)}
                />
              </>
            )}

            <button type="button" className="admin-mini-btn" onClick={() => void load()}>
              <RefreshCw size={13} style={{ display: 'inline', marginRight: 4 }} /> Refresh
            </button>
          </div>
        </div>
      </div>

      {/* Low Stock Alert Strip */}
      {(ov.lowStockProducts > 0 || ov.outOfStockProducts > 0) && (
        <div
          className="auth-alert auth-alert--info"
          style={{
            backgroundColor: '#fff9ef',
            borderColor: '#e6c585',
            justifyContent: 'space-between',
            alignItems: 'center',
          }}
        >
          <span style={{ display: 'inline-flex', alignItems: 'center', gap: '0.5rem' }}>
            <AlertTriangle size={17} color="#B5812B" />
            <strong>
              Inventory Attention: {ov.lowStockProducts} low-stock and {ov.outOfStockProducts}{' '}
              out-of-stock product(s).
            </strong>
          </span>
          <Button variant="outline" size="sm" onClick={() => onNavigateSection('inventory')}>
            Review Inventory
          </Button>
        </div>
      )}

      {/* 9+ Overview KPI Cards */}
      <div className="admin-kpi-grid">
        <div className="admin-kpi-card admin-kpi-card--gold">
          <span>Verified Paid Revenue</span>
          <strong>{formatPrice(ov.totalRevenue)}</strong>
          <small>
            {ov.paidOrderCount} paid · Pending COD/unpaid: {formatPrice(ov.pendingPaymentValue)}
          </small>
        </div>
        <div className="admin-kpi-card">
          <span>Total Orders</span>
          <strong>{ov.totalOrders}</strong>
          <small>Avg paid order: {formatPrice(ov.averageOrderValue)}</small>
        </div>
        <div className="admin-kpi-card admin-kpi-card--warn">
          <span>Pending Orders</span>
          <strong>{ov.pendingOrders}</strong>
          <small>Pending Confirmation / Confirmed</small>
        </div>
        <div className="admin-kpi-card">
          <span>Processing / In Transit</span>
          <strong>{ov.processingOrders}</strong>
          <small>Processing, Shipped &amp; Out for Delivery</small>
        </div>
        <div className="admin-kpi-card">
          <span>Completed Orders</span>
          <strong>{ov.completedOrders}</strong>
          <small>Cancelled: {ov.cancelledOrders}</small>
        </div>
        <div className="admin-kpi-card">
          <span>Total Customers</span>
          <strong>{ov.totalCustomers}</strong>
          <small>+{ov.newCustomers} in selected period</small>
        </div>
        <div className="admin-kpi-card">
          <span>Active Products</span>
          <strong>{ov.totalProducts}</strong>
          <small>Catalog items (non-archived)</small>
        </div>
        <div className="admin-kpi-card admin-kpi-card--warn">
          <span>Low-Stock Products</span>
          <strong>{ov.lowStockProducts}</strong>
          <small>At or below threshold</small>
        </div>
        <div className="admin-kpi-card admin-kpi-card--danger">
          <span>Out-of-Stock Products</span>
          <strong>{ov.outOfStockProducts}</strong>
          <small>Needs restock</small>
        </div>
      </div>

      {/* Charts */}
      <div className="admin-charts-grid">
        <div className="admin-card">
          <h3>Revenue &amp; Orders Over Time</h3>
          {data.charts.revenueOverTime.length === 0 ? (
            <p style={{ fontSize: 'var(--text-sm)', color: 'var(--color-slate-500)' }}>
              No orders recorded in this date range yet. Once orders are placed, daily revenue and
              order volume will appear here.
            </p>
          ) : (
            <div className="admin-bar-list">
              {data.charts.revenueOverTime.map((pt) => {
                const maxRev = Math.max(
                  1,
                  ...data.charts.revenueOverTime.map((r) => r.revenue || r.orders * 100)
                );
                const widthPct = Math.min(
                  100,
                  Math.round(((pt.revenue || pt.orders * 100) / maxRev) * 100)
                );
                return (
                  <div key={pt.date} className="admin-bar-row">
                    <div className="admin-bar-row__top">
                      <strong>{pt.date}</strong>
                      <span>
                        {formatPrice(pt.revenue)} paid · {pt.orders} order(s)
                      </span>
                    </div>
                    <div className="admin-bar-track">
                      <div className="admin-bar-fill" style={{ width: `${widthPct}%` }} />
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>

        <div className="admin-card">
          <h3>Order Status Distribution</h3>
          {data.charts.orderStatusDistribution.length === 0 ? (
            <p style={{ fontSize: 'var(--text-sm)', color: 'var(--color-slate-500)' }}>
              No orders placed in this period yet.
            </p>
          ) : (
            <div className="admin-bar-list">
              {data.charts.orderStatusDistribution.map((st) => (
                <div key={st.status} className="admin-bar-row">
                  <div className="admin-bar-row__top">
                    <strong>{st.status}</strong>
                    <span>{st.count} order(s)</span>
                  </div>
                  <div className="admin-bar-track">
                    <div
                      className="admin-bar-fill"
                      style={{ width: `${Math.round((st.count / maxStatusCount) * 100)}%` }}
                    />
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

        <div className="admin-card">
          <h3>Best-Selling Products</h3>
          {data.charts.bestSellingProducts.length === 0 ? (
            <p style={{ fontSize: 'var(--text-sm)', color: 'var(--color-slate-500)' }}>
              No product sales recorded in this period yet.
            </p>
          ) : (
            <div className="admin-bar-list">
              {data.charts.bestSellingProducts.map((p) => (
                <div key={p.productId} className="admin-bar-row">
                  <div className="admin-bar-row__top">
                    <strong>{p.name}</strong>
                    <span>
                      {p.unitsSold} sold · {formatPrice(p.grossValue)}
                    </span>
                  </div>
                  <div className="admin-bar-track">
                    <div
                      className="admin-bar-fill"
                      style={{ width: `${Math.round((p.unitsSold / maxBestUnits) * 100)}%` }}
                    />
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

        <div className="admin-card">
          <h3>Sales by Category</h3>
          {data.charts.salesByCategory.length === 0 ? (
            <p style={{ fontSize: 'var(--text-sm)', color: 'var(--color-slate-500)' }}>
              No category sales recorded in this period yet.
            </p>
          ) : (
            <div className="admin-bar-list">
              {data.charts.salesByCategory.map((c) => (
                <div key={c.categorySlug} className="admin-bar-row">
                  <div className="admin-bar-row__top">
                    <strong>{c.categorySlug}</strong>
                    <span>
                      {c.unitsSold} units · {formatPrice(c.grossValue)}
                    </span>
                  </div>
                  <div className="admin-bar-track">
                    <div
                      className="admin-bar-fill"
                      style={{ width: `${Math.round((c.grossValue / maxCatVal) * 100)}%` }}
                    />
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </>
  );
};
