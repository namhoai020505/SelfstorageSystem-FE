import { Outlet } from "react-router-dom";
import FloatingContactDock from "../components/FloatingContactDock";

// Composition root for customer-facing portal routes.
function CustomerLayouts() {
  return (
    <>
      <Outlet />
      <FloatingContactDock />
    </>
  );
}

export default CustomerLayouts;
