import { useEffect, useMemo, useRef, useState } from "react";
import rentalService from "../api/customerRentalService";
import { SUPPORT_CATEGORIES } from "../data/supportCategories";
import { useLanguage } from "../context/LanguageContext";

import supportService from "../api/customerSupportService";
import { useAuth } from "./useAuth";

function toTicketView(ticket, isVi) {
  const status = (ticket.status || ticket.displayStatus || "pending").toLowerCase().replace(/[ _-]/g, "");
  const createdStr = ticket.createdAt
    ? new Date(ticket.createdAt).toLocaleString(isVi ? "vi-VN" : "en-US")
    : "";
  const priorityRaw = String(ticket.priority || "normal").toLowerCase();
  const priorityLabel =
    priorityRaw === "urgent"
      ? isVi ? "Khẩn cấp" : "Urgent"
      : isVi ? "Bình thường" : "Normal";
  return {
    id: ticket.id,
    ticketNo: ticket.ticketNo || String(ticket.id),
    status: ["open", "new", "pendingreview"].includes(status) ? "pending" : status === "inprogress" ? "assigned" : status,
    statusLabel: ticket.displayStatus || ticket.status || (isVi ? "Chờ xử lý" : "Pending"),
    title: ticket.subject,
    unit: ticket.facilityName,
    createdAt: ticket.createdAt,
    priority: ticket.priority,
    time: (isVi ? "Đã gửi: " : "Reported: ") + createdStr,
    footer: (isVi ? "Ưu tiên: " : "Priority: ") + priorityLabel,
  };
}

