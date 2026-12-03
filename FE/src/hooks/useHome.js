import { useState, useMemo, useEffect, useCallback } from "react";
import { useNavigate, useSearchParams } from "react-router-dom";
import {
  getRentalTerms,
  getSizeGuideTabs,
  getHomeHighlights,
  getStorageTypeFilters,
  getSizeFilters,
} from "../data/homeRepository";
import facilityService from "../api/facilityService";
import storageUnitService from "../api/customerStorageUnitService";
import {
  DEFAULT_STORAGE_UNIT_IMAGE as STANDARD_IMAGE,
  STORAGE_TYPE_PLACEHOLDERS as UNIT_TYPE_IMAGES,
} from "../constants/assets";
import BUSINESS_CONFIG from "../config/businessConfig";

function getUnitTypeImage(unitType) {
  if (!unitType) return STANDARD_IMAGE;
  const code = String(unitType.code || "").toUpperCase();
  if (UNIT_TYPE_IMAGES[code]) return UNIT_TYPE_IMAGES[code];
  const name = String(unitType.name || "").toLowerCase();
  if (name.includes("freeze") || name.includes("seafood")) return UNIT_TYPE_IMAGES["M-SEAFOOD"];
  if (name.includes("warm") || name.includes("heat")) return UNIT_TYPE_IMAGES["L-WARM"];
  if (name.includes("climate")) return UNIT_TYPE_IMAGES["XL-CLIMATE"];
  if (name.includes("locker") || name.includes("mini")) return UNIT_TYPE_IMAGES["MINI-DRY"];
  return UNIT_TYPE_IMAGES["S-DRY"];
}

function sizeCategoryOf(areaM2) {
  if (areaM2 == null) return "all";
  const { MINI_MAX_AREA_M2, SMALL_MAX_AREA_M2, MEDIUM_MAX_AREA_M2, LARGE_MAX_AREA_M2 } =
    BUSINESS_CONFIG.UNIT_SIZING;
  if (areaM2 <= MINI_MAX_AREA_M2) return "mini";
  if (areaM2 <= SMALL_MAX_AREA_M2) return "small";
  if (areaM2 <= MEDIUM_MAX_AREA_M2) return "medium";
  if (areaM2 <= LARGE_MAX_AREA_M2) return "large";
  return "xlarge";
}

function stripAreaSuffix(rawName) {
  if (!rawName) return "";
  return String(rawName)
    .replace(/\s*\([^)]*m[2²][^)]*\)/gi, "")
    .replace(/\s*[-–·]?\s*\d+(\.\d+)?\s*(m2|m²)\b/gi, "")
    .replace(/\s{2,}/g, " ")
    .trim();
}

function getUnitStorageType(unitType, categoryName = "") {
  const code = String(unitType?.code || "").toUpperCase();
  const name = `${unitType?.name || ""} ${categoryName || ""}`.toLowerCase();

  if (code.includes("MINI") || code.includes("LOCKER") || name.includes("locker") || name.includes("tủ khóa")) {
    return "locker";
  }
  if (
    code.includes("SEAFOOD") ||
    name.includes("freeze") ||
    name.includes("cold") ||
    name.includes("seafood") ||
    name.includes("lạnh") ||
    name.includes("đông")
  ) {
    return "cold";
  }
  if (code.includes("WARM") || name.includes("warm") || name.includes("heat") || name.includes("sưởi")) {
    return "warm";
  }
  if (
    code.includes("CLIMATE") ||
    name.includes("climate") ||
    name.includes("kiểm soát nhiệt") ||
    Boolean(unitType?.climateControlled)
  ) {
    return "climate";
  }
  return "dry";
}

