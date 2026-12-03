// Data layer: content & listing source for the Home (storage search & reservation) page.

export function getStorageTypeFilters() {
  return [
    { id: "all", label: "All Categories", desc: "Tất cả loại kho", icon: "warehouse" },
    { id: "dry", label: "Dry Goods Storage", desc: "Kho khô tiêu chuẩn", icon: "inventory_2" },
    { id: "cold", label: "Cold / Seafood Freeze", desc: "Kho lạnh / Đông sâu", icon: "ac_unit" },
    { id: "warm", label: "Heated Warm Storage", desc: "Kho sưởi ấm (22°C–26°C)", icon: "device_thermostat" },
    { id: "climate", label: "Climate-Controlled", desc: "Kho kiểm soát nhiệt độ", icon: "hvac" },
    { id: "locker", label: "Smart Mini Locker", desc: "Tủ khóa mini thông minh", icon: "lock" },
  ];
}

export function getSizeFilters() {
  return [
    { id: "all", label: "All Sizes", labelVi: "Tất cả kích thước" },
    { id: "mini", label: "Mini (≤ 1 m²)", labelVi: "Mini (≤ 1 m²)" },
    { id: "small", label: "Small (3 m²)", labelVi: "Nhỏ (3 m²)" },
    { id: "medium", label: "Medium (6 m²)", labelVi: "Trung bình (6 m²)" },
    { id: "large", label: "Large (10 m²)", labelVi: "Lớn (10 m²)" },
    { id: "xlarge", label: "Extra Large (16 m²+)", labelVi: "Rất lớn (16 m²+)" },
  ];
}

export function getRentalTerms() {
  return [
    { id: "month", label: "Month-to-Month", discount: "0%" },
    { id: "quarter", label: "3 Months (5% OFF)", discount: "5%" },
    { id: "half-year", label: "6 Months (10% OFF)", discount: "10%" },
    { id: "year", label: "12 Months (15% OFF)", discount: "15%" },
  ];
}

export function getSizeGuideTabs() {
  return [
    {
      id: "mini",
      area: "1 m²",
      dimensions: "1.0m × 1.0m × 1.5m",
      label: "1.0m × 1.0m (1 m²)",
      title: "Mini Smart Locker",
      titleVi: "Tủ khóa Mini (1 m²)",
      desc: "Compact high-security dry locker. Ideal for luggage, confidential documents, electronics, and personal items.",
      descVi: "Tủ khóa bảo mật nhỏ gọn. Phù hợp vali du lịch, hồ sơ chứng từ, thiết bị điện tử và vật dụng cá nhân.",
      capacityEn: "2–4 suitcases or 6 archive boxes",
      capacityVi: "2–4 vali hoặc 6 thùng hồ sơ",
    },
    {
      id: "small",
      area: "3 m²",
      dimensions: "1.5m × 2.0m × 2.5m",
      label: "1.5m × 2.0m (3 m²)",
      title: "Small Unit (Dry & Chilled)",
      titleVi: "Ô kho Nhỏ (3 m²)",
      desc: "Ambient dry storage or chilled cold storage. Fits 15–20 moving boxes, small furniture, or e-commerce stock.",
      descVi: "Kho hàng khô hoặc kho mát bảo quản. Chứa gọn 15–20 thùng carton, nội thất nhỏ hoặc hàng bán online.",
      capacityEn: "15–20 medium boxes or studio items",
      capacityVi: "15–20 thùng carton hoặc đồ phòng studio",
    },
    {
      id: "medium",
      area: "6 m²",
      dimensions: "2.0m × 3.0m × 2.5m",
      label: "2.0m × 3.0m (6 m²)",
      title: "Medium Unit (Dry, Freeze & Warm)",
      titleVi: "Ô kho Trung bình (6 m²)",
      desc: "Spacious dry storage, sub-zero freeze, or heated room. Fits 1–2 bedroom apartment furniture or frozen inventory.",
      descVi: "Không gian rộng rãi cho đồ nội thất căn hộ 1–2 phòng ngủ, hàng hóa kinh doanh hoặc thực phẩm đông lạnh.",
      capacityEn: "1–2 bedroom condo furniture",
      capacityVi: "Nội thất căn hộ 1–2 phòng ngủ",
    },
    {
      id: "large",
      area: "10 m²",
      dimensions: "2.5m × 4.0m × 2.8m",
      label: "2.5m × 4.0m (10 m²)",
      title: "Large Unit (Dry & Heated 22°C–26°C)",
      titleVi: "Ô kho Lớn (10 m²)",
      desc: "Generous floor area with optional heated humidity protection for wooden instruments, audio gear, and bulk stock.",
      descVi: "Phù hợp đồ nội thất nhà phố, hàng tồn kho quy mô vừa hoặc nhạc cụ gỗ, thiết bị cần giữ ấm chống ẩm.",
      capacityEn: "Full 3-bedroom home or SME inventory",
      capacityVi: "Đồ nhà 3 phòng ngủ hoặc hàng tồn SME",
    },
    {
      id: "xlarge",
      area: "16 m²",
      dimensions: "4.0m × 4.0m × 3.0m",
      label: "4.0m × 4.0m (16 m²)",
      title: "Extra Large Climate-Controlled",
      titleVi: "Ô kho Rất lớn (16 m²+)",
      desc: "Commercial enterprise dual climate-controlled unit (~48 m³). Fits palletized inventory and business logistics.",
      descVi: "Kho thương mại kiểm soát nhiệt độ & độ ẩm kép (~48 m³), chứa hàng pallet và thiết bị doanh nghiệp.",
      capacityEn: "Commercial pallets & logistics stock",
      capacityVi: "Hàng pallet & thiết bị doanh nghiệp",
    },
  ];
}

export function getHomeHighlights() {
  return [
    {
      icon: "event_available",
      title: "Flexible Leases",
      text: "Rent month-to-month, cancel anytime online without cancellation penalties.",
    },
    {
      icon: "toll",
      title: "100% Transparent",
      text: "No hidden fees, security deposits refunded promptly upon move-out.",
    },
    {
      icon: "ac_unit",
      title: "Specialized Climate & Cold",
      text: "Dedicated sub-zero seafood freezer, 22°C–26°C heated rooms, and dual climate control.",
    },
    {
      icon: "lock",
      title: "Digital Keypad PIN",
      text: "Keyless 24/7 access to facility gate and unit via personal numeric PIN.",
    },
  ];
}
