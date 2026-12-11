import SelectDropdown from "@/components/ui/select-dropdown";
import { useLanguage } from "../context/LanguageContext";
import { useRef, useState } from "react";
import staffFacilityService from "../api/staffFacilityService";

const PRIORITIES = ["low", "normal", "high", "urgent"];

export default function StaffMaintenanceOrder({
 unitId, onCreated }) {
  const [open, setOpen] = useState(false);
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [priority, setPriority] = useState("normal");
  const [blocksBooking, setBlocksBooking] = useState(true);
  const [estimatedCost, setEstimatedCost] = useState("0");
  const { t, lang, translateStatus } = useLanguage();
  const isVi = lang === "vi";
  const tr = (vi, en) => (isVi ? vi : en);
  const priorityLabel = (p) => {
    switch (p) {
      case "low": return tr("Thấp", "Low");
      case "normal": return tr("Bình thường", "Normal");
      case "high": return tr("Cao", "High");
      case "urgent": return tr("Khẩn cấp", "Urgent");
      default: return p;
    }
  };
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [created, setCreated] = useState(null);
  const lock = useRef(false);

  async function submit(event) {
    event.preventDefault();
    const cost = Number(estimatedCost);
    if (!Number.isFinite(cost) || cost < 0) {
      setError(tr("Chi phí dự kiến phải lớn hơn hoặc bằng 0.", "Estimated cost must be zero or greater."));
      return;
    }
    if (lock.current) return;
    lock.current = true;
    setLoading(true);
    setError("");
    try {
      const result = await staffFacilityService.createMaintenanceOrder(unitId, {
        title: title.trim(),
        description: description.trim(),
        priority,
        blocksBooking,
        estimatedCost: cost,
      });
      setCreated(result);
      await onCreated?.();
    } catch (err) {
      setError(err.message || tr("Không thể tạo lệnh bảo trì.", "Unable to create the maintenance order."));
    } finally {
      lock.current = false;
      setLoading(false);
    }
  }

  if (created) return <p role="status" className="mt-3 rounded-lg bg-green-100 p-2 text-xs font-semibold text-green-800">{tr(`Đã tạo lệnh bảo trì ${created.workOrderNo || `#${created.id}`} (${translateStatus ? translateStatus(created.status) : created.status}).`, `Maintenance order ${created.workOrderNo || `#${created.id}`} created (${translateStatus ? translateStatus(created.status) : created.status}).`)}</p>;

  return <div className="mt-3 border-t border-current/15 pt-3 text-xs">
    <button type="button" onClick={() => setOpen((value) => !value)} className={`inline-flex items-center gap-1.5 whitespace-nowrap rounded-lg px-3 py-2 font-bold transition ${open ? "border border-[#dfe7f5] bg-white text-[#58657a]" : "bg-[#b42318] text-white hover:bg-[#8f1d13]"}`}><span className="material-symbols-outlined text-[15px]">{open ? "close" : "add"}</span>{open ? tr("Đóng biểu mẫu", "Close form") : tr("Tạo lệnh bảo trì", "Create order")}</button>
    {open && <form onSubmit={submit} className="mt-3 space-y-2">
      <label className="block font-semibold">{t("table.title", tr("Tiêu đề", "Title"))}<input required maxLength="255" value={title} onChange={(event) => setTitle(event.target.value)} className="mt-1 block w-full rounded-lg border border-[#dfe7f5] bg-white p-2 text-[#0b1c30]" /></label>
      <label className="block font-semibold">{t("table.description", tr("Mô tả", "Description"))}<textarea required rows="3" value={description} onChange={(event) => setDescription(event.target.value)} className="mt-1 block w-full rounded-lg border border-[#dfe7f5] bg-white p-2 text-[#0b1c30]" /></label>
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
        <label className="font-semibold">{t("table.priority", tr("Mức ưu tiên", "Priority"))}<SelectDropdown value={priority} onChange={(event) => setPriority(event.target.value)} className="mt-1 block w-full rounded-lg border border-[#dfe7f5] bg-white p-2 text-[#0b1c30]">{PRIORITIES.map((value) => <option key={value} value={value}>{priorityLabel(value)}</option>)}</SelectDropdown></label>
        <label className="font-semibold">{tr("Chi phí dự kiến", "Estimated cost")}<input type="number" min="0" step="1000" required value={estimatedCost} onChange={(event) => setEstimatedCost(event.target.value)} className="mt-1 block w-full rounded-lg border border-[#dfe7f5] bg-white p-2 text-[#0b1c30]" /></label>
      </div>
      <label className="flex items-center gap-2 font-semibold"><input type="checkbox" checked={blocksBooking} onChange={(event) => setBlocksBooking(event.target.checked)} /> {tr("Chặn đặt chỗ mới cho ô kho này", "Block new bookings for this unit")}</label>
      {error && <p role="alert" className="rounded-lg bg-red-100 p-2 text-red-700">{error}</p>}
      <button disabled={loading} className="whitespace-nowrap rounded-lg bg-[#b42318] px-3 py-2 font-bold text-white disabled:opacity-50">{loading ? tr("Đang tạo...", "Creating...") : tr("Tạo lệnh bảo trì", "Create order")}</button>
    </form>}
  </div>;
}