function getClimateSpec(unitType, storageType) {
  const typeCode = String(unitType?.code || "").toUpperCase();
  const typeNameLower = String(unitType?.name || "").toLowerCase();

  if (typeCode === "XL-CLIMATE" || typeNameLower.includes("dual") || storageType === "climate") {
    return {
      en: "Climate-Controlled",
      vi: "Kiểm soát nhiệt độ & độ ẩm",
    };
  }
  if (typeCode === "M-SEAFOOD" || typeNameLower.includes("freeze")) {
    return {
      en: "Sub-Zero Deep Freeze",
      vi: "Kho đông sâu bảo quản",
    };
  }
  if (typeCode === "S-SEAFOOD" || typeNameLower.includes("chilled") || storageType === "cold") {
    return {
      en: "Chilled Cold Storage",
      vi: "Kho lạnh bảo quản",
    };
  }
  if (typeCode.includes("WARM") || typeNameLower.includes("warm") || storageType === "warm") {
    return {
      en: "Heated (22°C–26°C)",
      vi: "Kho sưởi ấm (22°C–26°C)",
    };
  }
  if (typeCode === "MINI-DRY" || storageType === "locker") {
    return {
      en: "Smart Dry Locker",
      vi: "Tủ khóa khô thông minh",
    };
  }
  return {
    en: "Ambient Dry Storage",
    vi: "Kho hàng khô tiêu chuẩn",
  };
}

