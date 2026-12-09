import { useState, useEffect } from 'react';
import { BarChart2, Users, FileText, AlertTriangle, CheckCircle, TrendingUp, ChevronLeft, ChevronRight } from 'lucide-react';
import { BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, PieChart, Pie, Cell } from 'recharts';
import { useAuth } from '../context/AuthContext';
import { useNavigate } from 'react-router-dom';
import api from '../lib/api';

interface Stats {
  totalUsers: number;
  totalAnalyses: number;
  totalReports: number;
  riskDistribution: { riskLevel: string; _count: { riskLevel: number } }[];
  categoryDistribution: { category: string; _count: { category: number } }[];
  recentAnalyses: { date: string; count: number }[];
  feedbackStats: { correctPrediction: boolean | null; _count: { correctPrediction: number } }[];
}

interface AdminReport {
  id: string;
  category: string;
  status: string;
  language: string;
  createdAt: string;
  messageHash: string | null;
  urlHash: string | null;
  description: string | null;
}

interface AdminReportsResponse {
  reports: AdminReport[];
  total: number;
  page: number;
  limit: number;
}

const RISK_COLORS: Record<string, string> = {
  LOW: 'var(--color-green)',
  CAUTION: 'var(--color-amber)',
  HIGH: 'var(--color-red)',
};

const PIE_COLORS = ['#1e3a5f', '#4a90d9', '#f59e0b', '#059669', '#dc2626', '#7c3aed', '#0369a1', '#065f46', '#b45309', '#991b1b'];

