import { Outlet } from "react-router-dom";
import Sidebar from "./Sidebar.jsx";
import MobileNav from "./MobileNav.jsx";

export default function AppLayout() {
  return (
    <div className="app-layout min-h-screen">
      <Sidebar />
      <MobileNav />
      <div className="app-content">
        <main className="app-main px-3 sm:px-5 lg:px-8 pt-4 lg:pt-8 pb-[calc(6rem+env(safe-area-inset-bottom,0px))] lg:pb-10">
          <Outlet />
        </main>
      </div>
    </div>
  );
}
