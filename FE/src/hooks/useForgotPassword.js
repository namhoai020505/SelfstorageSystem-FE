import { useState, useEffect, useRef } from "react";
import authService from "../api/authService";

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export function useForgotPassword({ onResetSuccess } = {}) {
  const [step, setStep] = useState("email"); // "email" | "reset"
  const [email, setEmail] = useState("");
  const [otpCode, setOtpCode] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [confirmNewPassword, setConfirmNewPassword] = useState("");
  const [showNewPassword, setShowNewPassword] = useState(false);
  const [showConfirmNewPassword, setShowConfirmNewPassword] = useState(false);

  const [cooldown, setCooldown] = useState(0);
  const [expirationMinutes, setExpirationMinutes] = useState(10);

  const [requestLoading, setRequestLoading] = useState(false);
  const [resetLoading, setResetLoading] = useState(false);
  const [resendLoading, setResendLoading] = useState(false);
  const [errorMessage, setErrorMessage] = useState("");
  const [successMessage, setSuccessMessage] = useState("");

  const cooldownTimerRef = useRef(null);

  useEffect(() => {
    if (cooldown > 0) {
      cooldownTimerRef.current = setInterval(() => {
        setCooldown((prev) => {
          if (prev <= 1) {
            clearInterval(cooldownTimerRef.current);
            return 0;
          }
          return prev - 1;
        });
      }, 1000);
    }
    return () => clearInterval(cooldownTimerRef.current);
  }, [cooldown]);

  const resetFormState = (prefillEmail = "") => {
    setStep("email");
    setEmail(prefillEmail ? prefillEmail.trim() : "");
    setOtpCode("");
    setNewPassword("");
    setConfirmNewPassword("");
    setShowNewPassword(false);
    setShowConfirmNewPassword(false);
    setErrorMessage("");
    setSuccessMessage("");
  };

  const handleRequestOtp = async (e) => {
    if (e) e.preventDefault();
    setErrorMessage("");
    setSuccessMessage("");

    const cleanEmail = email.trim();
    if (!cleanEmail) {
      setErrorMessage("Vui lòng nhập địa chỉ email.");
      return;
    }
    if (!EMAIL_REGEX.test(cleanEmail)) {
      setErrorMessage("Địa chỉ email không đúng định dạng.");
      return;
    }

    setRequestLoading(true);
    try {
      const res = await authService.forgotPassword(cleanEmail);
      const data = res?.data ?? {};
      const nextCooldown = Number(data.cooldownSeconds ?? 60);
      const nextExpiration = Number(data.expirationMinutes ?? 10);

      setCooldown(Number.isFinite(nextCooldown) && nextCooldown > 0 ? nextCooldown : 60);
      setExpirationMinutes(Number.isFinite(nextExpiration) && nextExpiration > 0 ? nextExpiration : 10);
      setOtpCode("");
      setNewPassword("");
      setConfirmNewPassword("");
      setSuccessMessage(
        res?.message ||
          "Nếu email tồn tại và đang hoạt động trong hệ thống, mã OTP đặt lại mật khẩu đã được gửi đến hộp thư của bạn."
      );
      setStep("reset");
    } catch (err) {
      setErrorMessage(err?.message || "Không thể gửi yêu cầu đặt lại mật khẩu. Vui lòng thử lại.");
    } finally {
      setRequestLoading(false);
    }
  };

  const handleResendOtp = async () => {
    if (cooldown > 0 || resendLoading) return;

    const cleanEmail = email.trim();
    if (!cleanEmail) return;

    setErrorMessage("");
    setSuccessMessage("");
    setResendLoading(true);
    try {
      const res = await authService.forgotPassword(cleanEmail);
      const data = res?.data ?? {};
      const nextCooldown = Number(data.cooldownSeconds ?? 60);
      const nextExpiration = Number(data.expirationMinutes ?? 10);

      setCooldown(Number.isFinite(nextCooldown) && nextCooldown > 0 ? nextCooldown : 60);
      setExpirationMinutes(Number.isFinite(nextExpiration) && nextExpiration > 0 ? nextExpiration : 10);
      setSuccessMessage(
        res?.message || "Mã OTP đặt lại mật khẩu mới đã được gửi đến email của bạn."
      );
    } catch (err) {
      setErrorMessage(err?.message || "Không thể gửi lại mã OTP. Vui lòng thử lại sau.");
    } finally {
      setResendLoading(false);
    }
  };

  const handleResetPassword = async (e) => {
    if (e) e.preventDefault();
    setErrorMessage("");
    setSuccessMessage("");

    const cleanEmail = email.trim();
    const cleanOtp = otpCode.trim();

    if (!/^\d{6}$/.test(cleanOtp)) {
      setErrorMessage("Vui lòng nhập đủ mã OTP gồm 6 chữ số.");
      return;
    }
    if (!newPassword || newPassword.length < 6) {
      setErrorMessage("Mật khẩu mới phải có ít nhất 6 ký tự.");
      return;
    }
    if (newPassword !== confirmNewPassword) {
      setErrorMessage("Mật khẩu xác nhận không khớp với mật khẩu mới.");
      return;
    }

    setResetLoading(true);
    try {
      const res = await authService.resetPassword({
        email: cleanEmail,
        otpCode: cleanOtp,
        newPassword,
        confirmNewPassword,
      });
      const successMsg =
        (typeof res?.data === "string" && res.data) ||
        res?.message ||
        "Đặt lại mật khẩu thành công. Vui lòng đăng nhập bằng mật khẩu mới.";

      setOtpCode("");
      setNewPassword("");
      setConfirmNewPassword("");
      setCooldown(0);
      setSuccessMessage(successMsg);
      onResetSuccess?.(cleanEmail, successMsg);
    } catch (err) {
      setErrorMessage(err?.message || "Đặt lại mật khẩu thất bại. Vui lòng kiểm tra lại mã OTP.");
    } finally {
      setResetLoading(false);
    }
  };

  const backToEmailStep = () => {
    setStep("email");
    setOtpCode("");
    setNewPassword("");
    setConfirmNewPassword("");
    setErrorMessage("");
    setSuccessMessage("");
  };

  return {
    step,
    email,
    setEmail,
    otpCode,
    setOtpCode,
    newPassword,
    setNewPassword,
    confirmNewPassword,
    setConfirmNewPassword,
    showNewPassword,
    setShowNewPassword,
    showConfirmNewPassword,
    setShowConfirmNewPassword,
    cooldown,
    expirationMinutes,
    requestLoading,
    resetLoading,
    resendLoading,
    errorMessage,
    successMessage,
    resetFormState,
    handleRequestOtp,
    handleResendOtp,
    handleResetPassword,
    backToEmailStep,
  };
}

export default useForgotPassword;
