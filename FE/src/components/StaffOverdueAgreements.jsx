import { useLanguage } from "../context/LanguageContext";
import { useEffect, useRef, useState } from "react";
import staffAgreementService from "../api/staffAgreementService";
import StaffLockAccess from "./StaffLockAccess";
import { useAuth } from "../context/AuthContext";

function overdueDays(endDate) {
  if (!endDate) return null;
  const end = new Date(`${endDate}T00:00:00`);
  if (Number.isNaN(end.getTime())) return null;
  return Math.max(0, Math.floor((Date.now() - end.getTime()) / 86400000));
}

export default function StaffOverdueAgreements({ initialFacilityId = "" }) {
  const { t, lang, formatCurrency } = useLanguage();
  const isVi = lang === "vi";
  const tr = (vi, en) => (isVi ? vi : en);
  const formatMoney = (value) => (value == null ? "—" : formatCurrency(value));
  const { user } = useAuth();
  const effectiveFacilityId = String(initialFacilityId || user?.facilityId || "");
  const [agreements, setAgreements] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const requestId = useRef(0);

  async function load(id = effectiveFacilityId) {
    const currentRequest = ++requestId.current;
    setLoading(true);
    setError("");
    try {
      const data = await staffAgreementService.getOverdueAgreements(id);
      if (currentRequest === requestId.current) setAgreements(data);
    } catch (err) {
      if (currentRequest === requestId.current) setError(err.message || tr("Không thể tải danh sách hợp đồng quá hạn.", "Unable to load overdue agreements."));
    } finally {
      if (currentRequest === requestId.current) setLoading(false);
    }
  }

  useEffect(() => {
    load(effectiveFacilityId);
    return () => { requestId.current++; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [effectiveFacilityId]);

  return (
    <section className="mt-5 rounded-2xl border border-[#dfe7f5] bg-white p-4 shadow-[0_10px_26px_rgba(15,23,42,0.03)]">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 pb-3">
        <div className="flex items-center gap-2">
          <h2 className="text-sm font-bold text-slate-900">{t("nav.overdue", "Công nợ quá hạn")}</h2>
          {!loading && (
            <span className="whitespace-nowrap rounded-full bg-red-100 px-2 py-0.5 text-xs font-bold text-red-700">
              {agreements.length} {tr("hợp đồng", "cases")}
            </span>
          )}
        </div>
        <button
          type="button"
          onClick={() => load(effectiveFacilityId)}
          disabled={loading}
          className="whitespace-nowrap rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50 transition disabled:opacity-50"
        >
          {loading ? tr("Đang tải...", "Refreshing...") : tr("Làm mới", "Refresh")}
        </button>
      </div>

      {loading && <p role="status" className="mt-3 text-xs text-slate-400">{t("common.loading", "Đang tải...")}</p>}
      {error && <p role="alert" className="mt-3 rounded-lg bg-red-50 p-3 text-xs text-red-700">{t(error, error)}</p>}
      {!loading && !error && agreements.length === 0 && (
        <p className="mt-4 rounded-xl border border-dashed p-6 text-center text-xs text-[#8996a9]">
          {t("common.no_data", "Không có dữ liệu")}
        </p>
      )}
      {!loading && !error && agreements.length > 0 && (
        <div className="mt-4 grid gap-3 md:grid-cols-2 xl:grid-cols-3">
          {agreements.map((agreement) => {
            const days = overdueDays(agreement.endDate);
            return (
              <article key={agreement.agreementId} className="rounded-xl border border-red-200 bg-red-50/50 p-3 text-xs">
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <div>
                    <h3 className="font-bold">{agreement.agreementNo || `${tr("Hợp đồng", "Agreement")} #${agreement.agreementId}`}</h3>
                    <p className="text-[11px] text-[#58657a]">{tr("Ô kho", "Unit")} {agreement.unitCode || agreement.storageUnitId}</p>
                  </div>
                  <span className="whitespace-nowrap rounded-full bg-red-100 px-2 py-0.5 text-[11px] font-bold text-red-700">
                    {days == null ? tr("Quá hạn", "Overdue") : tr(`${days} ngày`, `${days}d`)}
                  </span>
                </div>
                <div className="mt-2.5 grid grid-cols-2 gap-x-2 gap-y-1 text-xs">
                  <span className="font-semibold text-slate-800 truncate">{agreement.customerName || agreement.customerId}</span>
                  <span className="text-right text-slate-500">{agreement.customerPhone || "—"}</span>
                  <span className="text-slate-500">{tr("Hết hạn:", "End:")} {agreement.endDate || "—"}</span>
                  <span className="text-right font-bold text-red-700">{formatMoney(agreement.outstandingBalance)}</span>
                </div>
                {days > 1 && !["locked", "suspended", "revoked"].includes(String(agreement.credentialStatus).toLowerCase()) && (
                  <StaffLockAccess agreementId={agreement.agreementId} onLocked={() => load(effectiveFacilityId)} />
                )}
                {days != null && days <= 1 && (
                  <p className="mt-2 border-t border-red-200/50 pt-2 text-[11px] text-[#58657a]">{t("staff.lock_eligible", "Khóa kho sau quá hạn 1 ngày.")}</p>
                )}
              </article>
            );
          })}
        </div>
      )}
    </section>
  );
}
