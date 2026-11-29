import { useEffect, useState } from 'react';
import axios from '../../services/api';
import { Users, BookOpen, FileText, ArrowLeft } from 'lucide-react';
import { StatCard } from '../../components/admin/dashboard/StatCard';
import { WelcomeBanner } from '../../components/admin/dashboard/WelcomeBanner';
import { QuickActions } from '../../components/admin/dashboard/QuickActions';
import { StorageAndSupport } from '../../components/admin/dashboard/StorageAndSupport';

// Billing dashboard widgets are intentionally paused. The original dedicated
// subscription and payment pages remain in the project for possible reactivation.
export default function AdminDashboardPage() {
  const [stats, setStats] = useState({
    freePdfs: { count: 0, newCount: 0 },
    totalCourses: { count: 0, newCount: 0 },
    registeredStudents: { count: 0, percent: 0 },
  });
  const [recentStudents, setRecentStudents] = useState([]);

  useEffect(() => {
    let live = true;
    const fetchDashboardData = async () => {
      try {
        const token = sessionStorage.getItem('token') || localStorage.getItem('token');
        const res = await axios.get('/admin/dashboard-stats', {
          headers: { Authorization: `Bearer ${token}` },
        });
        if (live && res.data) {
          setStats(res.data.data.stats);
          setRecentStudents(res.data.data.recentStudents || []);
        }
      } catch (err) {
        console.error('تعذر جلب بيانات لوحة الإدارة:', err);
      }
    };
    fetchDashboardData();
    return () => { live = false; };
  }, []);

  return (
    <div className="space-y-4 select-none bg-surface-light p-1 rounded-2xl">
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
        <div className="lg:col-span-4"><WelcomeBanner /></div>
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-3 lg:col-span-8">
          <StatCard title="الملفات المجانية" value={stats.freePdfs.count} changeText={`+${stats.freePdfs.newCount} ملف جديد`} icon={FileText} iconBgColor="bg-purple-50" iconColor="text-purple-600" />
          <StatCard title="إجمالي المواد" value={stats.totalCourses.count} changeText={`+${stats.totalCourses.newCount} مادة جديدة`} icon={BookOpen} iconBgColor="bg-emerald-50" iconColor="text-emerald-600" />
          <StatCard title="الطلاب المسجلون" value={stats.registeredStudents.count} changeText="" icon={Users} iconBgColor="bg-blue-50" iconColor="text-blue-600" />
        </div>
      </div>

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
        <div className="lg:col-span-3"><QuickActions /></div>
        <div className="bg-white border border-border rounded-2xl p-4 shadow-xs lg:col-span-9">
          <div className="mb-3 flex items-center justify-between">
            <h3 className="text-sm font-bold text-text-primary">أحدث الطلاب المسجلين</h3>
            <a className="flex items-center gap-1 text-xs text-blue-600 hover:underline" href="/admin/students">إدارة الطلاب <ArrowLeft className="h-3 w-3" /></a>
          </div>
          <div className="space-y-2">
            {recentStudents.map((student) => (
              <div key={student.id} className="flex items-center justify-between rounded-xl p-2 hover:bg-surface">
                <span className="font-bold text-text-primary">{student.name}</span>
                <span className="text-xs text-text-muted">{student.date}</span>
              </div>
            ))}
            {!recentStudents.length && <p className="py-5 text-center text-sm text-text-muted">لا يوجد طلاب مسجلون حتى الآن.</p>}
          </div>
        </div>
      </div>
      <StorageAndSupport />
    </div>
  );
}
