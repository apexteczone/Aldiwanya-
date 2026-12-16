import { useState, useEffect } from 'react';
import axios from '../../services/api';
import { GraduationCap, UserPlus, Eye, Trash2, X, Pencil, Save } from 'lucide-react';
import { PaymentStatCard } from '../../components/admin/payments/PaymentStatCard';
import { StudentsFilterBar } from '../../components/admin/students/StudentsFilterBar';
import { DataTable } from '../../components/admin/common/DataTable';
import { Pagination } from '../../components/admin/common/Pagination';

export default function StudentsPage() {
  const [filters, setFilters] = useState({ search: '', grade: '', period: 'all' });
  const [currentPage, setCurrentPage] = useState(1);
  const [itemsPerPage, setItemsPerPage] = useState(10);
  const [selectedStudents, setSelectedStudents] = useState([]);
  const [isLoading, setIsLoading] = useState(false);
  const [viewingStudent, setViewingStudent] = useState(null);
  const [editingStudent, setEditingStudent] = useState(null);
  const [editValues, setEditValues] = useState({ gradePreference: '' });
  const [savingEdit, setSavingEdit] = useState(false);
  const [editError, setEditError] = useState('');

  // 1. الإحصائيات العلوية المطابقة للتصميم بالضبط
  

  // 2. بيانات الطلاب المطابقة للصورة المرفقة
  const [studentsData, setStudentsData] = useState([]);
  const stats = {totalStudents:studentsData.length,newStudents:studentsData.filter(s=>s.joinDate>=new Date().toISOString().slice(0,7)).length};

  // طلب البيانات من الباك إند عبر Axios
  useEffect(() => {
    const fetchStudents = async () => {
      setIsLoading(true);
      try {
        const token = sessionStorage.getItem('token') || localStorage.getItem('token');
        const since = filters.period === 'all' ? undefined : new Date(Date.now() - Number(filters.period) * 86400000).toISOString();
        const res = await axios.get('/admin/students', {
          headers: { Authorization: `Bearer ${token}` },
          params: { page: currentPage, search: filters.search, grade: filters.grade, since }
        });
        if (res.data) {
          setStudentsData(res.data.data);
        }
      } catch (err) {
        console.error('خطأ أثناء جلب قائمة الطلاب:', err);
      } finally {
        setIsLoading(false);
      }
    };

    fetchStudents();
  }, [currentPage, filters]);

  const beginEdit = (student) => {
    setEditingStudent(student);
    setEditValues({ gradePreference: String(student.grade || '') });
    setEditError('');
  };
  const saveStudent = async (event) => {
    event.preventDefault();
    setSavingEdit(true); setEditError('');
    try {
      const response = await axios.patch(`/admin/students/${editingStudent.id}`, {
        gradePreference: editValues.gradePreference ? Number(editValues.gradePreference) : null,
      });
      const updated = response.data.data;
      setStudentsData((rows) => rows.map((row) => row.id === editingStudent.id ? { ...row, grade: updated.gradePreference || '', gradePreference: updated.gradePreference || '' } : row));
      setEditingStudent(null);
    } catch (error) { setEditError(error.response?.data?.error?.message || 'تعذر حفظ التعديلات.'); }
    finally { setSavingEdit(false); }
  };

  // تحديد/إلغاء تحديد كل العناصر
  const handleSelectAll = (e) => {
    if (e.target.checked) {
      setSelectedStudents(studentsData.map(s => s.id));
    } else {
      setSelectedStudents([]);
    }
  };

  // تحديد عنصر واحد
  const handleSelectOne = (id) => {
    if (selectedStudents.includes(id)) {
      setSelectedStudents(selectedStudents.filter(item => item !== id));
    } else {
      setSelectedStudents([...selectedStudents, id]);
    }
  };

  // دالة الحذف
  const handleDeleteStudent = async (id) => {
    if (window.confirm('هل أنت تأكد من رغبتك في حذف هذا الطالب؟')) {
      try {
        const token = sessionStorage.getItem('token') || localStorage.getItem('token');
        await axios.delete(`/admin/students/${id}`, {
          headers: { Authorization: `Bearer ${token}` }
        });
        setStudentsData(prev => prev.filter(student => student.id !== id));
      } catch (err) {
        console.error('فشل عملية الحذف:', err);
      }
    }
  };

  // 3. تعريف أعمدة الجدول المخصصة مع الخانات التحديد والإجراءات الثلاثية
  const columns = [
    {
      header: (
        <input 
          type="checkbox" 
          onChange={handleSelectAll}
          checked={selectedStudents.length === studentsData.length && studentsData.length > 0}
          className="rounded border-border text-blue-600 focus:ring-blue-500 cursor-pointer"
        />
      ),
      cell: (row) => (
        <input 
          type="checkbox" 
          checked={selectedStudents.includes(row.id)}
          onChange={() => handleSelectOne(row.id)}
          className="rounded border-border text-blue-600 focus:ring-blue-500 cursor-pointer"
        />
      ),
      className: 'w-8 text-center'
    },
    { header: '#', cell: (_row, index) => (currentPage - 1) * itemsPerPage + index + 1, className: 'w-10 text-center font-bold text-text-muted' },
    {
      header: 'اسم الطالب',
      cell: (row) => (
        <div className="flex items-center gap-2.5">
          {row.avatarUrl ? <img src={row.avatarUrl} alt="" className="w-8 h-8 rounded-full object-cover border border-border" /> : <span className="w-8 h-8 rounded-full border border-border bg-blue-50 text-blue-700 flex items-center justify-center font-bold">{row.name?.trim()?.[0] || '؟'}</span>}
          <span className="font-bold text-text-primary">{row.name}</span>
        </div>
      )
    },
    { header: 'البريد الإلكتروني', accessor: 'email', cellClassName: 'font-mono text-[11px] text-slate-800' },
    { header: 'رقم الهاتف', accessor: 'phone', cellClassName: 'font-mono text-[11px] text-slate-800 dir-ltr text-right' },
    { header: 'المرحلة', cell: (row) => row.grade ? `الصف ${row.grade}` : 'غير محدد', cellClassName: 'font-medium text-slate-800' },
    { header: 'تاريخ التسجيل', accessor: 'joinDate', cellClassName: 'text-slate-700 text-[11px] font-mono' },
    {
      header: 'الإجراءات',
      cell: (row) => (
        <div className="flex items-center gap-1.5">
          <button onClick={() => beginEdit(row)} title="تعديل بيانات الطالب" className="p-1.5 rounded-lg text-amber-600 hover:bg-amber-50"><Pencil className="w-4 h-4" /></button>
          {/* زر عرض التفاصيل */}
          <button 
            onClick={() => setViewingStudent(row)}
            title="عرض الملف"
            className="p-1.5 rounded-lg text-blue-600 hover:bg-blue-50 transition-colors"
          >
            <Eye className="w-4 h-4" />
          </button>

          {/* زر الحذف */}
          <button 
            onClick={() => handleDeleteStudent(row.id)}
            title="حذف"
            className="p-1.5 rounded-lg text-rose-600 hover:bg-rose-50 transition-colors"
          >
            <Trash2 className="w-4 h-4" />
          </button>
        </div>
      )
    }
  ];

  return (
    <div className="space-y-4 select-none">
      
      {/* 1. البطاقات الإحصائية الـ 4 المطابقة للتصميم */}
      <div className="grid max-w-3xl grid-cols-1 gap-4 sm:grid-cols-2">
        <PaymentStatCard 
          title="إجمالي الطلاب"
          value={stats.totalStudents}
          changeText=""
          icon={GraduationCap}
          theme="purple"
        />
        <PaymentStatCard 
          title="الطلاب الجدد"
          value={stats.newStudents}
          changeText=""
          icon={UserPlus}
          theme="red"
        />
      </div>

      {/* 2. شريط البحث والفلترة */}
      <StudentsFilterBar filters={filters} setFilters={(value) => { setCurrentPage(1); setFilters(value); }} />

      {/* 3. جدول البيانات الموحد */}
      <DataTable columns={columns} data={studentsData.slice((currentPage-1)*itemsPerPage,currentPage*itemsPerPage)} isLoading={isLoading} />

      {/* 4. الترقيم والتصفح */}
      <Pagination 
        currentPage={currentPage}
        totalPages={Math.max(1,Math.ceil(studentsData.length/itemsPerPage))}
        totalItems={studentsData.length}
        itemsPerPage={itemsPerPage}
        onPageChange={(page) => setCurrentPage(page)}
        onItemsPerPageChange={(value) => { setItemsPerPage(value); setCurrentPage(1); }}
      />

      {editingStudent && <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/50 p-4" onMouseDown={(event) => { if (event.target === event.currentTarget && !savingEdit) setEditingStudent(null); }}>
        <form onSubmit={saveStudent} className="w-full max-w-lg space-y-4 rounded-2xl border border-border bg-white p-5 shadow-xl" dir="rtl">
          <div className="flex items-center justify-between"><div><h2 className="text-lg font-extrabold text-navy-950">تعديل حساب الطالب</h2><p className="text-sm text-slate-600">{editingStudent.name} · {editingStudent.email}</p></div><button type="button" onClick={() => setEditingStudent(null)} aria-label="إغلاق"><X /></button></div>
          <label className="block space-y-1"><span className="text-sm font-semibold">الصف الدراسي</span><select className="w-full rounded-lg border p-3" value={editValues.gradePreference} onChange={(e) => setEditValues({ ...editValues, gradePreference: e.target.value })}><option value="">غير محدد</option><option value="10">الصف العاشر</option><option value="11">الصف الحادي عشر</option><option value="12">الصف الثاني عشر</option></select></label>
          {editError && <p role="alert" className="text-sm text-rose-700">{editError}</p>}
          <button disabled={savingEdit} className="flex items-center gap-2 rounded-lg bg-blue-600 px-5 py-3 font-bold text-white"><Save size={17} />{savingEdit ? 'جاري الحفظ…' : 'حفظ'}</button>
        </form>
      </div>}

      {viewingStudent && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/50 p-4" onMouseDown={(event) => { if (event.target === event.currentTarget) setViewingStudent(null); }}>
          <section role="dialog" aria-modal="true" aria-labelledby="student-view-title" className="w-full max-w-lg rounded-2xl border border-border bg-white p-5 shadow-xl" dir="rtl">
            <div className="mb-5 flex items-start justify-between gap-3">
              <div><h2 id="student-view-title" className="text-lg font-extrabold text-navy-950">بيانات حساب الطالب</h2><p className="mt-1 text-xs text-text-muted">عرض فقط</p></div>
              <button type="button" onClick={() => setViewingStudent(null)} aria-label="إغلاق" className="rounded-lg p-2 text-text-muted hover:bg-slate-100"><X className="h-4 w-4" /></button>
            </div>
            <dl className="grid grid-cols-1 gap-3 text-sm sm:grid-cols-2">
              <div><dt className="text-xs font-medium text-slate-600">الاسم</dt><dd className="mt-1 font-bold text-slate-950">{viewingStudent.name || '—'}</dd></div>
              <div><dt className="text-xs font-medium text-slate-600">البريد الإلكتروني</dt><dd className="mt-1 break-all font-medium text-slate-950">{viewingStudent.email || '—'}</dd></div>
              <div><dt className="text-xs font-medium text-slate-600">رقم الهاتف</dt><dd className="mt-1 font-medium text-slate-950" dir="ltr">{viewingStudent.phone || '—'}</dd></div>
              <div><dt className="text-xs font-medium text-slate-600">الصف</dt><dd className="mt-1 font-medium text-slate-950">{viewingStudent.grade ? `الصف ${viewingStudent.grade}` : 'غير محدد'}</dd></div>
              <div><dt className="text-xs font-medium text-slate-600">تاريخ إنشاء الحساب</dt><dd className="mt-1 font-medium text-slate-950">{viewingStudent.joinDate || '—'}</dd></div>
            </dl>
            <div className="mt-5 flex justify-start border-t border-border pt-4">
              <button type="button" onClick={() => { const student = viewingStudent; setViewingStudent(null); beginEdit(student); }} className="inline-flex items-center gap-2 rounded-lg bg-blue-600 px-4 py-2.5 font-bold text-white hover:bg-blue-700"><Pencil size={16} />تعديل بيانات الطالب</button>
            </div>
          </section>
        </div>
      )}

    </div>
  );
}

