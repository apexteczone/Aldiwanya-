import { useState } from "react";
import { useSearchParams } from "react-router-dom";
import { FileText, Search, ShieldCheck } from "lucide-react";
import useResource from "../../hooks/useResource";
import {
  Empty,
  Hero,
  Pagination,
  PdfCard,
  ResourceState,
} from "../../components/common/PlatformUI";
const pdfTypes = ["مذكرة", "أوراق عمل", "مراجعة", "امتحانات", "ملخص"];
const normalizePdfType = (value = "") => {
  const normalized = String(value ?? "").trim().toLowerCase();
  if (["exam", "exams", "امتحان", "امتحانات", "اختبار", "اختبارات"].includes(normalized)) return "امتحانات";
  if (["ملخصات", "ملخص"].includes(normalized)) return "ملخص";
  if (["ورقة عمل", "أوراق عمل", "اوراق عمل"].includes(normalized)) return "أوراق عمل";
  return normalized;
};
export default function LibraryPage() {
  const [searchParams] = useSearchParams();
  const [selectedType, setSelectedType] = useState(
    normalizePdfType(searchParams.get("type") || searchParams.get("category") || ""),
  );
  const resource = useResource("/library/pdfs"),
    gradesResource = useResource("/grades"),
    [query, setQuery] = useState(""),
    [sort, setSort] = useState("newest"),
    [gradeId, setGradeId] = useState(searchParams.get("grade") || ""),
    [page, setPage] = useState(1);
  const pdfs = resource.data || [], grades = gradesResource.data || [];
  const filtered = pdfs
    .filter(
      (p) =>
        (!selectedType || normalizePdfType(p.type) === selectedType) &&
        (!gradeId || String(p.course?.grade?._id || p.course?.grade || "") === gradeId) &&
        `${p.title} ${p.description} ${p.type || ""} ${p.course?.title || ""}`
          .toLowerCase()
          .includes(query.toLowerCase()),
    )
    .sort((a, b) =>
      sort === "title"
        ? a.title.localeCompare(b.title, "ar")
        : new Date(b.createdAt) - new Date(a.createdAt),
    );
  const pages = Math.ceil(filtered.length / 9),
    current = Math.min(page, pages || 1);
  return (
    <>
      <Hero
        title="المكتبة المجانية"
        subtitle="ملفات PDF تعليمية مجانية متاحة للجميع"
        compact
      />
      <section className="site-container section">
        <div className="library-layout">
          <aside>
            <div className="quote-card">
              <BookQuote />
            </div>
            <div className="soft-panel">
              <ShieldCheck size={38} />
              <h3>المعرفة للجميع</h3>
              <p>كل المذكرات مجانية ومتاحة للجميع.</p>
            </div>
          </aside>
          <div>
            <div className="catalog-toolbar">
              <select
                aria-label="تصفية حسب نوع الملف"
                value={selectedType}
                onChange={(e) => { setSelectedType(e.target.value); setPage(1); }}
              >
                <option value="">كل أنواع الملفات</option>
                {pdfTypes.map((type) => <option key={type} value={normalizePdfType(type)}>{type}</option>)}
              </select>
              <select aria-label="تصفية حسب الصف" value={gradeId} onChange={(e) => { setGradeId(e.target.value); setPage(1); }}>
                <option value="">كل الصفوف</option>
                {grades.map((grade) => <option key={grade._id} value={grade._id}>{grade.name}</option>)}
              </select>
              <div className="input-wrap">
                <Search size={19} />
                <input
                  aria-label="ابحث عن ملف PDF"
                  placeholder="ابحث عن ملف PDF أو موضوع..."
                  value={query}
                  onChange={(e) => {
                    setQuery(e.target.value);
                    setPage(1);
                  }}
                />
              </div>
              <select
                aria-label="ترتيب الملفات"
                value={sort}
                onChange={(e) => {
                  setSort(e.target.value);
                  setPage(1);
                }}
              >
                <option value="newest">الأحدث أولًا</option>
                <option value="title">حسب الاسم</option>
              </select>
            </div>
            <ResourceState resource={resource}>
              {filtered.length ? (
                <div className="card-grid">
                  {filtered.slice((current - 1) * 9, current * 9).map((p) => (
                    <PdfCard key={p._id} pdf={p} />
                  ))}
                </div>
              ) : (
                <Empty icon={FileText}>
                  {selectedType === "امتحانات" && !query
                    ? "لا توجد اختبارات منشورة بعد."
                    : pdfs.length
                      ? "لا توجد ملفات تطابق البحث."
                      : "لا توجد مذكرات منشورة بعد."}
                </Empty>
              )}
            </ResourceState>
            <Pagination page={current} total={pages} onChange={setPage} />
          </div>
        </div>
      </section>
    </>
  );
}
function BookQuote() {
  return (
    <>
      <img
        className="quote-books"
        src="/learning-books.png"
        alt=""
        loading="lazy"
      />
      <h2>
        المعرفة .. هي
        <br />
        أجمل استثمار
      </h2>
      <p>الديوانية — منصة تعليمية</p>
    </>
  );
}
