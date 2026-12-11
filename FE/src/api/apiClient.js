import axios from "axios";
import appConfig from "../config/appConfig";
import STORAGE_KEYS from "../constants/storageKeys";

export const apiClient = axios.create({
  baseURL: appConfig.api.baseUrl,
  headers: {
    "Content-Type": "application/json",
  },
  timeout: appConfig.api.timeoutMs,
  withCredentials: true,
});

// Request Interceptor: Tự động trích xuất Access Token (ưu tiên sessionStorage theo từng tab để hỗ trợ mở song song Customer & Staff)
apiClient.interceptors.request.use(
  (config) => {
    const token =
      sessionStorage.getItem(STORAGE_KEYS.ACCESS_TOKEN) ||
      localStorage.getItem(STORAGE_KEYS.ACCESS_TOKEN);
    if (token) {
      if (!sessionStorage.getItem(STORAGE_KEYS.ACCESS_TOKEN)) {
        sessionStorage.setItem(STORAGE_KEYS.ACCESS_TOKEN, token);
      }
      config.headers.Authorization = `Bearer ${token}`;
    }
    return config;
  },
  (error) => Promise.reject(error)
);

function formatValidationErrorMessage(msg, isVi) {
  const raw = String(msg || "").trim();
  if (!raw || !isVi) return raw;

  const exactMap = {
    "incorrect email or password.": "Email hoặc mật khẩu không chính xác.",
    "invalid email or password.": "Email hoặc mật khẩu không chính xác.",
    "invalid credentials.": "Thông tin đăng nhập không chính xác.",
    "account is disabled.": "Tài khoản đã bị vô hiệu hóa.",
    "account is locked.": "Tài khoản đang bị khóa.",
    "email already exists.": "Địa chỉ email này đã được đăng ký.",
    "user not found.": "Không tìm thấy tài khoản người dùng.",
    "unauthorized.": "Phiên đăng nhập không hợp lệ hoặc đã hết hạn.",
    "forbidden.": "Bạn không có quyền thực hiện thao tác này.",
  };
  const exactHit = exactMap[raw.toLowerCase()];
  if (exactHit) return exactHit;

  // Common ASP.NET Core DataAnnotations validation messages -> Vietnamese
  const minLenMatch = raw.match(/^The field ([A-Za-z0-9_ ]+) must be a string or array type with a minimum length of '(\d+)'\.?$/i);
  if (minLenMatch) {
    const fieldMap = {
      password: "Mật khẩu",
      fullname: "Họ và tên",
      email: "Email",
      phonenumber: "Số điện thoại",
      employeecode: "Mã nhân viên",
    };
    const fieldName = fieldMap[minLenMatch[1].replace(/\s+/g, "").toLowerCase()] || minLenMatch[1];
    return `${fieldName} phải có tối thiểu ${minLenMatch[2]} ký tự.`;
  }
  const maxLenMatch = raw.match(/^The field ([A-Za-z0-9_ ]+) must be a string or array type with a maximum length of '(\d+)'\.?$/i);
  if (maxLenMatch) {
    return `Trường ${maxLenMatch[1]} không được vượt quá ${maxLenMatch[2]} ký tự.`;
  }
  const reqMatch = raw.match(/^The ([A-Za-z0-9_ ]+) field is required\.?$/i);
  if (reqMatch) {
    return `Vui lòng nhập trường ${reqMatch[1]}.`;
  }
  const emailMatch = raw.match(/^The ([A-Za-z0-9_ ]+) field is not a valid e-mail address\.?$/i);
  if (emailMatch) {
    return "Địa chỉ email không đúng định dạng.";
  }
  return raw;
}

function extractApiErrorMessage(apiResponse, fallbackError) {
  const lang = (() => {
    try {
      return localStorage.getItem("app_language") || "vi";
    } catch {
      return "vi";
    }
  })();
  const isVi = lang === "vi";

  const rawMessage = apiResponse?.message ? String(apiResponse.message).trim() : "";
  const isGenericValidation =
    !rawMessage ||
    /^one or more validation errors occurred\.?$/i.test(rawMessage) ||
    /^validation failed\.?$/i.test(rawMessage);

  let detailMessages = [];
  if (apiResponse?.errors) {
    if (Array.isArray(apiResponse.errors)) {
      detailMessages = apiResponse.errors.filter(Boolean).map((m) => formatValidationErrorMessage(m, isVi));
    } else if (typeof apiResponse.errors === "object") {
      detailMessages = Object.values(apiResponse.errors)
        .flat()
        .filter(Boolean)
        .map((m) => formatValidationErrorMessage(m, isVi));
    }
  }

  if (detailMessages.length > 0 && isGenericValidation) {
    return detailMessages.join(" • ");
  }

  if (rawMessage) {
    const localizedRaw = formatValidationErrorMessage(rawMessage, isVi);
    return detailMessages.length > 0 ? `${localizedRaw} (${detailMessages.join(" • ")})` : localizedRaw;
  }

  return apiResponse?.title || fallbackError?.message || (isVi ? "Đã xảy ra lỗi không mong muốn." : "An unexpected error occurred.");
}

// Response Interceptor: Xử lý phản hồi và chuẩn hoá lỗi
apiClient.interceptors.response.use(
  (response) => {
    // Trả về data (thường là ApiResponse schema: { success, message, data, errors })
    return response.data;
  },
  (error) => {
    const { response } = error;

    if (response) {
      const status = response.status;
      const apiResponse = response.data;
      const errorMessage = extractApiErrorMessage(apiResponse, error);

      if (status === 401) {
        // Hết phiên hoặc token không hợp lệ
        sessionStorage.removeItem(STORAGE_KEYS.ACCESS_TOKEN);
        sessionStorage.removeItem(STORAGE_KEYS.CURRENT_USER);
        localStorage.removeItem(STORAGE_KEYS.ACCESS_TOKEN);
        localStorage.removeItem(STORAGE_KEYS.CURRENT_USER);
        if (
          !window.location.pathname.includes("/login") &&
          !window.location.pathname.includes("/register")
        ) {
          window.location.href = "/login?sessionExpired=true";
        }
      } else if (status === 403) {
        console.warn("Bạn không có quyền thực hiện thao tác này (403 Forbidden).");
      } else if (status === 429) {
        console.warn("Bạn đã gửi quá nhiều yêu cầu. Vui lòng thử lại sau giây lát (429 Rate Limit).");
      }

      return Promise.reject({
        status,
        message: errorMessage,
        errors: apiResponse?.errors || null,
        raw: response.data,
      });
    }

    const isVi = (() => {
      try {
        return (localStorage.getItem("app_language") || "vi") === "vi";
      } catch {
        return true;
      }
    })();

    return Promise.reject({
      status: 0,
      message: isVi
        ? "Không thể kết nối đến máy chủ Backend. Vui lòng kiểm tra lại dịch vụ Backend đang chạy."
        : "Cannot connect to the Backend server. Please verify the Backend service is running.",
      raw: error,
    });
  }
);

export default apiClient;
