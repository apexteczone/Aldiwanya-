import {safeAuthNext} from '../../utils/returnTo';
import { useState } from "react";
import { Link, Navigate, useNavigate, useSearchParams } from "react-router-dom";
import {
  ArrowLeft,
  LockKeyhole,
  LogIn,
  Mail,
  Phone,
  User,
  UserPlus,
} from "lucide-react";
import api from "../../services/api";
import usePlatform from "../../hooks/usePlatform";
import { errorMessage } from "../../utils/platform";
import {
  AuthNotice,
  Benefits,
  Hero,
  SocialButtons,
} from "../../components/common/PlatformUI";
export default function AccessPage({ register = false }) {
  const { login, profile, loading } = usePlatform(),
    navigate = useNavigate();
  const [params] = useSearchParams();
  const [values, setValues] = useState({
    fullName: "",
    email: "",
    phoneCountryCode: "+965",
    phone: "",
    identifier: "",
    password: "",
    confirmPassword: "",
    termsAccepted: false,
    rememberMe: true,
  });
  const [error, setError] = useState(""),
    [message, setMessage] = useState(""),
    [busy, setBusy] = useState(false),
    [verificationStep, setVerificationStep] = useState(false),
    [verificationCode, setVerificationCode] = useState("");
  const change = (e) =>
    setValues({
      ...values,
      [e.target.name]:
        e.target.type === "checkbox" ? e.target.checked : e.target.value,
    });
  const next = params.get("next");
  const destination = safeAuthNext(next);
  const nextQuery = next ? '?next='+encodeURIComponent(destination) : '';
  if (!loading && profile)
    return (
      <Navigate
        to={!next && profile.user.role === "Admin" ? "/admin/dashboard" : destination}
        replace
      />
    );
  async function submit(e) {
    e.preventDefault();
    setError("");
    setMessage("");
    if (register && !verificationStep && values.password !== values.confirmPassword) {
      setError("تأكيد كلمة المرور غير مطابق");
      return;
    }
    setBusy(true);
    try {
      if (register && !verificationStep) {
        await api.post("/auth/register", {
          fullName: values.fullName.trim(),
          email: values.email.trim(),
          phoneNumber: values.phoneCountryCode + values.phone,
          password: values.password,
          confirmPassword: values.confirmPassword,
          termsAccepted: values.termsAccepted,
        });
        setVerificationStep(true);
        setMessage("أرسلنا رمز تأكيد إلى بريدك الإلكتروني. أدخله لإكمال إنشاء الحساب.");
        return;
      }
      if (register) {
        await api.post("/auth/verify-email", {
          email: values.email.trim(),
          code: verificationCode,
        });
      }
      const result = await login({
        identifier: register ? values.email.trim() : values.identifier.trim(),
        password: values.password,
        rememberMe: values.rememberMe,
      });
      navigate(
        !next && result.user.role === "Admin" ? "/admin/dashboard" : destination,
        { replace: true },
      );
    } catch (e) {
      const apiError = e.response?.data?.error?.message;
      if (
        register &&
        !verificationStep &&
        e.response?.status === 429 &&
        apiError === "Please wait before requesting another verification code"
      ) {
        setVerificationStep(true);
        setMessage("رمز التأكيد أُرسل بالفعل. أدخل الرمز من بريدك الإلكتروني، ويمكنك طلب رمز جديد بعد دقيقة.");
        return;
      }
      setError(errorMessage(e));
    } finally {
      setBusy(false);
    }
  }
  async function resendVerificationCode() {
    setError("");
    setMessage("");
    setBusy(true);
    try {
      await api.post("/auth/register/resend-code", { email: values.email.trim() });
      setMessage("أرسلنا رمز تأكيد جديد إلى بريدك الإلكتروني.");
    } catch (e) {
      setError(errorMessage(e));
    } finally {
      setBusy(false);
    }
  }
  const field = (name, label, placeholder, Icon, type = "text", extra = {}) => (
    <label className="form-field">
      <span>{label}</span>
      <div className="input-wrap">
        <Icon size={18} />
        <input
          name={name}
          type={type}
          placeholder={placeholder}
          value={values[name]}
          onChange={change}
          required
          {...extra}
        />
      </div>
    </label>
  );
  return (
    <>
      <Hero
        title="مرحبًا بك في الديوانية"
        subtitle="رحلتك نحو التعلم تبدأ من هنا"
        compact
      />
      <section className="auth-section site-container">
        <div
          className={`auth-card ${register ? "register-card" : "login-card"}`}
        >
          <div className="auth-heading">
            {register ? <UserPlus size={42} /> : <LogIn size={46} />}
            <h2>{register ? "إنشاء حساب جديد" : "تسجيل الدخول"}</h2>
            <p>
              {register
                ? "انضم إلى الديوانية واستمتع بتجربة تعليمية مميزة"
                : "مرحبًا بعودتك مجددًا في الديوانية"}
            </p>
          </div>
          <form onSubmit={submit}>
            {register && verificationStep ? (
              <div className="email-verification-step">
                <p>أدخل رمز التأكيد المكوّن من 6 أرقام الذي أرسلناه إلى:</p>
                <strong dir="ltr">{values.email.trim()}</strong>
                <label className="form-field">
                  <span>رمز تأكيد البريد الإلكتروني</span>
                  <div className="input-wrap">
                    <Mail size={18} />
                    <input
                      name="verificationCode"
                      type="text"
                      inputMode="numeric"
                      autoComplete="one-time-code"
                      pattern="[0-9]{6}"
                      minLength={6}
                      maxLength={6}
                      placeholder="000000"
                      value={verificationCode}
                      onChange={(event) => setVerificationCode(event.target.value.replace(/\D/g, "").slice(0, 6))}
                      required
                      dir="ltr"
                    />
                  </div>
                </label>
                <button className="text-button" type="button" onClick={resendVerificationCode} disabled={busy}>
                  إعادة إرسال الرمز
                </button>
                <button className="text-button" type="button" onClick={() => { setVerificationStep(false); setVerificationCode(""); setError(""); setMessage(""); }}>
                  تغيير بيانات التسجيل
                </button>
              </div>
            ) : register ? (
              <>
                {field(
                  "fullName",
                  "الاسم الكامل",
                  "أدخل اسمك الكامل",
                  User,
                  "text",
                  { minLength: 3, maxLength: 100, autoComplete: "name" },
                )}
                {field(
                  "email",
                  "البريد الإلكتروني",
                  "أدخل بريدك الإلكتروني",
                  Mail,
                  "email",
                  { autoComplete: "email" },
                )}
                <label className="form-field">
                  <span>رقم الجوال</span>
                  <div className="input-wrap phone-input">
                    <Phone size={18} />
                    <select
                      name="phoneCountryCode"
                      aria-label="مفتاح الدولة"
                      value={values.phoneCountryCode}
                      onChange={change}
                      dir="ltr"
                    >
                      <option value="+965">🇰🇼 +965</option>
                      <option value="+20">🇪🇬 +20</option>
                      <option value="+966">🇸🇦 +966</option>
                      <option value="+971">🇦🇪 +971</option>
                      <option value="+974">🇶🇦 +974</option>
                      <option value="+973">🇧🇭 +973</option>
                      <option value="+968">🇴🇲 +968</option>
                      <option value="+962">🇯🇴 +962</option>
                    </select>
                    <input
                      name="phone"
                      aria-label="رقم الجوال"
                      type="tel"
                      inputMode="numeric"
                      placeholder="أدخل رقم الجوال"
                      value={values.phone}
                      onChange={change}
                      required
                      pattern="[0-9]{6,11}"
                      minLength={6}
                      maxLength={11}
                      autoComplete="tel-national"
                    />
                  </div>
                </label>
              </>
            ) : (
              field(
                "identifier",
                "البريد الإلكتروني أو رقم الجوال",
                "أدخل بريدك الإلكتروني أو رقم الجوال",
                Mail,
                "text",
                { autoComplete: "username" },
              )
            )}
            {field(
              "password",
              "كلمة المرور",
              "أدخل كلمة المرور",
              LockKeyhole,
              "password",
              {
                minLength: register ? 10 : 1,
                maxLength: 72,
                autoComplete: register ? "new-password" : "current-password",
              },
            )}
            {register &&
              field(
                "confirmPassword",
                "تأكيد كلمة المرور",
                "أعد إدخال كلمة المرور",
                LockKeyhole,
                "password",
                { minLength: 10, maxLength: 72, autoComplete: "new-password" },
              )}
            {register ? (
              <>
                <small>كلمة المرور لا تقل عن 10 أحرف.</small>
                <label className="checkbox-label">
                  <input
                    type="checkbox"
                    name="termsAccepted"
                    checked={values.termsAccepted}
                    onChange={change}
                    required
                  />
                  <span>
                    أوافق على <Link to="/terms">الشروط والأحكام</Link> و
                    <Link to="/privacy">سياسة الخصوصية</Link>
                  </span>
                </label>
              </>
            ) : (
              <div className="form-options">
                <label className="checkbox-label">
                  <input
                    type="checkbox"
                    name="rememberMe"
                    checked={values.rememberMe}
                    onChange={change}
                  />
                  تذكرني
                </label>
                <Link to="/forgot-password">نسيت كلمة المرور؟</Link>
              </div>
            )}
            {error && (
              <p className="form-error" role="alert">
                {error}
              </p>
            )}
            {message && <p className="form-success" role="status">{message}</p>}
            <button className="site-button full" disabled={busy}>
              {busy
                ? verificationStep ? "جاري التحقق…" : "جاري الإرسال…"
                : register
                  ? verificationStep ? "تأكيد البريد وإنشاء الحساب" : "إرسال رمز التأكيد"
                  : "تسجيل الدخول"}
              <ArrowLeft size={18} />
            </button>
          </form>
          {!verificationStep && <SocialButtons />}
          {register ? (
            <>
              <AuthNotice />
              <p className="auth-switch">
                عندك حساب بالفعل؟ <Link to={"/login"+nextQuery}>تسجيل الدخول</Link>
              </p>
            </>
          ) : (
            <div className="login-bottom">
              <Link className="site-button outline" to={"/register"+nextQuery}>
                <UserPlus size={17} />
                إنشاء حساب جديد
              </Link>
            </div>
          )}
        </div>
      </section>
      <Benefits dark />
    </>
  );
}