// Application layer: encapsulates Home (storage search & reservation) page state and data wiring.
export function useHome() {
  const navigate = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();

  // Search Criteria synced with URL query params for Back/refresh & /about -> /home deep links
  const [selectedLocation, setSelectedLocationState] = useState(
    () => searchParams.get("location") || searchParams.get("facility") || "all"
  );
  const [selectedType, setSelectedTypeState] = useState(
    () => searchParams.get("category") || "all"
  );
  const [selectedSize, setSelectedSizeState] = useState(
    () => searchParams.get("size") || "all"
  );
  const [selectedTerm, setSelectedTerm] = useState("month");
  const [searchKeyword, setSearchKeywordState] = useState(
    () => searchParams.get("q") || ""
  );

  // UI state
  const [activeTab, setActiveTab] = useState("units");
  const [sortBy, setSortByState] = useState(
    () => searchParams.get("sort") || "recommended"
  );
  const [activeSizeTab, setActiveSizeTab] = useState("small");

  // Keep URL query params cleanly synchronized when filters change
  const updateUrlParam = useCallback(
    (key, value, defaultVal) => {
      setSearchParams(
        (prev) => {
          const next = new URLSearchParams(prev);
          if (!value || value === defaultVal) {
            next.delete(key);
          } else {
            next.set(key, String(value));
          }
          return next;
        },
        { replace: true }
      );
    },
    [setSearchParams]
  );

  const setSelectedLocation = useCallback(
    (val) => {
      setSelectedLocationState(val);
      setSearchParams(
        (prev) => {
          const next = new URLSearchParams(prev);
          next.delete("facility");
          if (!val || val === "all") {
            next.delete("location");
          } else {
            next.set("location", String(val));
          }
          return next;
        },
        { replace: true }
      );
    },
    [setSearchParams]
  );

  const setSelectedType = useCallback(
    (val) => {
      setSelectedTypeState(val);
      updateUrlParam("category", val, "all");
    },
    [updateUrlParam]
  );

  const setSelectedSize = useCallback(
    (val) => {
      setSelectedSizeState(val);
      updateUrlParam("size", val, "all");
    },
    [updateUrlParam]
  );

  const setSearchKeyword = useCallback(
    (val) => {
      setSearchKeywordState(val);
      updateUrlParam("q", val.trim(), "");
    },
    [updateUrlParam]
  );

  const setSortBy = useCallback(
    (val) => {
      setSortByState(val);
      updateUrlParam("sort", val, "recommended");
    },
    [updateUrlParam]
  );

  // Backend-sourced data
  const [facilities, setFacilities] = useState([]);
  const [unitTypes, setUnitTypes] = useState([]);
  const [rawUnits, setRawUnits] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [fetchNonce, setFetchNonce] = useState(0);

  const refetch = useCallback(() => {
    setLoading(true);
    setError("");
    setFetchNonce((n) => n + 1);
  }, []);

  useEffect(() => {
    let active = true;
    Promise.all([
      facilityService.getFacilities(),
      facilityService.getUnitTypes(),
      storageUnitService.getAvailableUnits(),
    ])
      .then(([facilitiesRes, unitTypesRes, unitsRes]) => {
        if (!active) return;
        setFacilities(Array.isArray(facilitiesRes) ? facilitiesRes : []);
        setUnitTypes(Array.isArray(unitTypesRes) ? unitTypesRes : []);
        setRawUnits(Array.isArray(unitsRes) ? unitsRes : []);
      })
      .catch((err) => {
        if (!active) return;
        setError(err?.message || "LOAD_ERROR");
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [fetchNonce]);

  // Static UI reference data
  const rentalTerms = useMemo(() => getRentalTerms(), []);
  const sizeGuideTabs = useMemo(() => getSizeGuideTabs(), []);
  const highlights = useMemo(() => getHomeHighlights(), []);
  const canonicalTypeDefs = useMemo(() => getStorageTypeFilters(), []);

  const facilityById = useMemo(() => new Map(facilities.map((f) => [f.id, f])), [facilities]);
  const unitTypeById = useMemo(() => new Map(unitTypes.map((t) => [t.id, t])), [unitTypes]);

  const availableFacilityIds = useMemo(
    () => new Set(rawUnits.map((unit) => String(unit.facilityId))),
    [rawUnits]
  );

  const locations = useMemo(
    () => [
      { id: "all", label: "All Locations", labelVi: "Tất cả cơ sở kho" },
      ...facilities
        .filter((facility) => availableFacilityIds.has(String(facility.id)))
        .map((facility) => ({
          id: String(facility.id),
          name: facility.name,
          label: facility.city ? `${facility.name} · ${facility.city}` : facility.name,
          labelVi: facility.city ? `${facility.name} · ${facility.city}` : facility.name,
        })),
    ],
    [facilities, availableFacilityIds]
  );

  // Adapt raw storage units (backend shape) into the shape the UI cards expect
  const allUnits = useMemo(() => {
    return rawUnits.map((u) => {
      const facility = facilityById.get(u.facilityId);
      const unitType = unitTypeById.get(u.unitTypeId);

      const rawCategoryName =
        u.storageCategory || u.categoryName || unitType?.categoryName || unitType?.name || "";
      const storageType = getUnitStorageType(unitType, rawCategoryName);
      const climateSpec = getClimateSpec(unitType, storageType);
      const cleanCategoryName = stripAreaSuffix(rawCategoryName) || climateSpec.vi;

      const length = Number(u.customLengthM ?? u.length ?? unitType?.lengthM ?? 2);
      const width = Number(u.customWidthM ?? u.width ?? unitType?.widthM ?? 1.5);
      const height = Number(u.customHeightM ?? u.height ?? unitType?.heightM ?? 2.5);
      const area = Number(
        u.customAreaM2 ?? u.area ?? u.areaM2 ?? unitType?.areaM2 ?? (length * width).toFixed(1)
      );
      const dimension = `${length}m × ${width}m`;
      const dimensionFull = `${length}m × ${width}m × ${height}m`;
      const computedVolume = Number((area * height).toFixed(1));
      const volume = u.volume ?? `${computedVolume} m³`;

      const floorNum = u.floorLabel || "1";
      const zoneStr = u.zoneLabel || "A";
      const floorVi = [u.floorLabel && `Tầng ${u.floorLabel}`, u.zoneLabel && `Khu ${u.zoneLabel}`]
        .filter(Boolean)
        .join(" · ") || `Tầng ${floorNum} · Khu ${zoneStr}`;
      const floorEn = [u.floorLabel && `Floor ${u.floorLabel}`, u.zoneLabel && `Zone ${u.zoneLabel}`]
        .filter(Boolean)
        .join(" · ") || `Floor ${floorNum} · Zone ${zoneStr}`;

      return {
        id: u.id,
        unitCode: u.unitCode,
        facilityId: u.facilityId,
        facilityName: facility?.name || "",
        address: facility?.address || "",
        floorLabel: floorNum,
        zoneLabel: zoneStr,
        floor: floorVi,
        floorVi,
        floorEn,
        unitTypeId: u.unitTypeId,
        typeCode: u.typeCode || unitType?.code || "",
        categoryName: cleanCategoryName,
        cleanCategoryName,
        rawCategoryName,
        typeName: cleanCategoryName,
        climateControlled: Boolean(unitType?.climateControlled),
        storageType,
        climateNote: climateSpec.en,
        climateNoteVi: climateSpec.vi,
        type: unitType?.climateControlled ? "climate" : "standard",
        sizeCategory: sizeCategoryOf(area),
        dimension,
        dimensionFull,
        sizeLabel: dimension,
        length,
        width,
        heightNum: height,
        height: `${height}m`,
        area,
        areaM2: area,
        volumeM3: computedVolume,
        volume,
        fitNote: unitType?.description || "",
        rentPrice: Number(u.customMonthlyRate ?? u.monthlyRate ?? u.monthlyPrice ?? 0),
        depositPrice: null,
        image: u.imageUrl || getUnitTypeImage(unitType),
      };
    });
  }, [rawUnits, facilityById, unitTypeById]);

  const sizeFilters = useMemo(() => getSizeFilters(), []);

  // Deduplicated canonical preservation categories present in available units (zero 3m² / 6m² duplicates)
  const storageTypes = useMemo(() => {
    const presentCanonical = new Set(allUnits.map((u) => u.storageType));
    const baseAll = canonicalTypeDefs[0];
    const activeDefs = canonicalTypeDefs
      .slice(1)
      .filter((def) => presentCanonical.has(def.id));

    return [baseAll, ...(activeDefs.length > 0 ? activeDefs : canonicalTypeDefs.slice(1))];
  }, [allUnits, canonicalTypeDefs]);

  const facilitiesWithFromPrice = useMemo(() => {
    return facilities.map((f) => {
      const unitsAtFacility = allUnits.filter((u) => u.facilityId === f.id);
      const minPrice = unitsAtFacility.reduce(
        (min, u) => (min == null || u.rentPrice < min ? u.rentPrice : min),
        null
      );
      return {
        id: f.id,
        locationId: String(f.id),
        name: f.name,
        address: f.address,
        badge: f.code,
        availableCount: f.availableUnitCount,
        fromValue: minPrice,
        openingHours:
          f.openingTime && f.closingTime
            ? `${String(f.openingTime).slice(0, 5)} – ${String(f.closingTime).slice(0, 5)}`
            : "06:00 – 22:00",
        image: STANDARD_IMAGE,
      };
    });
  }, [facilities, allUnits]);

  // Filter and sort ALL available units (no artificial 36-unit cap)
  const filteredUnits = useMemo(() => {
    return allUnits
      .filter((unit) => {
        if (selectedLocation !== "all" && String(unit.facilityId) !== selectedLocation) {
          return false;
        }

        if (
          selectedType !== "all" &&
          unit.storageType !== selectedType &&
          unit.cleanCategoryName !== selectedType &&
          unit.rawCategoryName !== selectedType
        ) {
          return false;
        }

        if (selectedSize !== "all" && unit.sizeCategory !== selectedSize) {
          return false;
        }

        if (searchKeyword.trim()) {
          const query = searchKeyword.trim().toLowerCase();
          const matchCode = (unit.unitCode || "").toLowerCase().includes(query);
          const matchFac = (unit.facilityName || "").toLowerCase().includes(query);
          const matchAddr = (unit.address || "").toLowerCase().includes(query);
          const matchType = (unit.cleanCategoryName || "").toLowerCase().includes(query);
          const matchTypeCode = (unit.typeCode || "").toLowerCase().includes(query);
          const matchClimate =
            (unit.climateNote || "").toLowerCase().includes(query) ||
            (unit.climateNoteVi || "").toLowerCase().includes(query);
          if (!matchCode && !matchFac && !matchAddr && !matchType && !matchTypeCode && !matchClimate) {
            return false;
          }
        }

        return true;
      })
      .sort((a, b) => {
        if (sortBy === "price-asc") return a.rentPrice - b.rentPrice;
        if (sortBy === "price-desc") return b.rentPrice - a.rentPrice;
        if (sortBy === "size") return (b.areaM2 ?? 0) - (a.areaM2 ?? 0);
        // Recommended: prioritize popular everyday sizes (3–6 m²) and best VND/m² value
        const popularRank = (u) =>
          u.sizeCategory === "small" || u.sizeCategory === "medium" ? 0 : 1;
        const rankDiff = popularRank(a) - popularRank(b);
        if (rankDiff !== 0) return rankDiff;
        const ratePerM2A = a.areaM2 > 0 ? a.rentPrice / a.areaM2 : a.rentPrice;
        const ratePerM2B = b.areaM2 > 0 ? b.rentPrice / b.areaM2 : b.rentPrice;
        return ratePerM2A - ratePerM2B;
      });
  }, [allUnits, selectedLocation, selectedType, selectedSize, searchKeyword, sortBy]);

  // Filter facilities
  const filteredFacilities = useMemo(() => {
    return facilitiesWithFromPrice.filter((f) => {
      if (selectedLocation !== "all" && f.locationId !== selectedLocation) {
        return false;
      }
      if (searchKeyword.trim()) {
        const query = searchKeyword.toLowerCase();
        return (
          (f.name || "").toLowerCase().includes(query) ||
          (f.address || "").toLowerCase().includes(query)
        );
      }
      return true;
    });
  }, [facilitiesWithFromPrice, selectedLocation, searchKeyword]);

  // Navigate to storage reservation detail with shareable query params + pre-hydrated state
  const handleSelectUnit = useCallback(
    (unit) => {
      if (!unit) return;
      navigate(`/storage-detail?facilityId=${unit.facilityId}&unitId=${unit.id}`, {
        state: { unit },
      });
    },
    [navigate]
  );

  const goToStorageDetail = useCallback(() => {
    const fallbackUnit = filteredUnits[0] || allUnits[0];
    if (fallbackUnit) {
      handleSelectUnit(fallbackUnit);
    } else {
      navigate("/storage-detail");
    }
  }, [filteredUnits, allUnits, handleSelectUnit, navigate]);

  const resetFilters = useCallback(() => {
    setSelectedLocationState("all");
    setSelectedTypeState("all");
    setSelectedSizeState("all");
    setSelectedTerm("month");
    setSearchKeywordState("");
    setSortByState("recommended");
    setSearchParams({}, { replace: true });
  }, [setSearchParams]);

  return {
    // Filter controls
    selectedLocation,
    setSelectedLocation,
    selectedType,
    setSelectedType,
    selectedSize,
    setSelectedSize,
    selectedTerm,
    setSelectedTerm,
    searchKeyword,
    setSearchKeyword,
    resetFilters,

    // UI state
    activeTab,
    setActiveTab,
    sortBy,
    setSortBy,
    activeSizeTab,
    setActiveSizeTab,

    // Collections
    locations,
    storageTypes,
    sizeFilters,
    rentalTerms,
    allUnits,
    filteredUnits,
    filteredFacilities,
    sizeGuideTabs,
    highlights,

    // Data loading state
    loading,
    error,
    refetch,

    // Navigation
    handleSelectUnit,
    goToStorageDetail,
  };
}