export default function AdminPage() {
  const { user } = useAuth();
  const navigate = useNavigate();
  const [stats, setStats] = useState<Stats | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const [reports, setReports] = useState<AdminReport[]>([]);
  const [reportsTotal, setReportsTotal] = useState(0);
  const [reportsPage, setReportsPage] = useState(1);
  const [loadingReports, setLoadingReports] = useState(false);
  const reportsLimit = 10;

  useEffect(() => {
    if (user?.role !== 'ADMIN') {
      navigate('/');
      return;
    }
    api
      .get<Stats>('/api/admin/stats')
      .then(({ data }) => setStats(data))
      .catch(() => setError('Failed to load admin stats.'))
      .finally(() => setLoading(false));
  }, [user, navigate]);

  useEffect(() => {
    if (user?.role !== 'ADMIN') return;
    let active = true;
    const loadReports = async () => {
      setLoadingReports(true);
      try {
        const { data } = await api.get<AdminReportsResponse>(
          `/api/admin/reports?page=${reportsPage}&limit=${reportsLimit}`
        );
        if (active) {
          setReports(data.reports || []);
          setReportsTotal(data.total || 0);
        }
      } catch {
        if (active) setReports([]);
      } finally {
        if (active) setLoadingReports(false);
      }
    };
    void loadReports();
    return () => {
      active = false;
    };
  }, [user, reportsPage]);

  if (loading) {
    return (
      <div className="page" style={{ textAlign: 'center', paddingTop: '3rem' }}>
        <div className="spinner" />
      </div>
    );
  }
  if (error) {
    return (
      <div className="page">
        <div className="alert alert-danger">{error}</div>
      </div>
    );
  }
  if (!stats) return null;

  const feedbackCorrect = stats.feedbackStats.find((f) => f.correctPrediction === true)?._count.correctPrediction || 0;
  const feedbackWrong = stats.feedbackStats.find((f) => f.correctPrediction === false)?._count.correctPrediction || 0;
  const totalFeedback = feedbackCorrect + feedbackWrong;
  const accuracy = totalFeedback > 0 ? Math.round((feedbackCorrect / totalFeedback) * 100) : null;

  const riskData = stats.riskDistribution.map((r) => ({
    name: r.riskLevel,
    count: r._count.riskLevel,
    fill: RISK_COLORS[r.riskLevel] || '#888',
  }));

  const categoryData = stats.categoryDistribution
    .filter((c) => c.category)
    .slice(0, 8)
    .map((c) => ({ name: c.category?.replace(/_/g, ' '), count: c._count.category }));

  const pieData = riskData.map((r) => ({ name: r.name, value: r.count }));
  const totalPages = Math.max(1, Math.ceil(reportsTotal / reportsLimit));

  return (
    <div className="page">
      <div className="page-header">
        <BarChart2 size={28} color="var(--color-navy)" />
        <div>
          <h1>Admin Dashboard</h1>
          <p className="text-muted" style={{ margin: 0, fontSize: '0.9rem' }}>
            Aggregate metrics & redacted reports — no personal raw content
          </p>
        </div>
      </div>

      {/* KPI cards */}
      <div className="grid-2" style={{ marginBottom: '1.5rem' }}>
        <div className="stat-card">
          <div className="row" style={{ justifyContent: 'center', marginBottom: '0.5rem' }}>
            <BarChart2 size={20} color="var(--color-navy)" />
          </div>
          <div className="stat-value">{stats.totalAnalyses.toLocaleString()}</div>
          <div className="stat-label">Total Analyses</div>
        </div>
        <div className="stat-card">
          <div className="row" style={{ justifyContent: 'center', marginBottom: '0.5rem' }}>
            <Users size={20} color="var(--color-sky)" />
          </div>
          <div className="stat-value">{stats.totalUsers.toLocaleString()}</div>
          <div className="stat-label">Users</div>
        </div>
        <div className="stat-card">
          <div className="row" style={{ justifyContent: 'center', marginBottom: '0.5rem' }}>
            <FileText size={20} color="var(--color-amber-dark)" />
          </div>
          <div className="stat-value">{stats.totalReports.toLocaleString()}</div>
          <div className="stat-label">Reports</div>
        </div>
        <div className="stat-card">
          <div className="row" style={{ justifyContent: 'center', marginBottom: '0.5rem' }}>
            {accuracy !== null && accuracy >= 70 ? (
              <CheckCircle size={20} color="var(--color-green)" />
            ) : (
              <AlertTriangle size={20} color="var(--color-amber)" />
            )}
          </div>
          <div className="stat-value">{accuracy !== null ? `${accuracy}%` : '—'}</div>
          <div className="stat-label">User Accuracy</div>
        </div>
      </div>

      {/* Risk distribution pie */}
      {pieData.length > 0 && (
        <div className="card" style={{ marginBottom: '1.5rem' }}>
          <h3 style={{ marginBottom: '1rem' }}>Risk Distribution</h3>
          <ResponsiveContainer width="100%" height={200}>
            <PieChart>
              <Pie
                data={pieData}
                cx="50%"
                cy="50%"
                outerRadius={75}
                dataKey="value"
                label={({ name, percent }) => `${name} ${((percent ?? 0) * 100).toFixed(0)}%`}
              >
                {pieData.map((_, i) => (
                  <Cell key={i} fill={PIE_COLORS[i % PIE_COLORS.length]} />
                ))}
              </Pie>
              <Tooltip />
            </PieChart>
          </ResponsiveContainer>
        </div>
      )}

      {/* Analyses over time */}
      {stats.recentAnalyses.length > 0 && (
        <div className="card" style={{ marginBottom: '1.5rem' }}>
          <div className="row" style={{ marginBottom: '1rem' }}>
            <TrendingUp size={20} color="var(--color-navy)" />
            <h3 style={{ margin: 0 }}>Analyses — Last 7 Days</h3>
          </div>
          <ResponsiveContainer width="100%" height={180}>
            <BarChart data={stats.recentAnalyses}>
              <CartesianGrid strokeDasharray="3 3" stroke="var(--color-gray-100)" />
              <XAxis dataKey="date" tick={{ fontSize: 11 }} />
              <YAxis tick={{ fontSize: 11 }} allowDecimals={false} />
              <Tooltip />
              <Bar dataKey="count" fill="var(--color-navy)" radius={[4, 4, 0, 0]} />
            </BarChart>
          </ResponsiveContainer>
        </div>
      )}

      {/* Category distribution */}
      {categoryData.length > 0 && (
        <div className="card" style={{ marginBottom: '1.5rem' }}>
          <h3 style={{ marginBottom: '1rem' }}>Top Categories</h3>
          <ResponsiveContainer width="100%" height={220}>
            <BarChart data={categoryData} layout="vertical">
              <CartesianGrid strokeDasharray="3 3" stroke="var(--color-gray-100)" />
              <XAxis type="number" tick={{ fontSize: 11 }} allowDecimals={false} />
              <YAxis type="category" dataKey="name" tick={{ fontSize: 10 }} width={130} />
              <Tooltip />
              <Bar dataKey="count" fill="var(--color-sky)" radius={[0, 4, 4, 0]} />
            </BarChart>
          </ResponsiveContainer>
        </div>
      )}

      {/* Feedback breakdown */}
      {totalFeedback > 0 && (
        <div className="card" style={{ marginBottom: '1.5rem' }}>
          <h3 style={{ marginBottom: '1rem' }}>User Feedback</h3>
          <div className="grid-2">
            <div style={{ textAlign: 'center', padding: '1rem', background: 'var(--color-green-light)', borderRadius: 'var(--radius-md)' }}>
              <div style={{ fontSize: '1.75rem', fontWeight: 800, color: 'var(--color-green)' }}>{feedbackCorrect}</div>
              <div style={{ fontSize: '0.8rem', color: 'var(--color-green)', fontWeight: 600 }}>Accurate</div>
            </div>
            <div style={{ textAlign: 'center', padding: '1rem', background: 'var(--color-red-light)', borderRadius: 'var(--radius-md)' }}>
              <div style={{ fontSize: '1.75rem', fontWeight: 800, color: 'var(--color-red)' }}>{feedbackWrong}</div>
              <div style={{ fontSize: '0.8rem', color: 'var(--color-red)', fontWeight: 600 }}>Inaccurate</div>
            </div>
          </div>
        </div>
      )}

      {/* Registered Redacted Scam Reports (wired to GET /api/admin/reports) */}
      <div className="card">
        <div className="row-between" style={{ marginBottom: '1rem', flexWrap: 'wrap' }}>
          <h3 style={{ margin: 0 }}>Registered Scam Reports ({reportsTotal})</h3>
          <div className="text-small text-muted">
            Page {reportsPage} of {totalPages}
          </div>
        </div>

        {loadingReports ? (
          <div className="text-muted text-small">Loading reports...</div>
        ) : reports.length === 0 ? (
          <div className="text-muted text-small">No scam reports registered yet.</div>
        ) : (
          <div style={{ overflowX: 'auto' }}>
            <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '0.85rem' }}>
              <thead>
                <tr style={{ borderBottom: '2px solid var(--color-gray-200)', textAlign: 'left', color: 'var(--color-gray-600)' }}>
                  <th style={{ padding: '0.5rem' }}>Category</th>
                  <th style={{ padding: '0.5rem' }}>Status</th>
                  <th style={{ padding: '0.5rem' }}>Redacted Notes</th>
                  <th style={{ padding: '0.5rem' }}>Date</th>
                </tr>
              </thead>
              <tbody>
                {reports.map((r) => (
                  <tr key={r.id} style={{ borderBottom: '1px solid var(--color-gray-100)', verticalAlign: 'top' }}>
                    <td style={{ padding: '0.625rem 0.5rem', fontWeight: 600 }}>{r.category.replace(/_/g, ' ')}</td>
                    <td style={{ padding: '0.625rem 0.5rem' }}>
                      <span className="badge badge-caution" style={{ fontSize: '0.72rem' }}>
                        {r.status}
                      </span>
                    </td>
                    <td style={{ padding: '0.625rem 0.5rem', maxWidth: '280px', color: 'var(--color-gray-700)', whiteSpace: 'pre-line' }}>
                      {r.description ? (r.description.length > 140 ? `${r.description.slice(0, 140)}…` : r.description) : '—'}
                    </td>
                    <td style={{ padding: '0.625rem 0.5rem', whiteSpace: 'nowrap', color: 'var(--color-gray-600)' }}>
                      {new Date(r.createdAt).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' })}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}

        {reportsTotal > reportsLimit && (
          <div className="row-between" style={{ marginTop: '1rem' }}>
            <button
              type="button"
              className="btn btn-ghost btn-sm"
              disabled={reportsPage <= 1 || loadingReports}
              onClick={() => setReportsPage((p) => Math.max(1, p - 1))}
            >
              <ChevronLeft size={16} /> Previous
            </button>
            <button
              type="button"
              className="btn btn-ghost btn-sm"
              disabled={reportsPage >= totalPages || loadingReports}
              onClick={() => setReportsPage((p) => Math.min(totalPages, p + 1))}
            >
              Next <ChevronRight size={16} />
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