// Application layer: encapsulates Support page state, filtering and data wiring.
export function useSupport() {
  const { user } = useAuth();
  const { lang } = useLanguage();
  const isVi = lang === "vi";
  const tr = (vi, en) => (isVi ? vi : en);

  const [activeRentals, setActiveRentals] = useState([]);
  const [rentalsLoading, setRentalsLoading] = useState(true);
  const [facilityNameState, setFacilityNameState] = useState("");

  const [rawTickets, setRawTickets] = useState([]);
  const [ticketsLoading, setTicketsLoading] = useState(true);
  const [ticketsError, setTicketsError] = useState("");
  const [submitError, setSubmitError] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const submitLock = useRef(false);

  const tickets = useMemo(() => rawTickets.map((tk) => toTicketView(tk, isVi)), [rawTickets, isVi]);

  useEffect(() => {
    if (!user) {
      setRawTickets([]);
      setTicketsLoading(false);
      return;
    }
    let active = true;
    supportService.getTickets()
      .then((data) => { if (active) setRawTickets(Array.isArray(data) ? data : []); })
      .catch((error) => { if (active) setTicketsError(error.message || (isVi ? "Không thể tải danh sách yêu cầu hỗ trợ." : "Unable to load tickets.")); })
      .finally(() => { if (active) setTicketsLoading(false); });
    return () => { active = false; };
  }, [user, isVi]);

  useEffect(() => {
    if (!user) {
      setActiveRentals([]);
      setRentalsLoading(false);
      return;
    }
    let active = true;
    rentalService
      .getMyRentals()
      .then((data) => {
        if (!active) return;
        const list = Array.isArray(data) ? data : [];
        const activeList = list.filter((r) => (r.status || "").toLowerCase() !== "ended");
        setActiveRentals(activeList);
        if (activeList.length > 0 && activeList[0].facilityName) {
          setFacilityNameState(activeList[0].facilityName);
        }
      })
      .catch((err) => {
        if (active) setSubmitError(err.message || (isVi ? "Không thể tải danh sách hợp đồng của bạn." : "Unable to load your rentals."));
      })
      .finally(() => {
        if (active) setRentalsLoading(false);
      });

    return () => {
      active = false;
    };
  }, [user, isVi]);

  const units = useMemo(() => {
    return activeRentals.map((r) => ({
      id: String(r.agreementId),
      facilityId: r.facilityId,
      unitCode: r.unitCode,
      facilityName: r.facilityName || "",
      status: "active",
      statusLabel: isVi ? "Đang hoạt động" : "Active",
      contractDate: `#${r.agreementNo || "AGR-2026"}`,
      contractLeft: r.endDate
        ? `${isVi ? "Đến" : "Until"} ${new Date(r.endDate).toLocaleDateString(isVi ? "vi-VN" : "en-US")}`
        : (isVi ? "Đang hoạt động" : "Active"),
    }));
  }, [activeRentals, isVi]);

  const unitTabs = useMemo(() => [
    { id: "all", label: `${isVi ? "Tất cả" : "All"} (${units.length})` },
    { id: "active", label: `${isVi ? "Đang hoạt động" : "Active"} (${units.length})` },
    { id: "renew", label: `${isVi ? "Gia hạn" : "Renewal"} (0)` },
  ], [units, isVi]);

  const [activeUnitTab, setActiveUnitTab] = useState("all");
  const [activeTicketTab, setActiveTicketTab] = useState("all");
  const [priority, setPriority] = useState("normal");
  const [allowMasterKey, setAllowMasterKey] = useState(false);
  const [selectedUnitCode, setSelectedUnitCode] = useState("");
  const [category, setCategory] = useState("access");
  const [description, setDescription] = useState("");
  const [attachments, setAttachments] = useState([]);
  const [submitSuccess, setSubmitSuccess] = useState(false);

  // Set default selected unit when units load
  useEffect(() => {
    if (units.length > 0 && !selectedUnitCode) {
      setSelectedUnitCode(units[0].id);
    }
  }, [units, selectedUnitCode]);

  const ticketTabs = useMemo(() => {
    const pendingCount = tickets.filter((t) => t.status === "pending").length;
    const assignedCount = tickets.filter((t) => t.status === "assigned").length;
    const resolvedCount = tickets.filter((t) => t.status === "resolved" || t.status === "closed").length;
    return [
      { id: "all", label: `${isVi ? "Tất cả" : "All"} (${tickets.length})` },
      { id: "pending", label: `${isVi ? "Chờ xử lý" : "Pending"} (${pendingCount})` },
      { id: "assigned", label: `${isVi ? "Đang xử lý" : "Assigned"} (${assignedCount})` },
      { id: "resolved", label: `${isVi ? "Đã xử lý" : "Resolved"} (${resolvedCount})` },
    ];
  }, [tickets, isVi]);

  const filteredUnits = useMemo(() => {
    if (activeUnitTab === "all") return units;
    return units.filter((u) => u.status === activeUnitTab);
  }, [units, activeUnitTab]);

  const filteredTickets = useMemo(() => {
    if (activeTicketTab === "all") return tickets;
    if (activeTicketTab === "resolved") return tickets.filter((t) => t.status === "resolved" || t.status === "closed");
    return tickets.filter((t) => t.status === activeTicketTab);
  }, [tickets, activeTicketTab]);

  const primaryRental = activeRentals[0] || null;
  const facilityName = facilityNameState || primaryRental?.facilityName || (isVi ? "Trung tâm hỗ trợ Three Knight" : "Three Knight Support Center");

  const addTicket = async () => {
    if (submitLock.current) return;
    setSubmitSuccess(false);
    setSubmitError("");
    const rental = activeRentals.find((r) => String(r.agreementId) === selectedUnitCode);
    if (!rental?.facilityId) {
      setSubmitError(tr("Vui lòng chọn hợp đồng đang hoạt động trước khi gửi yêu cầu.", "Please select an active rental before submitting a request."));
      return;
    }
    if (!description.trim()) {
      setSubmitError(tr("Vui lòng nhập mô tả sự cố hoặc yêu cầu.", "Please describe the issue."));
      return;
    }
    const selectedCategory = SUPPORT_CATEGORIES.find((item) => item.value === category);
    if (!selectedCategory) {
      setSubmitError(tr("Vui lòng chọn danh mục sự cố hợp lệ.", "Please select a valid issue category."));
      return;
    }
    submitLock.current = true;
    setSubmitting(true);
    try {
      const ticket = await supportService.createTicket({
        facilityId: rental.facilityId,
        agreementId: rental.agreementId,
        storageUnitId: rental.storageUnitId,
        category,
        priority: priority === "urgent" ? "urgent" : "normal",
        subject: selectedCategory.label + " on unit #" + rental.unitCode,
        description: description.trim() + (allowMasterKey ? "\n\nCustomer allows master key access while away." : ""),
        attachments: attachments.map((file) => ({
          fileName: file.fileName || file.originalName,
          mimeType: file.mimeType || file.contentType,
          fileSizeBytes: file.fileSizeBytes,
          objectUrl: file.objectUrl || file.url,
        })),
      });
      setRawTickets((current) => [ticket, ...current]);
      setActiveTicketTab("all");
      setSubmitSuccess(true);
      setDescription("");
      setAttachments([]);
      setAllowMasterKey(false);
    } catch (error) {
      setSubmitError(error.message || tr("Không thể gửi yêu cầu hỗ trợ. Vui lòng thử lại.", "Unable to submit the request. Please try again."));
    } finally {
      submitLock.current = false;
      setSubmitting(false);
    }
  };

  return {
    unitTabs,
    ticketTabs,
    activeUnitTab,
    setActiveUnitTab,
    activeTicketTab,
    setActiveTicketTab,
    priority,
    setPriority,
    allowMasterKey,
    setAllowMasterKey,
    filteredUnits,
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
    addAttachment: (file) => setAttachments((current) => [...current, file]),
    removeAttachment: (url) => setAttachments((current) => current.filter((file) => file.url !== url)),
    submitSuccess,
    submitError,
    submitting,
    ticketsLoading,
    ticketsError,
    addTicket,
    tickets,
    updateTicket: (ticket) => setRawTickets((current) => current.map((item) => item.id === ticket.id ? ticket : item)),
  };
}
