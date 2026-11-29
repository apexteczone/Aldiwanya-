import usePlatform from "../../hooks/usePlatform";

export default function GlobalWhatsAppButton() {
  const { settings } = usePlatform();
  const whatsappHref = settings?.general?.whatsappUrl?.trim() || "";

  return (
    <a
      className="global-whatsapp"
      href={whatsappHref || "/contact"}
      target={whatsappHref ? "_blank" : undefined}
      rel={whatsappHref ? "noopener noreferrer" : undefined}
      aria-label={whatsappHref ? "تواصل مع الديوانية عبر واتساب" : "رابط واتساب غير مضبوط؛ تواصل معنا"}
      title={whatsappHref ? "تواصل واتساب" : "رابط واتساب غير مضبوط — تواصل معنا"}
    >
      <svg viewBox="0 0 32 32" aria-hidden="true">
        <path
          fill="currentColor"
          d="M16.02 3.2A12.72 12.72 0 0 0 5.09 22.42L3.4 28.6l6.33-1.66a12.73 12.73 0 1 0 6.29-23.74Zm0 23.27c-1.93 0-3.82-.52-5.48-1.51l-.39-.23-3.76.98 1-3.66-.25-.39a10.48 10.48 0 1 1 8.88 4.81Zm5.75-7.86c-.31-.16-1.84-.91-2.13-1.01-.29-.11-.5-.16-.71.15-.21.31-.81 1.01-.99 1.22-.18.21-.36.23-.67.08-.31-.16-1.3-.48-2.47-1.53-.91-.81-1.53-1.82-1.71-2.13-.18-.31-.02-.48.14-.63.14-.14.31-.36.47-.54.16-.18.21-.31.31-.52.1-.21.05-.39-.03-.55-.08-.16-.71-1.71-.97-2.34-.26-.61-.52-.53-.71-.54h-.6c-.21 0-.55.08-.84.39-.29.31-1.1 1.07-1.1 2.6 0 1.53 1.12 3 1.28 3.21.16.21 2.2 3.36 5.32 4.71.74.32 1.32.52 1.77.67.74.23 1.41.2 1.94.12.59-.09 1.84-.75 2.1-1.48.26-.73.26-1.36.18-1.48-.08-.13-.29-.21-.6-.37Z"
        />
      </svg>
    </a>
  );
}
