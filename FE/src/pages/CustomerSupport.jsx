import { useEffect, useRef, useState } from "react";
import { useNavigate, useLocation, useSearchParams } from "react-router-dom";
import { FileText, ShieldCheck, X } from "lucide-react";
import SupportTicketDetail from "../components/SupportTicketDetail";
import { useSupport } from "../hooks/useSupport";
import { useAuth } from "../hooks/useAuth";
import { useLanguage } from "../context/LanguageContext";
import SupportDropdown from "../components/SupportDropdown";
import { SUPPORT_CATEGORIES } from "../data/supportCategories";
import Header from "../components/Header";
import Footer from "../components/Footer";
import PageBackground from "../components/PageBackground";
import MediaUpload from "../components/MediaUpload";
import { LEGAL_DOCS, LEGAL_DOC_IDS, LegalPolicyContent } from "../components/LegalPolicyModal";

function CustomerSupport() {
  const navigate = useNavigate();
  const location = useLocation();
  const [searchParams, setSearchParams] = useSearchParams();
  const legalSectionRef = useRef(null);
  const { user } = useAuth();
  const { t, lang, translateStatus } = useLanguage();
  const isVi = lang === "vi";
  const [detailTicketId, setDetailTicketId] = useState(null);

  const rawTopic = (searchParams.get("topic") || "").toLowerCase();
  const activeLegalTopic = LEGAL_DOCS[rawTopic] ? rawTopic : null;

  const openLegalTopic = (topicId) => {
    const next = new URLSearchParams(searchParams);
    next.set("topic", topicId);
    setSearchParams(next);
  };

  const closeLegalTopic = () => {
    const next = new URLSearchParams(searchParams);
    next.delete("topic");
    setSearchParams(next, { replace: true });
  };

  const {
    ticketTabs,
    activeTicketTab,
    setActiveTicketTab,
    priority,
    setPriority,
    allowMasterKey,
    setAllowMasterKey,
    filteredTickets,
    facilityName,
    activeRentals,
    rentalsLoading,
    selectedUnitCode,
    setSelectedUnitCode,
    category,
    setCategory,
    description,
    setDescription,
    attachments,
    addAttachment,
    removeAttachment,
    submitSuccess,
    submitError,
    submitting,
    ticketsLoading,
    ticketsError,
    addTicket,
    updateTicket,
  } = useSupport();

  
  useEffect(() => {
    if (location.state?.agreementId) {
      setSelectedUnitCode(String(location.state.agreementId));
    }
  }, [location.state, setSelectedUnitCode]);

  useEffect(() => {
    if (activeLegalTopic && legalSectionRef.current) {
      legalSectionRef.current.scrollIntoView({ behavior: "smooth", block: "start" });
    }
  }, [activeLegalTopic]);

  const handleSubmit = (e) => {
    e.preventDefault();
    void addTicket();
  };

  return (
    <div className="relative flex min-h-screen flex-col text-[#0b1c30]">
      <PageBackground />
      <Header active="support" />

      <main className="mx-auto w-full max-w-[1280px] flex-1 px-4 py-6 lg:px-6">
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl bg-[#0b1c30] px-6 py-5 text-white shadow-sm dark:border dark:border-zinc-800 dark:bg-zinc-900">
          <div>
            <div className="flex items-center gap-2 text-xs font-semibold text-[#8f9cbd] dark:text-zinc-400">
              <span className="material-symbols-outlined text-[15px] text-blue-300 dark:text-blue-400">support_agent</span>
              {facilityName || t("nav.support", "Support")}
            </div>
            <h1 className="mt-1 text-2xl font-black tracking-tight">{t("support.title", "Support Tickets")}</h1>
            <p className="mt-0.5 text-xs text-[#b8c6e0]">{t("support.subtitle", "Submit maintenance or assistance requests")}</p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => openLegalTopic(LEGAL_DOC_IDS.TERMS)}
              className={`inline-flex items-center gap-1.5 rounded-xl border px-3 py-2 text-xs font-semibold transition cursor-pointer ${
                activeLegalTopic === LEGAL_DOC_IDS.TERMS
                  ? "border-white bg-white text-zinc-950"
                  : "border-white/20 bg-white/10 text-white hover:bg-white/20"
              }`}
            >
              <FileText className="h-3.5 w-3.5" aria-hidden="true" />
              <span>{t("auth.terms_service", isVi ? "Điều khoản dịch vụ" : "Terms of Service")}</span>
            </button>
            <button
              type="button"
              onClick={() => openLegalTopic(LEGAL_DOC_IDS.PRIVACY)}
              className={`inline-flex items-center gap-1.5 rounded-xl border px-3 py-2 text-xs font-semibold transition cursor-pointer ${
                activeLegalTopic === LEGAL_DOC_IDS.PRIVACY
                  ? "border-white bg-white text-zinc-950"
                  : "border-white/20 bg-white/10 text-white hover:bg-white/20"
              }`}
            >
              <ShieldCheck className="h-3.5 w-3.5" aria-hidden="true" />
              <span>{t("auth.privacy_policy", isVi ? "Chính sách bảo mật" : "Privacy Policy")}</span>
            </button>
          </div>
        </div>

        {activeLegalTopic && (
          <section
            ref={legalSectionRef}
            aria-label={isVi ? "Điều khoản và chính sách" : "Terms and policies"}
            className="mt-5 rounded-2xl border border-zinc-200 bg-white p-5 sm:p-6 shadow-sm dark:border-zinc-800 dark:bg-zinc-900"
          >
            <div className="mb-3 flex items-center justify-between gap-2">
              <span className="text-[11px] font-bold uppercase tracking-wider text-zinc-500 dark:text-zinc-400">
                Three Knight · {isVi ? "Pháp lý & Chính sách khách hàng" : "Legal & Customer Policies"}
              </span>
              <button
                type="button"
                onClick={closeLegalTopic}
                aria-label={isVi ? "Đóng phần điều khoản" : "Close legal section"}
                className="inline-flex items-center gap-1 rounded-lg border border-zinc-200 bg-zinc-50 px-2.5 py-1 text-xs font-semibold text-zinc-600 transition hover:bg-zinc-100 hover:text-zinc-950 dark:border-zinc-800 dark:bg-zinc-800 dark:text-zinc-300 dark:hover:text-white cursor-pointer"
              >
                <X className="h-3.5 w-3.5" aria-hidden="true" />
                <span>{isVi ? "Đóng" : "Close"}</span>
              </button>
            </div>
            <LegalPolicyContent
              activeDocId={activeLegalTopic}
              docIds={[
                LEGAL_DOC_IDS.TERMS,
                LEGAL_DOC_IDS.PRIVACY,
                LEGAL_DOC_IDS.RENTAL_TERMS,
                LEGAL_DOC_IDS.PIN_GUIDE,
              ]}
              onSelectDoc={openLegalTopic}
            />
          </section>
        )}

        {!user && (
          <div className="mt-4 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-blue-200 bg-blue-50 p-4 text-xs font-semibold text-blue-900">
            <div className="flex items-center gap-2">
              <span className="material-symbols-outlined text-[18px] text-zinc-900 dark:text-zinc-100">info</span>
              <span>{t("auth.sign_in", "Sign In")}</span>
            </div>
            <button
              type="button"
              onClick={() => navigate("/login", { state: { from: { pathname: "/support" } } })}
              className="rounded-lg bg-zinc-900 text-white px-3.5 py-1.5 font-bold text-white shadow-xs hover:bg-zinc-800 transition"
            >
              {t("auth.sign_in", "Sign In")}
            </button>
          </div>
        )}

        <section id="request-form" className="mt-6 grid grid-cols-1 gap-6 lg:grid-cols-2">
          <div className="rounded-2xl border border-[#dfe7f5] bg-white p-5 sm:p-6 shadow-sm">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#f0f4fc] pb-3">
              <div className="flex items-center gap-2">
                <span className="material-symbols-outlined text-[20px] text-zinc-900 dark:text-zinc-100">add_task</span>
                <h2 className="text-base font-bold text-[#0b1c30]">{t("support.create_new_ticket", "New Request")}</h2>
              </div>
              {user && (
                <button
                  type="button"
                  onClick={() => navigate("/compensation-claims")}
                  className="inline-flex items-center gap-1 rounded-lg border border-amber-300 bg-amber-50 px-2.5 py-1 text-[11px] font-bold text-amber-900 hover:bg-amber-100 dark:border-amber-700/60 dark:bg-amber-950/40 dark:text-amber-200 dark:hover:bg-amber-900/50 cursor-pointer"
                >
                  <span className="material-symbols-outlined text-[14px]">gavel</span>
                  Yêu cầu bồi thường hàng hóa
                </button>
              )}
            </div>

            {submitSuccess && (
              <div className="mt-3 flex items-center gap-2 rounded-xl border border-[#bbf7d0] bg-[#f0fdf4] p-3 text-xs font-medium text-[#166534]">
                <span className="material-symbols-outlined text-[18px]">check_circle</span>
                {t("support.ticket_created", "Ticket submitted successfully")}
              </div>
            )}

            {submitError && (
              <div className="mt-3 flex items-center gap-2 rounded-xl border border-[#fecdca] bg-[#fff1f1] p-3 text-xs font-medium text-[#b3261e]">
                <span className="material-symbols-outlined text-[18px]">error</span>
                {submitError}
              </div>
            )}

            <form className="mt-4 space-y-3.5" onSubmit={handleSubmit}>
              <fieldset disabled={submitting} className="space-y-3">
                <div>
                  <SupportDropdown
                    label={t("common.unit", "Storage Unit")}
                    icon="warehouse"
                    disabled={rentalsLoading || activeRentals.length === 0}
                    value={selectedUnitCode}
                    onChange={setSelectedUnitCode}
                    placeholder={rentalsLoading ? t("common.loading", "Loading...") : t("common.no_data", "No unit")}
                    options={activeRentals.map((unit) => ({
                      value: String(unit.agreementId),
                      label: `${t("common.unit", "Unit")} ${unit.unitCode} · ${unit.facilityName}`,
                    }))}
                  />
                </div>

                <div>
                  <SupportDropdown
                    label={t("support.category", "Category")}
                    icon="category"
                    value={category}
                    onChange={setCategory}
                    options={SUPPORT_CATEGORIES.map((item) => ({ value: item.value, label: t("support.cat_" + item.value, item.label) }))}
                  />
                </div>

                <div>
                  <label className="mb-1 block text-[11px] font-semibold text-slate-700">{t("support.priority", "Priority")}</label>
                  <div className="flex gap-2 text-xs">
                    <label className="flex flex-1 cursor-pointer items-center gap-1.5 rounded-xl border border-[#dfe7f5] bg-[#f8faff] p-2.5 transition hover:bg-white">
                      <input
                        type="radio"
                        name="priority"
                        checked={priority === "normal"}
                        onChange={() => setPriority("normal")}
                        className="h-3.5 w-3.5 accent-[#1d5fe5]"
                      />
                      <span className="font-semibold text-[#0b1c30]">{t("status.normal", "Normal")}</span>
                    </label>
                    <label className="flex flex-1 cursor-pointer items-center gap-1.5 rounded-xl border border-[#dfe7f5] bg-[#f8faff] p-2.5 transition hover:bg-white">
                      <input
                        type="radio"
                        name="priority"
                        checked={priority === "urgent"}
                        onChange={() => setPriority("urgent")}
                        className="h-3.5 w-3.5 accent-[#c0362c]"
                      />
                      <span className="font-semibold text-[#c0362c]">{t("status.urgent", "Urgent")}</span>
                    </label>
                  </div>
                </div>

                <div>
                  <label className="mb-1 block text-[11px] font-semibold text-slate-700">{t("common.details", "Details")}</label>
                  <textarea
                    required
                    rows={3}
                    value={description}
                    onChange={(e) => setDescription(e.target.value)}
                    placeholder={t("support.description", "Describe your request...")}
                    className="w-full rounded-xl border border-[#dfe7f5] bg-[#f8faff] px-3 py-2 text-xs outline-none transition focus:border-zinc-900 dark:border-zinc-100 focus:bg-white"
                  />
                </div>

                <div>
                  <label className="mb-1 block text-[11px] font-semibold text-slate-700">{t("support.attachment", "Attachments")}</label>
                  <MediaUpload label={t("common.upload", "Upload")} accept="image/*" multiple dropzone disabled={submitting} onUploaded={addAttachment} />
                  {attachments.length > 0 && (
                    <ul className="mt-2 w-full space-y-1.5 text-left text-xs">
                      {attachments.map((file) => (
                        <li key={file.url} className="flex items-center justify-between gap-2 rounded-xl bg-[#f8faff] border border-[#eef1f8] p-2">
                          <a href={file.url} target="_blank" rel="noreferrer" className="min-w-0 truncate text-zinc-900 dark:text-zinc-100 underline font-medium text-xs">
                            {file.originalName || file.fileName}
                          </a>
                          <button type="button" onClick={() => removeAttachment(file.url)} className="text-red-600 font-semibold text-[11px] hover:underline">
                            {t("common.delete", "Remove")}
                          </button>
                        </li>
                      ))}
                    </ul>
                  )}
                </div>

                <label className="flex items-center gap-2 text-xs text-[#3a475a] cursor-pointer pt-1">
                  <input
                    type="checkbox"
                    checked={allowMasterKey}
                    onChange={() => setAllowMasterKey((v) => !v)}
                    className="h-4 w-4 rounded accent-[#1d5fe5]"
                  />
                  <span>{t("access.share_access", "Allow staff master key inspection if absent")}</span>
                </label>

                <button
                  type="submit"
                  disabled={submitting || rentalsLoading || ticketsLoading || activeRentals.length === 0}
                  className="mt-2 inline-flex h-10 w-full items-center justify-center gap-2 rounded-xl bg-zinc-900 text-white text-xs font-bold text-white transition hover:bg-[#154ec1] disabled:opacity-50 shadow-sm"
                >
                  <span className="material-symbols-outlined text-[16px]">send</span>
                  {submitting ? t("common.loading", "Submitting...") : t("support.submit_ticket", "Submit Request")}
                </button>
              </fieldset>
            </form>
          </div>

          <div className="rounded-2xl border border-[#dfe7f5] bg-white p-5 sm:p-6 shadow-sm">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#f0f4fc] pb-3">
              <div className="flex items-center gap-2">
                <span className="material-symbols-outlined text-[20px] text-zinc-900 dark:text-zinc-100">list_alt</span>
                <h2 className="text-base font-bold text-[#0b1c30]">{t("support.my_tickets", "My Tickets")}</h2>
              </div>

              <div className="inline-flex rounded-xl bg-[#f0f4fc] p-1 border border-[#e2eaf8] dark:border-zinc-700 dark:bg-zinc-800/90">
                {ticketTabs.map((tab) => (
                  <button
                    key={tab.id}
                    onClick={() => setActiveTicketTab(tab.id)}
                    className={`rounded-lg px-2.5 py-1 text-[11px] font-semibold transition cursor-pointer ${
                      activeTicketTab === tab.id
                        ? "bg-[#0b1c30] text-white shadow-xs dark:bg-zinc-100 dark:text-zinc-900"
                        : "text-[#58657a] hover:text-[#0b1c30] dark:text-zinc-400 dark:hover:text-zinc-100"
                    }`}
                  >
                    {tab.label}
                  </button>
                ))}
              </div>
            </div>

            <div className="mt-4 space-y-2.5">
              {ticketsError && (
                <p role="alert" className="text-xs text-red-600 font-semibold">{ticketsError}</p>
              )}
              {ticketsLoading ? (
                <div className="flex items-center justify-center gap-2 py-10 text-xs text-[#58657a]">
                  <span className="material-symbols-outlined animate-spin text-[18px] text-zinc-900 dark:text-zinc-100">progress_activity</span>
                  {t("common.loading", "Loading...")}
                </div>
              ) : ticketsError && filteredTickets.length === 0 ? null : filteredTickets.length === 0 ? (
                <div className="flex flex-col items-center justify-center rounded-2xl border-2 border-dashed border-[#dfe7f5] bg-[#f8faff] py-12 px-6 text-center">
                  <span className="material-symbols-outlined text-[32px] text-[#8996a9]">support_agent</span>
                  <div className="mt-2 text-xs font-semibold text-slate-600">{t("common.no_data", "No tickets found")}</div>
                </div>
              ) : (
                filteredTickets.map((ticket) => (
                  <div
                    key={ticket.id}
                    className="flex items-center justify-between gap-3 rounded-xl border border-[#eef1f8] bg-[#f8faff] p-3 text-xs transition hover:border-[#b9ccf0] hover:bg-white hover:shadow-xs"
                  >
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center gap-2">
                        <span className="text-xs font-bold text-zinc-900 dark:text-zinc-100 shrink-0">{ticket.ticketNo}</span>
                        <span
                          className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[10px] font-bold shrink-0 ${
                            ticket.status === "pending"
                              ? "bg-[#fffcf5] text-[#b54708] border border-[#fedf89] dark:border-amber-800/60 dark:bg-amber-950/50 dark:text-amber-300"
                              : ticket.status === "assigned"
                              ? "bg-[#0b1c30] text-white dark:border dark:border-blue-800/60 dark:bg-blue-950/60 dark:text-blue-200"
                              : "bg-[#ecfdf3] text-[#027a48] border border-[#abefc6] dark:border-emerald-800/60 dark:bg-emerald-950/50 dark:text-emerald-300"
                          }`}
                        >
                          <span
                            className={`h-1.5 w-1.5 rounded-full ${
                              ticket.status === "pending"
                                ? "bg-[#f79009] animate-pulse"
                                : ticket.status === "assigned"
                                ? "bg-white dark:bg-blue-400"
                                : "bg-[#12b76a]"
                            }`}
                          />
                          {translateStatus(ticket.status || ticket.statusLabel)}
                        </span>
                      </div>
                      <p className="mt-1 truncate font-medium text-slate-800">{ticket.title}</p>
                      <div className="mt-0.5 text-[10px] text-[#8996a9]">{ticket.time}</div>
                    </div>

                    <button
                      type="button"
                      onClick={() => setDetailTicketId(ticket.id)}
                      className="inline-flex h-8 shrink-0 items-center justify-center gap-1 rounded-xl border border-[#dfe7f5] bg-white px-3 text-xs font-semibold text-zinc-900 shadow-xs transition hover:bg-[#f0f5ff] hover:border-[#b9ccf0] dark:border-zinc-700 dark:bg-zinc-800 dark:text-zinc-100 dark:hover:bg-zinc-700 cursor-pointer"
                    >
                      <span className="material-symbols-outlined text-[15px]">visibility</span>
                      {t("common.details", "Details")}
                    </button>
                  </div>
                ))
              )}
            </div>
          </div>
        </section>
      </main>

      {detailTicketId != null && (
        <SupportTicketDetail
          key={detailTicketId}
          ticketId={detailTicketId}
          onClose={() => setDetailTicketId(null)}
          onTicketUpdated={updateTicket}
        />
      )}
      <Footer />
    </div>
  );
}

export default CustomerSupport;
