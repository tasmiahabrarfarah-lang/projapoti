import React, { useCallback, useEffect, useState } from 'react';
import { Download } from 'lucide-react';
import {
  adminDashboardApi,
  AdminAnalyticsResponse,
} from '../../services/adminApi';
import { formatPrice } from '../../utils/format';
import { Button } from '../../components/Button';

function downloadCsv(filename: string, headers: string[], rows: (string | number)[][]) {
  const escape = (val: string | number) => {
    const s = String(val ?? '');
    return s.includes(',') || s.includes('"') || s.includes('\n')
      ? `"${s.replace(/"/g, '""')}"`
      : s;
  };
  const csvContent = [
    headers.map(escape).join(','),
    ...rows.map((r) => r.map(escape).join(',')),
  ].join('\n');

  const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  link.click();
  URL.revokeObjectURL(url);
}

export const AdminReportsSection: React.FC = () => {
  const [range, setRange] = useState<'today' | '7d' | '30d' | '90d' | 'all' | 'custom'>('30d');
  const [dateFrom, setDateFrom] = useState('');
  const [dateTo, setDateTo] = useState('');
  const [data, setData] = useState<AdminAnalyticsResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const loadAnalytics = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await adminDashboardApi.getAnalytics({
        range,
        dateFrom: range === 'custom' ? dateFrom : '',
        dateTo: range === 'custom' ? dateTo : '',
      });
      setData(res);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to load reports.');
    } finally {
      setLoading(false);
    }
  }, [range, dateFrom, dateTo]);

  useEffect(() => {
    void loadAnalytics();
  }, [loadAnalytics]);

  const handleExportSummaryCsv = () => {
    if (!data) return;
    downloadCsv(
      `projapoti-revenue-report-${data.range}.csv`,
      ['Date', 'Verified Paid Revenue (BDT)', 'Total Orders'],
      data.charts.revenueOverTime.map((r) => [r.date, r.revenue, r.orders])
    );
  };

  const handleExportProductCsv = () => {
    if (!data) return;
    downloadCsv(
      `projapoti-product-sales-${data.range}.csv`,
      ['Product ID', 'Product Name', 'Units Sold', 'Gross Order Value (BDT)', 'Verified Paid Revenue (BDT)'],
      data.charts.bestSellingProducts.map((p) => [
        p.productId,
        p.name,
        p.unitsSold,
        p.grossValue,
        p.paidRevenue,
      ])
    );
  };

  const handleExportCategoryCsv = () => {
    if (!data) return;
    downloadCsv(
      `projapoti-category-sales-${data.range}.csv`,
      ['Category', 'Units Sold', 'Gross Value (BDT)', 'Verified Paid Revenue (BDT)'],
      data.charts.salesByCategory.map((c) => [
        c.categorySlug,
        c.unitsSold,
        c.grossValue,
        c.paidRevenue,
      ])
    );
  };

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '1.25rem' }}>
      <div className="admin-card">
        <div className="admin-card__head">
          <div>
            <h2>Reports & Business Analytics</h2>
            <p className="text-xs text-muted">
              Verified Paid revenue excludes unpaid COD, failed, cancelled, and refunded orders.
            </p>
          </div>
          <div className="admin-toolbar">
            {(['today', '7d', '30d', '90d', 'all', 'custom'] as const).map((r) => (
              <button
                key={r}
                type="button"
                className="admin-mini-btn"
                style={{
                  background: range === r ? 'var(--color-sky-600)' : undefined,
                  color: range === r ? '#fff' : undefined,
                }}
                onClick={() => setRange(r)}
              >
                {r === 'today'
                  ? 'Today'
                  : r === '7d'
                  ? '7 Days'
                  : r === '30d'
                  ? '30 Days'
                  : r === '90d'
                  ? '90 Days'
                  : r === 'all'
                  ? 'All Time'
                  : 'Custom'}
              </button>
            ))}
          </div>
        </div>

        {range === 'custom' && (
          <div className="admin-toolbar">
            <input
              type="date"
              className="admin-input"
              value={dateFrom}
              onChange={(e) => setDateFrom(e.target.value)}
            />
            <span>to</span>
            <input
              type="date"
              className="admin-input"
              value={dateTo}
              onChange={(e) => setDateTo(e.target.value)}
            />
          </div>
        )}

        {data && (
          <div className="admin-actions-row">
            <Button variant="secondary" size="sm" onClick={handleExportSummaryCsv}>
              <Download size={14} /> Export Revenue CSV
            </Button>
            <Button variant="secondary" size="sm" onClick={handleExportProductCsv}>
              <Download size={14} /> Export Product Sales CSV
            </Button>
            <Button variant="secondary" size="sm" onClick={handleExportCategoryCsv}>
              <Download size={14} /> Export Category Sales CSV
            </Button>
          </div>
        )}

        {error && <p className="text-sm" style={{ color: 'var(--color-danger)' }}>{error}</p>}
      </div>

      {loading || !data ? (
        <div className="admin-card">
          <p className="text-sm text-muted">Calculating real-time reports...</p>
        </div>
      ) : (
        <>
          <div className="admin-kpi-grid">
            <div className="admin-kpi-card admin-kpi-card--gold">
              <span>Verified Paid Revenue</span>
              <strong>{formatPrice(data.overview.totalRevenue)}</strong>
              <small>{data.overview.paidOrderCount} paid orders</small>
            </div>
            <div className="admin-kpi-card">
              <span>Average Order Value</span>
              <strong>{formatPrice(data.overview.averageOrderValue)}</strong>
              <small>Across paid orders</small>
            </div>
            <div className="admin-kpi-card admin-kpi-card--warn">
              <span>Pending Collection (COD / Unpaid)</span>
              <strong>{formatPrice(data.overview.pendingPaymentValue)}</strong>
              <small>Excludes cancelled orders</small>
            </div>
            <div className="admin-kpi-card admin-kpi-card--danger">
              <span>Cancelled / Refunded</span>
              <strong>
                {formatPrice(data.overview.cancelledValue + data.overview.refundedValue)}
              </strong>
              <small>{data.overview.cancelledOrders} cancelled orders</small>
            </div>
            <div className="admin-kpi-card">
              <span>Customer Retention</span>
              <strong>
                {data.overview.newCustomers} new / {data.overview.returningCustomers} returning
              </strong>
              <small>Avg {data.overview.avgOrdersPerCustomer} orders/customer</small>
            </div>
          </div>

          <div className="admin-charts-grid">
            <div className="admin-card">
              <h3>Orders by Payment Method</h3>
              {data.charts.ordersByPaymentMethod.length === 0 ? (
                <p className="text-sm text-muted">No orders recorded in this period.</p>
              ) : (
                <div className="admin-table-wrap">
                  <table className="admin-table">
                    <thead>
                      <tr>
                        <th>Method</th>
                        <th>Orders</th>
                        <th>Paid Revenue</th>
                        <th>Pending Collection</th>
                      </tr>
                    </thead>
                    <tbody>
                      {data.charts.ordersByPaymentMethod.map((pm) => (
                        <tr key={pm.method}>
                          <td><strong>{pm.method.toUpperCase()}</strong></td>
                          <td>{pm.count}</td>
                          <td>{formatPrice(pm.paidRevenue)}</td>
                          <td>{formatPrice(pm.pendingValue)}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>

            <div className="admin-card">
              <h3>Sales by Category</h3>
              {data.charts.salesByCategory.length === 0 ? (
                <p className="text-sm text-muted">No category sales in this period.</p>
              ) : (
                <div className="admin-table-wrap">
                  <table className="admin-table">
                    <thead>
                      <tr>
                        <th>Category</th>
                        <th>Units Sold</th>
                        <th>Gross Value</th>
                        <th>Paid Revenue</th>
                      </tr>
                    </thead>
                    <tbody>
                      {data.charts.salesByCategory.map((c) => (
                        <tr key={c.categorySlug}>
                          <td><strong>{c.categorySlug}</strong></td>
                          <td>{c.unitsSold}</td>
                          <td>{formatPrice(c.grossValue)}</td>
                          <td>{formatPrice(c.paidRevenue)}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>

            <div className="admin-card">
              <h3>Best-Selling Products</h3>
              {data.charts.bestSellingProducts.length === 0 ? (
                <p className="text-sm text-muted">No product sales in this period.</p>
              ) : (
                <div className="admin-table-wrap">
                  <table className="admin-table">
                    <thead>
                      <tr>
                        <th>Product</th>
                        <th>Units</th>
                        <th>Gross</th>
                        <th>Paid</th>
                      </tr>
                    </thead>
                    <tbody>
                      {data.charts.bestSellingProducts.map((p) => (
                        <tr key={p.productId}>
                          <td>{p.name}</td>
                          <td><strong>{p.unitsSold}</strong></td>
                          <td>{formatPrice(p.grossValue)}</td>
                          <td>{formatPrice(p.paidRevenue)}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>

            <div className="admin-card">
              <h3>Slowest-Moving Products</h3>
              {data.charts.leastSellingProducts.length === 0 ? (
                <p className="text-sm text-muted">No active products found.</p>
              ) : (
                <div className="admin-table-wrap">
                  <table className="admin-table">
                    <thead>
                      <tr>
                        <th>Product</th>
                        <th>Units Sold (Period)</th>
                        <th>Current Stock</th>
                      </tr>
                    </thead>
                    <tbody>
                      {data.charts.leastSellingProducts.map((p) => (
                        <tr key={p.productId}>
                          <td>{p.name}</td>
                          <td>{p.unitsSold}</td>
                          <td>{p.stockQuantity}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          </div>
        </>
      )}
    </div>
  );
};
